/** Reads an existing curl command (typically from a browser's devtools
 * "Copy as cURL") back into the same `CurlRequest` shape the builder edits,
 * so a pasted command can be tweaked in the form and regenerated.
 *
 * Two stages, both pure so they can be tested without a DOM:
 * `splitShellWords` turns the pasted text into the argument list a POSIX
 * shell would hand to curl (quotes, escapes, line continuations), and
 * `parseCurlCommand` walks those arguments the way curl reads its options.
 * Anything curl understands but the builder has no block for is left out
 * and reported back in `notes`, never silently dropped.
 */

import { nanoid } from 'nanoid'
import {
  HTTP_METHODS,
  type AuthConfig,
  type BodyFormat,
  type CurlRequest,
  type FormFieldEntry,
  type HttpMethod,
  type KeyValueEntry,
} from './curlCommand'

export class CurlParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CurlParseError'
  }
}

export interface ShellWords {
  words: string[]
  /** The operator (`|`, `;`, `&&`, `>`, ...) the command was cut at, if
   * the paste went on past the curl command itself. */
  cutAt: string | null
}

const ANSI_C_ESCAPES: Record<string, string> = {
  a: '\x07',
  b: '\b',
  e: '\x1b',
  E: '\x1b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
  v: '\v',
  '\\': '\\',
  "'": "'",
  '"': '"',
  '?': '?',
}

const HEX_DIGIT = /[0-9a-fA-F]/
const OCTAL_DIGIT = /[0-7]/

/** Splits a command line into words the way bash would before running it:
 * single quotes are literal, double quotes allow `\"`, `\\`, `\$` and
 * `` \` `` escapes, `$'...'` uses ANSI-C escapes (Chrome emits these for
 * bodies with quotes or control characters), and a backslash before a line
 * break joins the two lines. Variables and globs are not expanded; a `$`
 * stays a literal `$`.
 *
 * Two deliberate leniencies, both for pastes rather than scripts: a bare
 * line break is treated like a space (a command copied without its
 * trailing backslashes still reads as one command), and a lone `&` inside a
 * word is kept (an unquoted URL like `?a=1&b=2` keeps its query). Pipes,
 * `;`, `&&`, `||` and redirections still end the command. */
export function splitShellWords(input: string): ShellWords {
  const text = input.replace(/\r\n?/g, '\n')
  const words: string[] = []
  let current = ''
  let inWord = false
  let i = 0

  const endWord = () => {
    if (inWord) words.push(current)
    current = ''
    inWord = false
  }

  while (i < text.length) {
    const char = text[i]

    if (char === ' ' || char === '\t' || char === '\n') {
      endWord()
      i++
      continue
    }

    if (char === '\\') {
      const next = text[i + 1]
      if (next === '\n') {
        i += 2
        continue
      }
      if (next === undefined) {
        i++
        continue
      }
      current += next
      inWord = true
      i += 2
      continue
    }

    if (char === "'") {
      const close = text.indexOf("'", i + 1)
      if (close === -1) throw new CurlParseError('A single quote is never closed.')
      current += text.slice(i + 1, close)
      inWord = true
      i = close + 1
      continue
    }

    if (char === '$' && text[i + 1] === "'") {
      const [value, end] = readAnsiC(text, i + 2)
      current += value
      inWord = true
      i = end
      continue
    }

    if (char === '"') {
      i++
      let closed = false
      while (i < text.length) {
        const c = text[i]
        if (c === '"') {
          closed = true
          i++
          break
        }
        if (c === '\\') {
          const next = text[i + 1]
          if (next === '\n') {
            i += 2
            continue
          }
          if (next === '"' || next === '\\' || next === '$' || next === '`') {
            current += next
            i += 2
            continue
          }
        }
        current += c
        i++
      }
      if (!closed) throw new CurlParseError('A double quote is never closed.')
      inWord = true
      continue
    }

    if (char === '#' && !inWord) {
      const lineEnd = text.indexOf('\n', i)
      i = lineEnd === -1 ? text.length : lineEnd
      continue
    }

    if (char === '|' || char === ';' || char === '>' || char === '<') {
      endWord()
      const operator = char === '|' && text[i + 1] === '|' ? '||' : char
      return { words, cutAt: operator }
    }

    if (char === '&' && (text[i + 1] === '&' || !inWord)) {
      endWord()
      return { words, cutAt: text[i + 1] === '&' ? '&&' : '&' }
    }

    current += char
    inWord = true
    i++
  }

  endWord()
  return { words, cutAt: null }
}

