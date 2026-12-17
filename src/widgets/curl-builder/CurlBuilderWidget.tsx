import { useId, useMemo, useState, type ClipboardEvent, type ReactNode } from 'react'
import { nanoid } from 'nanoid'
import { ClipboardPaste, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { CopyButton } from '@/components/CopyButton'
import { ErrorMessage } from '@/components/ErrorMessage'
import { SegmentedControl } from '@/components/SegmentedControl'
import { cn } from '@/lib/utils'
import { useWidgetDirty } from '@/widgets/useWidgetDirty'
import { useWidgetState } from '@/widgets/useWidgetState'
import type { WidgetProps } from '@/widgets/types'
import {
  buildCurlCommand,
  buildWarnings,
  FLAG_DEFINITIONS,
  HTTP_METHODS,
  type AuthConfig,
  type AuthScheme,
  type BodyConfig,
  type BodyFormat,
  type CommandFormat,
  type CurlRequest,
  type FormFieldEntry,
  type HttpMethod,
  type KeyValueEntry,
} from './curlCommand'
import { CurlParseError, looksLikeCurlCommand, parseCurlCommand } from './curlImport'

// Stable references (never recreated on render) so an untouched field keeps
// pointing at the exact same default — that identity is how each field's
// own "has this been touched" check works below, the same trick
// JsonFormatterWidget uses by comparing its input against a SAMPLE string.
const DEFAULT_METHOD: HttpMethod = 'POST'
const DEFAULT_URL = 'https://api.example.com/v1/users'
const DEFAULT_HEADERS: KeyValueEntry[] = [{ id: 'default-header', name: 'Accept', value: 'application/json' }]
const DEFAULT_BODY: BodyConfig = {
  format: 'json',
  content: '{\n  "name": "Ada Lovelace",\n  "email": "ada@example.com"\n}',
}
const DEFAULT_FORMAT: CommandFormat = 'single-line'
const EMPTY_ENTRIES: KeyValueEntry[] = []
const EMPTY_FORM_FIELDS: FormFieldEntry[] = []
const EMPTY_FLAG_IDS: string[] = []
const EMPTY_NOTES: string[] = []

const BODY_FORMAT_OPTIONS: { label: string; value: BodyFormat }[] = [
  { label: 'JSON', value: 'json' },
  { label: 'URL-encoded', value: 'urlencoded' },
  { label: 'Raw', value: 'raw' },
]

const AUTH_SCHEME_OPTIONS: { label: string; value: AuthScheme }[] = [
  { label: 'Basic', value: 'basic' },
  { label: 'Bearer', value: 'bearer' },
]

const FORMAT_OPTIONS: { label: string; value: CommandFormat }[] = [
  { label: 'Single line', value: 'single-line' },
  { label: 'Multi-line', value: 'multi-line' },
]

function newEntry(): KeyValueEntry {
  return { id: nanoid(8), name: '', value: '' }
}

function newFormField(): FormFieldEntry {
  return { id: nanoid(8), name: '', value: '', isFile: false }
}

export default function CurlBuilderWidget({ instanceId }: WidgetProps) {
  const [method, setMethod] = useWidgetState<HttpMethod>(instanceId, 'method', DEFAULT_METHOD)
  const [url, setUrl] = useWidgetState(instanceId, 'url', DEFAULT_URL)
  const [headers, setHeaders] = useWidgetState(instanceId, 'headers', DEFAULT_HEADERS)
  const [queryParams, setQueryParams] = useWidgetState(instanceId, 'queryParams', EMPTY_ENTRIES)
  const [cookies, setCookies] = useWidgetState(instanceId, 'cookies', EMPTY_ENTRIES)
  const [formFields, setFormFields] = useWidgetState(instanceId, 'formFields', EMPTY_FORM_FIELDS)
  const [body, setBody] = useWidgetState<BodyConfig | null>(instanceId, 'body', DEFAULT_BODY)
  const [auth, setAuth] = useWidgetState<AuthConfig | null>(instanceId, 'auth', null)
  const [flagIds, setFlagIds] = useWidgetState(instanceId, 'flagIds', EMPTY_FLAG_IDS)
  const [format, setFormat] = useWidgetState<CommandFormat>(instanceId, 'format', DEFAULT_FORMAT)

  useWidgetDirty(
    instanceId,
    method !== DEFAULT_METHOD ||
      url !== DEFAULT_URL ||
      headers !== DEFAULT_HEADERS ||
      queryParams !== EMPTY_ENTRIES ||
      cookies !== EMPTY_ENTRIES ||
      formFields !== EMPTY_FORM_FIELDS ||
      body !== DEFAULT_BODY ||
      auth !== null ||
      flagIds !== EMPTY_FLAG_IDS ||
      format !== DEFAULT_FORMAT,
  )

  const urlId = useId()
  const importId = useId()

  // The pasted draft and the notes from the last import survive a tab
  // switch like the rest of the widget. Whether the panel is open and the
  // current parse error are passing UI state, so they stay local. None of
  // these count toward dirtiness: they are not part of the request.
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useWidgetState(instanceId, 'importText', '')
  const [importError, setImportError] = useState<string | null>(null)
  const [importNotes, setImportNotes] = useWidgetState(instanceId, 'importNotes', EMPTY_NOTES)

  /** Replaces the whole request with a parsed command. On failure the
   * request is left untouched and the error is shown in the panel. */
  const importCommand = (text: string) => {
    try {
      const { request: parsed, notes } = parseCurlCommand(text)
      setMethod(parsed.method)
      setUrl(parsed.url)
      setHeaders(parsed.headers)
      setQueryParams(parsed.queryParams)
      setCookies(parsed.cookies)
      setFormFields(parsed.formFields)
      setBody(parsed.body)
      setAuth(parsed.auth)
      setFlagIds(parsed.flagIds)
      setImportNotes(notes.length > 0 ? notes : EMPTY_NOTES)
      setImportError(null)
      setImportText('')
      setImportOpen(false)
    } catch (error) {
      if (!(error instanceof CurlParseError)) throw error
      setImportError(error.message)
      setImportText(text)
      setImportOpen(true)
    }
  }

  // Pasting a whole curl command into the URL field imports it, since
  // that is where people tend to paste first. A command never lands in the
  // URL field as text: if it can't be imported, the panel opens with it
  // and the error so it can be fixed there. A plain URL pastes as usual.
  const handleUrlPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text')
    if (!looksLikeCurlCommand(text)) return
    event.preventDefault()
    importCommand(text)
  }

  const request: CurlRequest = useMemo(
    () => ({ method, url, headers, queryParams, cookies, formFields, body, auth, flagIds }),
    [method, url, headers, queryParams, cookies, formFields, body, auth, flagIds],
  )

  const hasUrl = url.trim() !== ''
  const command = hasUrl ? buildCurlCommand(request, format) : ''
  const warnings = useMemo(() => buildWarnings(request), [request])

  const hasBlocks =
    headers.length > 0 || queryParams.length > 0 || cookies.length > 0 || formFields.length > 0 || !!body || !!auth

  return (
    // @container lives on this outer element so the child below can switch
    // layout against the widget's own width (an element can't query its own
    // size). Narrow: one column, request on top and command below. Wide:
    // request on the left, command on the right, each using the full height.
    // Whatever space is left goes to the parts that can use it, the body
    // editor and the command preview, instead of a blank gap.
    //
    // The min height keeps every part usable when the widget's box is
    // shorter than the layout (the mobile stack gives each widget a fixed,
    // short box): the whole widget scrolls instead of parts overlapping.
    <div className="@container h-full min-h-0 overflow-auto text-xs">
      <div className="flex h-full min-h-[34rem] flex-col gap-2 @2xl:grid @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @2xl:gap-3">
        <div
          className={cn(
            'flex min-h-0 flex-col gap-2',
            // With a body, the request side takes the free height (the body
            // editor grows). Without one it only takes what its blocks need
            // and the command preview takes the rest.
            body ? 'flex-[1_1_0%]' : 'flex-[0_1_auto]',
          )}
        >
          <div className="flex items-end gap-1.5">
            <SegmentedControl
              value={method}
              onChange={setMethod}
              options={HTTP_METHODS.map((m) => ({ label: m, value: m }))}
              className="flex-wrap"
            />
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="ml-auto shrink-0"
              aria-expanded={importOpen}
              aria-controls={importId}
              title="Paste a curl command to fill in the builder"
              onClick={() => {
                setImportOpen((open) => !open)
                setImportError(null)
              }}
            >
              <ClipboardPaste className="size-3" />
              Import
            </Button>
          </div>

          {importOpen && (
            <form
              id={importId}
              className="flex shrink-0 flex-col gap-1 rounded-md border border-border p-1.5"
              onSubmit={(event) => {
                event.preventDefault()
                importCommand(importText)
              }}
            >
              <Textarea
                value={importText}
                onChange={(event) => {
                  setImportText(event.target.value)
                  setImportError(null)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault()
                    importCommand(importText)
                  }
                }}
                placeholder={"curl 'https://api.example.com/users' -H 'Accept: application/json'"}
                spellCheck={false}
                autoFocus
                aria-label="curl command to import"
                className="h-24 resize-none font-mono text-[11px] field-sizing-fixed"
              />
              {importError && <ErrorMessage>{importError}</ErrorMessage>}
              <div className="flex items-center gap-1">
                <p className="mr-auto text-[11px] text-muted-foreground">Replaces the current request.</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setImportOpen(false)
                    setImportError(null)
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="xs" disabled={importText.trim() === ''}>
                  Import command
                </Button>
              </div>
            </form>
          )}

          {importNotes.length > 0 && (
            <div className="flex shrink-0 items-center gap-1 rounded-md border border-border bg-muted/40 p-1.5 text-[11px] text-muted-foreground">
              <ul className="flex flex-1 flex-col gap-0.5" aria-label="Import notes">
                {importNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setImportNotes(EMPTY_NOTES)}
                aria-label="Dismiss import notes"
                className="shrink-0"
              >
                <X className="size-3" />
              </Button>
            </div>
          )}
          <Input
            id={urlId}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onPaste={handleUrlPaste}
            placeholder="https://api.example.com/resource or paste a curl command"
            spellCheck={false}
            aria-label="URL"
            className="font-mono"
          />

          <div className="flex flex-wrap items-center gap-1">
            <AddBlockButton label="Header" onClick={() => setHeaders((prev) => [...prev, newEntry()])} />
            <AddBlockButton label="Query param" onClick={() => setQueryParams((prev) => [...prev, newEntry()])} />
            <AddBlockButton label="Cookie" onClick={() => setCookies((prev) => [...prev, newEntry()])} />
            <AddBlockButton label="Form field" onClick={() => setFormFields((prev) => [...prev, newFormField()])} />
            <AddBlockButton
              label="Body"
              disabled={body !== null}
              title={body !== null ? 'Remove the body block to add another' : undefined}
              onClick={() => setBody({ format: 'json', content: '' })}
            />
            <AddBlockButton
              label="Auth"
              disabled={auth !== null}
              title={auth !== null ? 'Remove the auth block to add another' : undefined}
              onClick={() => setAuth({ scheme: 'bearer', username: '', password: '', token: '' })}
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {FLAG_DEFINITIONS.map((definition) => {
              const active = flagIds.includes(definition.id)
              return (
                <Button
                  key={definition.id}
                  type="button"
                  // The flag itself (e.g. "-v") is in the tooltip rather than on
                  // the button, since it means nothing on sight to anyone who
                  // hasn't memorized curl's short options; the label is what
                  // reads at a glance.
                  title={`${definition.flag} — ${definition.description}`}
                  aria-pressed={active}
                  onClick={() =>
                    setFlagIds((prev) =>
                      active ? prev.filter((id) => id !== definition.id) : [...prev, definition.id],
                    )
                  }
                  className={cn(
                    'h-auto rounded px-1.5 py-1 text-[11px] font-medium',
                    active
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'bg-secondary text-muted-foreground hover:bg-secondary/80',
                  )}
                >
                  {definition.label}
                </Button>
              )
            })}
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto">
            {auth && (
              <BlockGroup label="Auth" onRemove={() => setAuth(null)}>
                <AuthFields auth={auth} onChange={setAuth} />
              </BlockGroup>
            )}

            {headers.length > 0 && (
              <BlockGroup label="Headers">
                {headers.map((header, index) => (
                  <EntryRow
                    key={header.id}
                    entry={header}
                    kind="Header"
                    index={index}
                    namePlaceholder="Header-Name"
                    valuePlaceholder="value"
                    onChange={(next) => setHeaders((prev) => prev.map((h) => (h.id === next.id ? next : h)))}
                    onRemove={() => setHeaders((prev) => prev.filter((h) => h.id !== header.id))}
                  />
                ))}
              </BlockGroup>
            )}

            {queryParams.length > 0 && (
              <BlockGroup label="Query params">
                {queryParams.map((param, index) => (
                  <EntryRow
                    key={param.id}
                    entry={param}
                    kind="Query param"
                    index={index}
                    namePlaceholder="name"
                    valuePlaceholder="value"
                    onChange={(next) => setQueryParams((prev) => prev.map((p) => (p.id === next.id ? next : p)))}
                    onRemove={() => setQueryParams((prev) => prev.filter((p) => p.id !== param.id))}
                  />
                ))}
              </BlockGroup>
            )}

            {cookies.length > 0 && (
              <BlockGroup label="Cookies">
                {cookies.map((cookie, index) => (
                  <EntryRow
                    key={cookie.id}
                    entry={cookie}
                    kind="Cookie"
                    index={index}
                    namePlaceholder="name"
                    valuePlaceholder="value"
                    onChange={(next) => setCookies((prev) => prev.map((c) => (c.id === next.id ? next : c)))}
                    onRemove={() => setCookies((prev) => prev.filter((c) => c.id !== cookie.id))}
                  />
                ))}
              </BlockGroup>
            )}

            {formFields.length > 0 && (
              <BlockGroup label="Form fields">
                {formFields.map((field, index) => (
                  <FormFieldRow
                    key={field.id}
                    field={field}
                    index={index}
                    onChange={(next) => setFormFields((prev) => prev.map((f) => (f.id === next.id ? next : f)))}
                    onRemove={() => setFormFields((prev) => prev.filter((f) => f.id !== field.id))}
                  />
                ))}
              </BlockGroup>
            )}

            {body && (
              <BlockGroup label="Body" onRemove={() => setBody(null)} grow>
                <SegmentedControl
                  value={body.format}
                  onChange={(next) => setBody({ ...body, format: next })}
                  options={BODY_FORMAT_OPTIONS}
                />
                <Textarea
                  value={body.content}
                  onChange={(event) => setBody({ ...body, content: event.target.value })}
                  placeholder="Request body…"
                  spellCheck={false}
                  aria-label="Body content"
                  className="min-h-16 flex-1 resize-none font-mono text-xs field-sizing-fixed"
                />
              </BlockGroup>
            )}

            {!hasBlocks && (
              <p className="rounded-md border border-dashed border-border p-3 text-center text-muted-foreground @2xl:flex @2xl:flex-1 @2xl:items-center @2xl:justify-center">
                Add a block above to build up the request.
              </p>
            )}
          </div>
        </div>

        <div
          className={cn(
            'flex min-h-24 flex-col gap-2 border-t border-border pt-2 @2xl:max-h-none @2xl:border-t-0 @2xl:border-l @2xl:pt-0 @2xl:pl-3',
            // Stacked with a body: the preview sizes to the command (at most
            // half the widget) and the body editor gets the rest. Without a
            // body the preview takes all the free height.
            body ? 'max-h-1/2 flex-[0_1_auto]' : 'flex-[1_1_0%]',
          )}
        >
          {warnings.length > 0 && (
            <div className="flex shrink-0 flex-col gap-0.5">
              {warnings.map((warning) => (
                <ErrorMessage key={warning}>{warning}</ErrorMessage>
              ))}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            <SegmentedControl value={format} onChange={setFormat} options={FORMAT_OPTIONS} />
            <CopyButton value={command} className="ml-auto" />
          </div>
          {!hasUrl ? (
            <ErrorMessage>Enter a URL to build the command</ErrorMessage>
          ) : (
            <pre className="min-h-12 flex-auto overflow-auto whitespace-pre-wrap break-all rounded-md bg-background p-2 font-mono text-[11px] text-foreground dark:bg-muted/40">
              {command}
            </pre>
          )}
        </div>
      </div>
    </div>
  )
}

function AddBlockButton({
  label,
  onClick,
  disabled,
  title,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  title?: string
}) {
  return (
    <Button type="button" variant="outline" size="xs" onClick={onClick} disabled={disabled} title={title}>
      <Plus className="size-3" />
      {label}
    </Button>
  )
}

function BlockGroup({
  label,
  onRemove,
  grow,
  children,
}: {
  label: string
  onRemove?: () => void
  /** Let this block take the free height of the blocks list (the body). */
  grow?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 flex-col gap-1 rounded-md border border-border p-1.5',
        grow && 'min-h-36 flex-1 shrink',
      )}
    >
      <div className="flex items-center gap-2 px-0.5">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        {onRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onRemove}
            aria-label={`Remove ${label.toLowerCase()} block`}
            className="ml-auto text-muted-foreground"
          >
            <X className="size-3" />
          </Button>
        )}
      </div>
      <div className={cn('flex flex-col gap-1', grow && 'min-h-0 flex-1')}>{children}</div>
    </div>
  )
}

