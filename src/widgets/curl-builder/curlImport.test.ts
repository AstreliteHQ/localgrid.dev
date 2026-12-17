import { describe, expect, it } from 'vitest'
import { buildCurlCommand } from './curlCommand'
import { CurlParseError, parseCurlCommand, splitShellWords } from './curlImport'

let counter = 0
const makeId = () => `id-${++counter}`

function parse(input: string) {
  return parseCurlCommand(input, makeId)
}

/** Strips the React-only ids so assertions read as plain data. */
function pairs(entries: { name: string; value: string }[]) {
  return entries.map(({ name, value }) => [name, value])
}

describe('splitShellWords', () => {
  it('splits on whitespace and keeps single-quoted text literal', () => {
    expect(splitShellWords(`curl  'a b' '$HOME' "x"`).words).toEqual(['curl', 'a b', '$HOME', 'x'])
  })

  it('handles the escaped single quote that shellQuote produces', () => {
    expect(splitShellWords(`echo 'it'\\''s'`).words).toEqual(['echo', "it's"])
  })

  it('applies double-quote escapes and keeps other backslashes', () => {
    expect(splitShellWords(`x "a \\"b\\" \\$c \\n"`).words).toEqual(['x', 'a "b" $c \\n'])
  })

  it("decodes ANSI-C $'...' strings", () => {
    expect(splitShellWords(`x $'a\\nb\\'c\\u00e9\\x41\\101'`).words).toEqual(['x', "a\nb'céAA"])
  })

  it('joins backslash line continuations, including CRLF ones', () => {
    expect(splitShellWords('curl \\\r\n  -v \\\n  https://x.test').words).toEqual(['curl', '-v', 'https://x.test'])
  })

  it('concatenates adjacent quoted and unquoted parts into one word', () => {
    expect(splitShellWords(`x a'b'"c"d`).words).toEqual(['x', 'abcd'])
  })

  it('stops at pipes and other command separators', () => {
    expect(splitShellWords('curl https://x.test | jq .')).toEqual({ words: ['curl', 'https://x.test'], cutAt: '|' })
    expect(splitShellWords('curl https://x.test && echo ok').cutAt).toBe('&&')
    expect(splitShellWords('curl https://x.test > out.json').cutAt).toBe('>')
  })

  it('keeps an ampersand inside an unquoted URL', () => {
    expect(splitShellWords('curl https://x.test/?a=1&b=2').words).toEqual(['curl', 'https://x.test/?a=1&b=2'])
  })

  it('skips comments', () => {
    expect(splitShellWords('curl https://x.test # fetch it').words).toEqual(['curl', 'https://x.test'])
  })

  it('reports unclosed quotes', () => {
    expect(() => splitShellWords(`curl 'oops`)).toThrow(CurlParseError)
    expect(() => splitShellWords(`curl "oops`)).toThrow(CurlParseError)
    expect(() => splitShellWords(`curl $'oops`)).toThrow(CurlParseError)
  })
})