/** Reads the body of a `$'...'` string starting just after its opening
 * quote. Returns the decoded text and the index just past the closing
 * quote.
 *
 * `\xHH` and octal escapes are raw bytes, as in bash: a run of them is
 * decoded together as UTF-8, so `\xC3\xA9` becomes "é" rather than two
 * Latin-1 characters. Bytes that are not valid UTF-8 can't be shown or
 * edited as text, so they are refused instead of being silently changed. */
function readAnsiC(text: string, start: number): [string, number] {
  let value = ''
  let bytes: number[] = []
  const flushBytes = () => {
    if (bytes.length === 0) return
    try {
      value += new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes))
    } catch {
      throw new CurlParseError("A $'...' string contains bytes that are not valid UTF-8 text.")
    }
    bytes = []
  }
  let i = start
  while (i < text.length) {
    const char = text[i]
    const next = text[i + 1]
    if (char === '\\' && next === 'x') {
      let digits = ''
      let j = i + 2
      while (digits.length < 2 && j < text.length && HEX_DIGIT.test(text[j])) digits += text[j++]
      if (digits !== '') {
        bytes.push(parseInt(digits, 16))
        i = j
        continue
      }
    }
    if (char === '\\' && next !== undefined && OCTAL_DIGIT.test(next)) {
      let digits = ''
      let j = i + 1
      while (digits.length < 3 && j < text.length && OCTAL_DIGIT.test(text[j])) digits += text[j++]
      bytes.push(parseInt(digits, 8) & 0xff)
      i = j
      continue
    }
    flushBytes()
    if (char === "'") return [value, i + 1]
    if (char !== '\\') {
      value += char
      i++
      continue
    }
    if (next === undefined) break
    if (next in ANSI_C_ESCAPES) {
      value += ANSI_C_ESCAPES[next]
      i += 2
      continue
    }
    if (next === 'u' || next === 'U') {
      const max = next === 'u' ? 4 : 8
      let digits = ''
      let j = i + 2
      while (digits.length < max && j < text.length && HEX_DIGIT.test(text[j])) digits += text[j++]
      if (digits === '') {
        value += `\\${next}`
      } else {
        const code = parseInt(digits, 16)
        if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
          throw new CurlParseError(`\\${next}${digits} in a $'...' string is not a valid character.`)
        }
        value += String.fromCodePoint(code)
      }
      i = j
      continue
    }
    // Unknown escape (or a bare \x): bash keeps the backslash.
    value += `\\${next}`
    i += 2
  }
  throw new CurlParseError("A $'...' string is never closed.")
}

/** Options the importer turns into builder state, keyed by their long
 * name. The value says whether the option takes an argument. */
type OptionKind =
  | 'request'
  | 'header'
  | 'data'
  | 'data-raw'
  | 'data-binary'
  | 'data-urlencode'
  | 'json'
  | 'form'
  | 'form-string'
  | 'user'
  | 'oauth2-bearer'
  | 'cookie'
  | 'user-agent'
  | 'referer'
  | 'url'
  | 'url-query'
  | 'get'
  | 'head'
  | 'flag'
  | 'proto-default'
  | 'ignored-value'
  | 'ignored'

interface OptionSpec {
  kind: OptionKind
  /** For `flag`: the builder's flag id. */
  flagId?: string
}