function EntryRow({
  entry,
  kind,
  index,
  namePlaceholder,
  valuePlaceholder,
  onChange,
  onRemove,
}: {
  entry: KeyValueEntry
  /** Row kind ("Header", "Query param", "Cookie"), combined with `index`
   * into each field's accessible name — plain placeholder text repeats
   * identically across every row of a kind, which would otherwise give
   * several inputs on the page the exact same accessible name. */
  kind: string
  index: number
  namePlaceholder: string
  valuePlaceholder: string
  onChange: (next: KeyValueEntry) => void
  onRemove: () => void
}) {
  return (
    <div className="flex items-center gap-1">
      <Input
        value={entry.name}
        onChange={(event) => onChange({ ...entry, name: event.target.value })}
        placeholder={namePlaceholder}
        spellCheck={false}
        aria-label={`${kind} ${index + 1} name`}
        className="h-7 min-w-0 flex-1 font-mono text-[11px]"
      />
      <Input
        value={entry.value}
        onChange={(event) => onChange({ ...entry, value: event.target.value })}
        placeholder={valuePlaceholder}
        spellCheck={false}
        aria-label={`${kind} ${index + 1} value`}
        className="h-7 min-w-0 flex-1 font-mono text-[11px]"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        onClick={onRemove}
        aria-label={`Remove ${kind.toLowerCase()} ${index + 1}`}
        className="shrink-0 text-muted-foreground"
      >
        <X className="size-3" />
      </Button>
    </div>
  )
}