describe('parseCurlCommand', () => {
  it('reads a Chrome "Copy as cURL (bash)" command', () => {
    const { request, notes } = parse(`curl 'https://api.example.com/v1/items?page=2' \\
  -H 'accept: application/json' \\
  -H 'content-type: application/json' \\
  -b 'session=abc; theme=dark' \\
  -H 'user-agent: Mozilla/5.0' \\
  --data-raw $'{"name":"O\\'Brien"}'`)

    expect(request.method).toBe('POST')
    expect(request.url).toBe('https://api.example.com/v1/items?page=2')
    expect(pairs(request.headers)).toEqual([
      ['accept', 'application/json'],
      ['content-type', 'application/json'],
      ['user-agent', 'Mozilla/5.0'],
    ])
    expect(pairs(request.cookies)).toEqual([
      ['session', 'abc'],
      ['theme', 'dark'],
    ])
    expect(request.body).toEqual({ format: 'json', content: `{"name":"O'Brien"}` })
    expect(notes).toEqual([])
  })

  it('reads a Firefox-style command with -X and --compressed', () => {
    const { request } = parse(
      `curl 'https://x.test/a' -X PUT -H 'Content-Type: text/plain' --data-raw 'hello' --compressed`,
    )
    expect(request.method).toBe('PUT')
    expect(request.flagIds).toEqual(['compressed'])
    expect(request.body).toEqual({ format: 'raw', content: 'hello' })
  })

  it('accepts bundled short flags and values glued to their letter', () => {
    const { request } = parse(`curl -sSLkXDELETE -HAccept:text/html https://x.test`)
    expect(request.method).toBe('DELETE')
    expect(request.flagIds.sort()).toEqual(['insecure', 'location', 'silent'])
    expect(pairs(request.headers)).toEqual([['Accept', 'text/html']])
  })

  it('turns -u and Authorization headers into the Auth block', () => {
    expect(parse('curl -u ada:s3:cret https://x.test').request.auth).toEqual({
      scheme: 'basic',
      username: 'ada',
      password: 's3:cret',
      token: '',
    })
    expect(parse(`curl -H 'Authorization: Bearer tok123' https://x.test`).request).toMatchObject({
      auth: { scheme: 'bearer', token: 'tok123' },
      headers: [],
    })
    expect(parse(`curl -H 'Authorization: Basic ${btoa('ada:pw')}' https://x.test`).request.auth).toMatchObject({
      scheme: 'basic',
      username: 'ada',
      password: 'pw',
    })
  })

  it('keeps Authorization headers it cannot map as plain headers', () => {
    const { request } = parse(`curl -H 'Authorization: Digest abc' https://x.test`)
    expect(request.auth).toBeNull()
    expect(pairs(request.headers)).toEqual([['Authorization', 'Digest abc']])
  })

  it('joins several -d parts with & and infers POST', () => {
    const { request } = parse(`curl -d a=1 -d 'b=two words' https://x.test`)
    expect(request.method).toBe('POST')
    expect(request.body).toEqual({ format: 'urlencoded', content: 'a=1&b=two words' })
  })

  it('url-encodes --data-urlencode values the way curl does', () => {
    const { request } = parse(`curl --data-urlencode 'q=a b&c' --data-urlencode '=x/y' https://x.test`)
    expect(request.body?.content).toBe('q=a%20b%26c&x%2Fy')
  })

  it('moves data into the query string with -G', () => {
    const { request } = parse(`curl -G -d q=test --data-urlencode 'n=a b' 'https://x.test/s?x=1#top'`)
    expect(request.method).toBe('GET')
    expect(request.body).toBeNull()
    expect(request.url).toBe('https://x.test/s?x=1&q=test&n=a%20b#top')
  })

  it('reads --json as a JSON body with an Accept header', () => {
    const { request } = parse(`curl --json '{"a":1}' https://x.test`)
    expect(request.method).toBe('POST')
    expect(request.body).toEqual({ format: 'json', content: '{"a":1}' })
    expect(pairs(request.headers)).toEqual([['Accept', 'application/json']])
  })

  it('imports a JSON body with no Content-Type as Raw', () => {
    expect(parse(`curl -d '{"a":1}' https://x.test`).request.body?.format).toBe('raw')
  })

  it('reads form fields, including file uploads', () => {
    const { request } = parse(`curl -F 'title=Hi there' -F 'file=@photo.png;type=image/png' https://x.test/upload`)
    expect(request.method).toBe('POST')
    expect(request.formFields.map(({ name, value, isFile }) => [name, value, isFile])).toEqual([
      ['title', 'Hi there', false],
      ['file', 'photo.png;type=image/png', true],
    ])
  })

  it('maps -I to HEAD and -A / -e to headers', () => {
    const { request } = parse(`curl -I -A 'my-agent/1.0' -e https://ref.test https://x.test`)
    expect(request.method).toBe('HEAD')
    expect(pairs(request.headers)).toEqual([
      ['User-Agent', 'my-agent/1.0'],
      ['Referer', 'https://ref.test'],
    ])
  })

  it('splits a Cookie header into cookie rows', () => {
    const { request } = parse(`curl -H 'Cookie: a=1; b=2' https://x.test`)
    expect(request.headers).toEqual([])
    expect(pairs(request.cookies)).toEqual([
      ['a', '1'],
      ['b', '2'],
    ])
  })

  it('accepts a shell prompt and a --url option', () => {
    expect(parse('$ curl --url https://x.test/a').request.url).toBe('https://x.test/a')
  })

  it('notes options it has no block for, skipping their values', () => {
    const { request, notes } = parse(`curl -o out.json --http2 --max-time 5 -S https://x.test`)
    expect(request.url).toBe('https://x.test')
    expect(notes).toEqual(['No builder option for -o, --http2, --max-time, -S; left out.'])
  })

  it('prefers a URL-looking word when an unknown option leaves a stray value', () => {
    const { request, notes } = parse(`curl --some-new-option value https://x.test`)
    expect(request.url).toBe('https://x.test')
    expect(notes).toContain('Only one URL is kept; value was left out.')
  })

  it('notes a method the builder does not offer', () => {
    const { request, notes } = parse(`curl -X PROPFIND https://x.test`)
    expect(request.method).toBe('GET')
    expect(notes[0]).toMatch(/PROPFIND/)
  })

  it('notes text cut off after a pipe', () => {
    expect(parse('curl https://x.test | jq .').notes[0]).toMatch(/after "\|"/)
  })

  it('rejects text that is not a curl command', () => {
    expect(() => parse('')).toThrow('Paste a curl command')
    expect(() => parse('wget https://x.test')).toThrow('does not start with "curl"')
    expect(() => parse('curl -v')).toThrow('No URL')
    expect(() => parse('curl https://x.test -H')).toThrow('-H needs a value')
  })

  it('round-trips a command the builder generated', () => {
    const original = parse(
      `curl -X PATCH -L -H 'X-Id: 7' -H 'Content-Type: application/json' -b 'a=1' -d '{"it'\\''s":true}' 'https://x.test/p'`,
    ).request
    const regenerated = buildCurlCommand(original, 'multi-line')
    const again = parse(regenerated).request
    expect(buildCurlCommand(again, 'single-line')).toBe(buildCurlCommand(original, 'single-line'))
    expect(again.body?.content).toBe(`{"it's":true}`)
  })
})