const LONG_OPTIONS: Record<string, OptionSpec> = {
  request: { kind: 'request' },
  header: { kind: 'header' },
  data: { kind: 'data' },
  'data-ascii': { kind: 'data' },
  'data-raw': { kind: 'data-raw' },
  'data-binary': { kind: 'data-binary' },
  'data-urlencode': { kind: 'data-urlencode' },
  json: { kind: 'json' },
  form: { kind: 'form' },
  'form-string': { kind: 'form-string' },
  user: { kind: 'user' },
  'oauth2-bearer': { kind: 'oauth2-bearer' },
  cookie: { kind: 'cookie' },
  'user-agent': { kind: 'user-agent' },
  referer: { kind: 'referer' },
  url: { kind: 'url' },
  'url-query': { kind: 'url-query' },
  get: { kind: 'get' },
  head: { kind: 'head' },
  location: { kind: 'flag', flagId: 'location' },
  include: { kind: 'flag', flagId: 'include' },
  silent: { kind: 'flag', flagId: 'silent' },
  verbose: { kind: 'flag', flagId: 'verbose' },
  compressed: { kind: 'flag', flagId: 'compressed' },
  insecure: { kind: 'flag', flagId: 'insecure' },
  fail: { kind: 'flag', flagId: 'fail' },
  'proto-default': { kind: 'proto-default' },
}

/** Long options the builder has no block for but that take an argument,
 * so the argument is skipped along with the option instead of being
 * mistaken for the URL. */
const IGNORED_LONG_WITH_VALUE = new Set([
  'abstract-unix-socket',
  'aws-sigv4',
  'cacert',
  'capath',
  'cert',
  'cert-type',
  'ciphers',
  'config',
  'connect-timeout',
  'connect-to',
  'continue-at',
  'cookie-jar',
  'create-file-mode',
  'dns-servers',
  'doh-url',
  'hsts',
  'alt-svc',
  'etag-save',
  'etag-compare',
  'json-file',
  'socks4',
  'socks4a',
  'proxy-cacert',
  'pinnedpubkey',
  'crlfile',
  'ech',
  'ipfs-gateway',
  'mail-from',
  'mail-rcpt',
  'login-options',
  'sasl-authzid',
  'dump-header',
  'expect100-timeout',
  'happy-eyeballs-timeout-ms',
  'interface',
  'keepalive-time',
  'key',
  'key-type',
  'limit-rate',
  'local-port',
  'max-filesize',
  'max-redirs',
  'max-time',
  'netrc-file',
  'noproxy',
  'output',
  'output-dir',
  'pass',
  'preproxy',
  'proto',
  'proto-redir',
  'proxy',
  'proxy-header',
  'proxy-user',
  'quote',
  'range',
  'request-target',
  'resolve',
  'retry',
  'retry-delay',
  'retry-max-time',
  'socks5',
  'socks5-hostname',
  'speed-limit',
  'speed-time',
  'stderr',
  'time-cond',
  'tls-max',
  'trace',
  'trace-ascii',
  'unix-socket',
  'upload-file',
  'variable',
  'write-out',
])

const SHORT_OPTIONS: Record<string, string> = {
  X: 'request',
  H: 'header',
  d: 'data',
  F: 'form',
  u: 'user',
  b: 'cookie',
  A: 'user-agent',
  e: 'referer',
  G: 'get',
  I: 'head',
  L: 'location',
  i: 'include',
  s: 'silent',
  v: 'verbose',
  k: 'insecure',
  f: 'fail',
}

/** Short options with no builder block that take an argument. */
const IGNORED_SHORT_WITH_VALUE = new Set([
  'o',
  'w',
  'm',
  'x',
  'c',
  'E',
  'K',
  'T',
  'r',
  'U',
  'y',
  'Y',
  'z',
  'D',
  'C',
  'Q',
  't',
  'P',
])

export interface ParsedCurlCommand {
  request: CurlRequest
  /** Plain-language notes about anything that was not carried over as-is,
   * for the widget to show after an import. Empty when nothing was lost. */
  notes: string[]
}

type IdFactory = () => string

const defaultId: IdFactory = () => nanoid(8)