function FormFieldRow({
  field,
  index,
  onChange,
  onRemove,
}: {
  field: FormFieldEntry
  index: number
  onChange: (next: FormFieldEntry) => void
  onRemove: () => void
}) {
  return (
    <div className="flex items-center gap-1">
      <Input
        value={field.name}
        onChange={(event) => onChange({ ...field, name: event.target.value })}
        placeholder="name"
        spellCheck={false}
        aria-label={`Form field ${index + 1} name`}
        className="h-7 min-w-0 flex-1 font-mono text-[11px]"
      />
      <Input
        value={field.value}
        onChange={(event) => onChange({ ...field, value: event.target.value })}
        placeholder={field.isFile ? 'path/to/file' : 'value'}
        spellCheck={false}
        aria-label={`Form field ${index + 1} value`}
        className="h-7 min-w-0 flex-1 font-mono text-[11px]"
      />
      <Button
        type="button"
        aria-pressed={field.isFile}
        title="Send as a file (-F name=@value)"
        onClick={() => onChange({ ...field, isFile: !field.isFile })}
        className={cn(
          'h-7 shrink-0 rounded px-1.5 text-[11px] font-medium',
          field.isFile
            ? 'bg-primary text-primary-foreground hover:bg-primary/90'
            : 'bg-secondary text-muted-foreground hover:bg-secondary/80',
        )}
      >
        File
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        onClick={onRemove}
        aria-label={`Remove form field ${index + 1}`}
        className="shrink-0 text-muted-foreground"
      >
        <X className="size-3" />
      </Button>
    </div>
  )
}

function AuthFields({ auth, onChange }: { auth: AuthConfig; onChange: (next: AuthConfig) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <SegmentedControl
        value={auth.scheme}
        onChange={(scheme) => onChange({ ...auth, scheme })}
        options={AUTH_SCHEME_OPTIONS}
      />
      {auth.scheme === 'basic' ? (
        <div className="flex items-center gap-1">
          <Input
            value={auth.username}
            onChange={(event) => onChange({ ...auth, username: event.target.value })}
            placeholder="username"
            spellCheck={false}
            aria-label="Basic auth username"
            className="h-7 min-w-0 flex-1 font-mono text-[11px]"
          />
          <Input
            value={auth.password}
            onChange={(event) => onChange({ ...auth, password: event.target.value })}
            placeholder="password"
            type="password"
            spellCheck={false}
            aria-label="Basic auth password"
            className="h-7 min-w-0 flex-1 font-mono text-[11px]"
          />
        </div>
      ) : (
        <Input
          value={auth.token}
          onChange={(event) => onChange({ ...auth, token: event.target.value })}
          placeholder="token"
          spellCheck={false}
          aria-label="Bearer token"
          className="h-7 font-mono text-[11px]"
        />
      )}
    </div>
  )
}