interface DataPart {
  value: string
  /** True when curl would read this part from a file (`-d @file`). */
  fromFile: boolean
  /** `--json` parts are glued together as-is; every other kind is joined
   * with `&`, as curl does. */
  isJson?: boolean
}

/** Whether pasted text is meant as a curl command (as opposed to a URL):
 * its first word, after an optional "$ " prompt, is curl or a path to it. */
export function looksLikeCurlCommand(text: string): boolean {
  const first = text
    .trim()
    .replace(/^\$\s+/, '')
    .split(/\s/, 1)[0]
    .replace(/^['"]|['"]$/g, '')
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(first)) return false
  return /^curl(\.exe)?$/i.test(first.split(/[\\/]/).pop() ?? '')
}

/** Parses a pasted curl command into builder state. Throws
 * `CurlParseError` with a message fit to show the user when the text is
 * not a usable curl command. */
export function parseCurlCommand(input: string, makeId: IdFactory = defaultId): ParsedCurlCommand {
  // A leading shell prompt ("$ curl ...") is common in docs and READMEs.
  const { words, cutAt } = splitShellWords(input.trim().replace(/^\$\s+/, ''))
  if (words.length === 0) throw new CurlParseError('Paste a curl command to import.')
  if (!/^curl(\.exe)?$/i.test(words[0].split(/[\\/]/).pop() ?? '')) {
    throw new CurlParseError('This does not start with "curl".')
  }

  const notes: string[] = []
  if (cutAt) notes.push(`Everything after "${cutAt}" was left out; it is not part of the curl command.`)

  let explicitMethod: string | null = null
  let useGet = false
  let useHead = false
  let isJson = false
  const urls: string[] = []
  const urlQueries: string[] = []
  const rawHeaders: string[] = []
  const dataParts: DataPart[] = []
  const formFields: FormFieldEntry[] = []
  const cookieStrings: string[] = []
  const flagIds = new Set<string>()
  let auth: AuthConfig | null = null
  let protoDefault: string | null = null
  const ignored: string[] = []

  const apply = (spec: OptionSpec, value: string) => {
    switch (spec.kind) {
      case 'request':
        explicitMethod = value
        break
      case 'header':
        rawHeaders.push(value)
        break
      case 'user-agent':
        rawHeaders.push(`User-Agent: ${value}`)
        break
      case 'referer':
        rawHeaders.push(`Referer: ${value}`)
        break
      case 'data':
        dataParts.push({ value, fromFile: value.startsWith('@') })
        break
      case 'data-binary':
        dataParts.push({ value, fromFile: value.startsWith('@') })
        break
      case 'data-raw':
        dataParts.push({ value, fromFile: false })
        break
      case 'data-urlencode': {
        const encoded = encodeDataUrlencode(value)
        dataParts.push({ value: encoded.value, fromFile: encoded.fromFile })
        break
      }
      case 'json':
        isJson = true
        dataParts.push({ value, fromFile: value.startsWith('@'), isJson: true })
        break
      case 'url-query': {
        const encoded = encodeDataUrlencode(value)
        if (encoded.fromFile) notes.push(`--url-query ${value} reads from a file and was left out.`)
        else urlQueries.push(encoded.value)
        break
      }
      case 'form':
      case 'form-string': {
        const eq = value.indexOf('=')
        const name = eq === -1 ? value : value.slice(0, eq)
        let fieldValue = eq === -1 ? '' : value.slice(eq + 1)
        let isFile = false
        if (spec.kind === 'form' && fieldValue.startsWith('@')) {
          isFile = true
          fieldValue = fieldValue.slice(1)
        } else if (spec.kind === 'form' && fieldValue.startsWith('<')) {
          // The generator sends a non-file value starting with "<" with
          // --form-string, so it stays literal text instead of a file read.
          notes.push(
            `Form field "${name}" reads its value from a file; it is kept as the literal text "${fieldValue}".`,
          )
        }
        formFields.push({ id: makeId(), name, value: fieldValue, isFile })
        break
      }
      case 'user': {
        const colon = value.indexOf(':')
        auth = {
          scheme: 'basic',
          username: colon === -1 ? value : value.slice(0, colon),
          password: colon === -1 ? '' : value.slice(colon + 1),
          token: '',
        }
        break
      }
      case 'oauth2-bearer':
        auth = { scheme: 'bearer', username: '', password: '', token: value }
        break
      case 'cookie':
        if (value.includes('=')) cookieStrings.push(value)
        else notes.push(`-b ${value} reads cookies from a file and was left out.`)
        break
      case 'url':
        urls.push(value)
        break
      case 'get':
        useGet = true
        break
      case 'head':
        useHead = true
        break
      case 'flag':
        if (spec.flagId) flagIds.add(spec.flagId)
        break
      case 'proto-default':
        protoDefault = value
        break
      case 'ignored-value':
      case 'ignored':
        break
    }
  }

  const takesValue = (spec: OptionSpec) => !['get', 'head', 'flag', 'ignored'].includes(spec.kind)

  words: for (let i = 1; i < words.length; i++) {
    const word = words[i]

    if (word === '--next' || word === '-:') {
      // Everything after this belongs to a second, separate request; mixing
      // its options into the first one could send them to the wrong URL.
      notes.push(`Only the first request was imported; everything after ${word} was left out.`)
      break
    }

    if (word.startsWith('--') && word.length > 2) {
      let name = word.slice(2)
      // Newer curl also accepts "--option=value".
      let attached: string | undefined
      const eq = name.indexOf('=')
      if (eq !== -1 && (LONG_OPTIONS[name.slice(0, eq)] || IGNORED_LONG_WITH_VALUE.has(name.slice(0, eq)))) {
        attached = name.slice(eq + 1)
        name = name.slice(0, eq)
      }
      // "--no-insecure" and friends switch a toggle back off.
      const negated = name.startsWith('no-') ? LONG_OPTIONS[name.slice(3)] : undefined
      if (negated?.kind === 'flag' && negated.flagId) {
        flagIds.delete(negated.flagId)
        continue
      }
      if (negated?.kind === 'get') {
        useGet = false
        continue
      }
      if (negated?.kind === 'head') {
        useHead = false
        continue
      }
      const spec: OptionSpec | undefined = LONG_OPTIONS[name]
        ? LONG_OPTIONS[name]
        : IGNORED_LONG_WITH_VALUE.has(name)
          ? { kind: 'ignored-value' }
          : undefined
      if (!spec) {
        ignored.push(word)
        continue
      }
      if (takesValue(spec)) {
        let value = attached
        if (value === undefined) {
          value = words[i + 1]
          if (value === undefined) throw new CurlParseError(`${word} needs a value.`)
          i++
        }
        if (spec.kind === 'ignored-value') ignored.push(`--${name}`)
        else apply(spec, value)
      } else {
        apply(spec, '')
      }
      continue
    }

    if (word.startsWith('-') && word.length > 1) {
      // Short options can be bundled ("-sSL") and a value can follow its
      // letter directly ("-XPOST") or come as the next word ("-X POST").
      for (let j = 1; j < word.length; j++) {
        const letter = word[j]
        if (letter === ':') {
          // ":" inside a bundle ("-s:") is the same boundary as "-:".
          notes.push(`Only the first request was imported; everything after ${word} was left out.`)
          break words
        }
        const longName = SHORT_OPTIONS[letter]
        const spec = longName
          ? LONG_OPTIONS[longName]
          : IGNORED_SHORT_WITH_VALUE.has(letter)
            ? { kind: 'ignored-value' as const }
            : undefined
        if (!spec) {
          ignored.push(`-${letter}`)
          continue
        }
        if (!takesValue(spec)) {
          apply(spec, '')
          continue
        }
        let value = word.slice(j + 1)
        if (value === '') {
          value = words[i + 1]
          if (value === undefined) throw new CurlParseError(`-${letter} needs a value.`)
          i++
        }
        if (spec.kind === 'ignored-value') ignored.push(`-${letter}`)
        else apply(spec, value)
        break
      }
      continue
    }

    urls.push(word)
  }

  if (urls.length === 0) throw new CurlParseError('No URL found in the command.')
  // An unknown option that takes a value would leave that value looking
  // like a URL, so a word that actually looks like one wins.
  const url = urls.find((candidate) => /^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) ?? urls[0]
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(url)
  if (urls.length > 1) {
    notes.push(`Only one URL is kept; ${urls.filter((u) => u !== url).join(', ')} was left out.`)
  }

  if (ignored.length > 0) {
    notes.push(`No builder option for ${[...new Set(ignored)].join(', ')}; left out.`)
  }

  // Headers, with the Authorization and Cookie headers folded into their
  // own blocks where the builder has one.
  const headers: KeyValueEntry[] = []
  for (const raw of rawHeaders) {
    if (raw.startsWith('@')) {
      notes.push(`-H ${raw} reads headers from a file and was left out.`)
      continue
    }
    const { name, value } = splitHeader(raw)
    const lower = name.toLowerCase()
    if (lower === 'authorization' && !auth) {
      const parsedAuth = parseAuthorizationHeader(value)
      if (parsedAuth) {
        auth = parsedAuth
        continue
      }
    }
    if (lower === 'cookie') {
      cookieStrings.push(value)
      continue
    }
    headers.push({ id: makeId(), name, value })
  }
  if (isJson) {
    if (!headers.some((h) => h.name.toLowerCase() === 'accept')) {
      headers.push({ id: makeId(), name: 'Accept', value: 'application/json' })
    }
  }

  const cookies: KeyValueEntry[] = cookieStrings.flatMap((cookieString) =>
    cookieString
      .split(';')
      .map((pair) => pair.trim())
      .filter((pair) => pair !== '')
      .map((pair) => {
        const eq = pair.indexOf('=')
        return {
          id: makeId(),
          name: eq === -1 ? pair : pair.slice(0, eq),
          value: eq === -1 ? '' : pair.slice(eq + 1),
        }
      }),
  )

  // A scheme-less URL gets curl's --proto-default scheme written into it,
  // since the builder has no such option (and curl's own fallback is plain
  // http, which would send credentials unencrypted).
  let finalUrl = !hasScheme && protoDefault ? `${protoDefault}://${url}` : url
  const queryAdditions: string[] = []
  let body: CurlRequest['body'] = null
  if (dataParts.length > 0) {
    const joined = dataParts.reduce(
      (body, part) => (body === '' || part.isJson ? body + part.value : `${body}&${part.value}`),
      '',
    )
    if (useGet) {
      // curl puts -G data before any --url-query additions.
      queryAdditions.push(joined)
    } else {
      const contentType = headers.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? null
      body = { format: detectBodyFormat(contentType, joined, isJson), content: joined }
    }
    if (dataParts.some((part) => part.fromFile)) {
      notes.push(
        'The body reads from a file (@name), which the builder cannot do; the new command sends the text "@name" as is.',
      )
    }
  }
  queryAdditions.push(...urlQueries)
  if (queryAdditions.length > 0) finalUrl = appendRawQuery(finalUrl, queryAdditions.join('&'))

  const method = resolveMethod(explicitMethod, {
    useHead,
    useGet,
    hasBody: body !== null || formFields.length > 0,
  })
  if (method.note) notes.push(method.note)

  return {
    request: {
      method: method.value,
      url: finalUrl,
      headers,
      queryParams: [],
      cookies,
      formFields,
      body,
      auth,
      flagIds: [...flagIds],
    },
    notes,
  }
}

function splitHeader(raw: string): { name: string; value: string } {
  const colon = raw.indexOf(':')
  if (colon === -1) {
    // curl's "Name;" form sends a header with an empty value.
    return { name: raw.replace(/;$/, '').trim(), value: '' }
  }
  return { name: raw.slice(0, colon).trim(), value: raw.slice(colon + 1).trim() }
}

/** Turns `Authorization: Bearer x` and `Authorization: Basic base64` into
 * the Auth block. Anything else (Digest, AWS, a token that is not valid
 * base64) stays a plain header. */
function parseAuthorizationHeader(value: string): AuthConfig | null {
  const match = /^(\w+)\s+(.+)$/.exec(value.trim())
  if (!match) return null
  const scheme = match[1].toLowerCase()
  const credentials = match[2].trim()
  if (scheme === 'bearer') return { scheme: 'bearer', username: '', password: '', token: credentials }
  if (scheme === 'basic') {
    try {
      const binary = atob(credentials)
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(
        Uint8Array.from(binary, (char) => char.charCodeAt(0)),
      )
      const colon = decoded.indexOf(':')
      // "Basic Og==" (":") has nothing the Auth block would send.
      if (colon === -1 || decoded === ':') return null
      return { scheme: 'basic', username: decoded.slice(0, colon), password: decoded.slice(colon + 1), token: '' }
    } catch {
      return null
    }
  }
  return null
}

/** Applies curl's `--data-urlencode` rules: `content` and `=content`
 * encode the whole content, `name=content` encodes only the content, and
 * `@file` / `name@file` read a file (kept as written, since the browser
 * can't read it). */
function encodeDataUrlencode(value: string): { value: string; fromFile: boolean } {
  const eq = value.indexOf('=')
  // "name@file" only counts when there is no "=": "a@b=c" is name "a@b".
  if (eq === -1 && value.includes('@')) return { value, fromFile: true }
  if (eq === -1) return { value: encodeForm(value), fromFile: false }
  const name = value.slice(0, eq)
  const content = encodeForm(value.slice(eq + 1))
  return { value: name === '' ? content : `${name}=${content}`, fromFile: false }
}

/** curl's URL-encoding: everything but unreserved characters, spaces as
 * `%20`. */
function encodeForm(value: string): string {
  // A lone surrogate (from a $'\uD800' escape) makes encodeURIComponent throw.
  if (/[\uD800-\uDFFF]/u.test(value)) throw new CurlParseError('The command contains text that cannot be URL-encoded.')
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
}

function appendRawQuery(url: string, query: string): string {
  const hashIndex = url.indexOf('#')
  const base = hashIndex === -1 ? url : url.slice(0, hashIndex)
  const fragment = hashIndex === -1 ? '' : url.slice(hashIndex)
  const separator = base.endsWith('?') || base.endsWith('&') ? '' : base.includes('?') ? '&' : '?'
  return `${base}${separator}${query}${fragment}`
}

function detectBodyFormat(contentType: string | null, content: string, isJson: boolean): BodyFormat {
  if (isJson) return 'json'
  if (contentType !== null) {
    const lower = contentType.toLowerCase()
    if (lower.includes('json')) return 'json'
    if (lower.includes('application/x-www-form-urlencoded')) return 'urlencoded'
    return 'raw'
  }
  // With no Content-Type, curl sends -d data as a form. A body that is
  // clearly not form data (JSON, XML, free text) is imported as Raw so the
  // new command doesn't gain a Content-Type the original never sent.
  return /^[^=&\s]+=[^&]*(&[^=&\s]+=[^&]*)*$/.test(content) ? 'urlencoded' : 'raw'
}

function resolveMethod(
  explicit: string | null,
  context: { useHead: boolean; useGet: boolean; hasBody: boolean },
): { value: HttpMethod; note?: string } {
  const inferred: HttpMethod = context.useHead ? 'HEAD' : context.useGet ? 'GET' : context.hasBody ? 'POST' : 'GET'
  if (explicit === null) return { value: inferred }
  const upper = explicit.toUpperCase()
  if ((HTTP_METHODS as readonly string[]).includes(upper)) {
    // -I with another -X method fetches headers only but sends that method;
    // the builder can't express both, so the method wins and that is said.
    if (context.useHead && upper !== 'HEAD') {
      return { value: upper as HttpMethod, note: `-I (headers only) was dropped; the request is kept as ${upper}.` }
    }
    return { value: upper as HttpMethod }
  }
  return { value: inferred, note: `The builder has no ${explicit} method; it was imported as ${inferred}.` }
}
