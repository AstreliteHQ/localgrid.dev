import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { FileUp, FolderOpen, Pause, Play, Send, Square, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorMessage } from '@/components/ErrorMessage'
import { Field } from '@/components/Field'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { formatFileSize } from '@/widgets/image-converter/imageFormats'
import { useWidgetState } from '@/widgets/useWidgetState'
import type { WidgetProps } from '@/widgets/types'
import { MAX_INPUT_BYTES, packFile, type TransferFile } from './container'
import { createEncoder, MAX_PAYLOAD_BYTES } from './fountain'
import {
  CHUNK_BYTES,
  DEFAULT_FRAME_SIZE,
  DEFAULT_SOURCE,
  DEFAULT_SPEED,
  DEFAULT_TEXT_NAME,
  FPS,
  FRAME_SIZE_OPTIONS,
  SPEED_OPTIONS,
  type FrameSize,
  type Source,
  type Speed,
} from './transferState'
import { useWakeLock } from './useWakeLock'

const SOURCE_OPTIONS: { label: string; value: Source }[] = [
  { label: 'File', value: 'file' },
  { label: 'Text', value: 'text' },
]

// Lets typing settle before compressing pasted text again.
const TEXT_DEBOUNCE_MS = 200

/** A packed payload, tagged with the exact input it came from so a stale one
 * is never shown next to newer input. */
interface Prepared {
  input: File | string
  name: string
  rawSize: number
  container: Uint8Array | null
  error: string | null
}

const tooLarge = (size: number, limit: number, what: string) =>
  `Too large: ${formatFileSize(size)}${what}, the limit is ${formatFileSize(limit)}.`

async function prepare(input: File | string, textName: string): Promise<Omit<Prepared, 'input'>> {
  const name = typeof input === 'string' ? textName.trim() || DEFAULT_TEXT_NAME : input.name
  const rawSize = typeof input === 'string' ? new TextEncoder().encode(input).length : input.size
  if (rawSize > MAX_INPUT_BYTES) {
    return { name, rawSize, container: null, error: tooLarge(rawSize, MAX_INPUT_BYTES, '') }
  }
  const file: TransferFile =
    typeof input === 'string'
      ? { name, type: 'text/plain', bytes: new TextEncoder().encode(input) }
      : { name, type: input.type, bytes: new Uint8Array(await input.arrayBuffer()) }
  const container = packFile(file)
  if (container.length > MAX_PAYLOAD_BYTES) {
    return {
      name,
      rawSize,
      container: null,
      error: tooLarge(container.length, MAX_PAYLOAD_BYTES, ' after compression'),
    }
  }
  return { name, rawSize, container, error: null }
}

export function SendPanel({ instanceId }: WidgetProps) {
  const [source, setSource] = useWidgetState<Source>(instanceId, 'source', DEFAULT_SOURCE)
  const [file, setFile] = useWidgetState<File | null>(instanceId, 'file', null)
  const [text, setText] = useWidgetState(instanceId, 'text', '')
  const [textName, setTextName] = useWidgetState(instanceId, 'textName', DEFAULT_TEXT_NAME)
  const [speed, setSpeed] = useWidgetState<Speed>(instanceId, 'speed', DEFAULT_SPEED)
  const [frameSize, setFrameSize] = useWidgetState<FrameSize>(instanceId, 'frameSize', DEFAULT_FRAME_SIZE)
  const [sending, setSending] = useWidgetState(instanceId, 'sending', false)
  const [paused, setPaused] = useWidgetState(instanceId, 'paused', false)
  const [prepared, setPrepared] = useState<Prepared | null>(null)
  const [seq, setSeq] = useWidgetState(instanceId, 'seq', 0)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const textNameId = useId()

  const input: File | string | null = source === 'file' ? file : text === '' ? null : text
  const current = prepared && prepared.input === input && input !== null ? prepared : null
  const effectiveName = typeof input === 'string' ? textName.trim() || DEFAULT_TEXT_NAME : null
  const ready = current?.container && (effectiveName === null || current.name === effectiveName) ? current : null

  useEffect(() => {
    if (input === null) return
    let cancelled = false
    const timer = setTimeout(
      () => {
        prepare(input, textName)
          .then((result) => {
            if (!cancelled) setPrepared({ input, ...result })
          })
          .catch((cause: unknown) => {
            if (cancelled) return
            const message = cause instanceof Error ? cause.message : 'Could not read the file.'
            setPrepared({ input, name: '', rawSize: 0, container: null, error: message })
          })
      },
      typeof input === 'string' ? TEXT_DEBOUNCE_MS : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [input, textName])

  const chunkBytes = CHUNK_BYTES[frameSize]
  const container = ready?.container ?? null
  const encoder = useMemo(() => (container ? createEncoder(container, chunkBytes) : null), [container, chunkBytes])
  const live = sending && encoder !== null

  useWakeLock(live && !paused)

  useEffect(() => {
    if (!live || paused) return
    const timer = setInterval(() => {
      if (!document.hidden) setSeq((value) => value + 1)
    }, 1000 / FPS[speed])
    return () => clearInterval(timer)
  }, [live, paused, speed, setSeq])

  const frame = useMemo(() => encoder?.frame(seq) ?? '', [encoder, seq])

  const accept = (next: File | null | undefined) => {
    if (next) setFile(next)
  }

  const clearFile = () => {
    setFile(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const start = () => {
    setSeq(0)
    setPaused(false)
    setSending(true)
  }

  const changeFrameSize = (next: FrameSize) => {
    setFrameSize(next)
    setSeq(0)
  }

  const estimateSeconds = encoder ? Math.max(1, Math.ceil((encoder.chunkCount + 2) / FPS[speed])) : 0

  if (live && ready) {
    // One cycle is chunkCount frames: roughly what a receiver needs.
    const chunkCount = encoder.chunkCount
    const cycle = Math.floor(seq / chunkCount) + 1
    const position = (seq % chunkCount) + 1
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-2 text-muted-foreground">
          <span className="truncate font-medium text-foreground" title={ready.name}>
            {ready.name}
          </span>
          <span className="ml-auto shrink-0">Cycle {cycle}</span>
        </div>

        {/* White surface in every theme, for scan contrast. */}
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <QRCodeSVG
            value={frame}
            level="L"
            marginSize={4}
            bgColor="#ffffff"
            fgColor="#000000"
            title="Transfer QR code"
            className="rounded-md"
            style={{ width: '100%', height: '100%' }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <div
            role="progressbar"
            aria-label="Current cycle"
            aria-valuemin={0}
            aria-valuemax={chunkCount}
            aria-valuenow={position}
            aria-valuetext={`Frame ${position} of ${chunkCount}, cycle ${cycle}`}
            className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${(position / chunkCount) * 100}%` }} />
          </div>
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>
              Frame {position} of {chunkCount}
            </span>
            <span className="ml-auto">{cycle === 1 ? 'Plain chunks' : 'Mixed frames, they fill any gaps'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setPaused((value) => !value)}
            className="h-auto gap-1 px-2 py-1 text-xs"
          >
            {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setSending(false)}
            className="h-auto gap-1 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <Square className="size-3.5" />
            Stop
          </Button>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <div role="group" aria-label="Speed">
              <SegmentedControl value={speed} onChange={setSpeed} options={SPEED_OPTIONS} />
            </div>
            <div role="group" aria-label="Frame size">
              <SegmentedControl value={frameSize} onChange={changeFrameSize} options={FRAME_SIZE_OPTIONS} />
            </div>
          </div>
        </div>

        <p className="text-muted-foreground">
          Scan this code with localgrid QR File Transfer, in Receive mode, on another device.
        </p>
      </div>
    )
  }

  return (
    <div
      onDragOver={(event) => {
        if (source !== 'file') return
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        setDragging(false)
      }}
      onDrop={(event) => {
        if (source !== 'file') return
        event.preventDefault()
        setDragging(false)
        accept(event.dataTransfer?.files?.[0])
      }}
      className="flex min-h-0 flex-1 flex-col gap-2"
    >
      <SegmentedControl value={source} onChange={setSource} options={SOURCE_OPTIONS} className="self-start" />

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        aria-label="File to send"
        onChange={(event) => accept(event.target.files?.[0])}
      />

      {source === 'file' &&
        (file ? (
          <div
            className={cn(
              'flex items-center gap-2 rounded-lg border border-border px-2 py-1.5',
              dragging && 'border-ring bg-muted/50',
            )}
          >
            <span className="truncate font-medium" title={file.name}>
              {file.name}
            </span>
            <span className="ml-auto shrink-0 text-muted-foreground">{formatFileSize(file.size)}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={clearFile}
              aria-label="Remove file"
              className="shrink-0 text-muted-foreground"
            >
              <X />
            </Button>
          </div>
        ) : (
          <div
            className={cn(
              'flex min-h-24 flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border p-4 text-center text-muted-foreground transition-colors',
              dragging && 'border-ring bg-muted/50 text-foreground',
            )}
          >
            <FileUp className="size-6" />
            <span className="font-medium">Drop a file here</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
              className="h-auto gap-1 px-2 py-1 text-xs"
            >
              <FolderOpen className="size-3.5" />
              Browse
            </Button>
            <span>Up to {formatFileSize(MAX_PAYLOAD_BYTES)} after compression.</span>
          </div>
        ))}

      {source === 'text' && (
        <>
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Text to send…"
            spellCheck={false}
            aria-label="Text to send"
            className="min-h-20 flex-1 font-mono text-xs"
          />
          <Field label="File name" htmlFor={textNameId}>
            <Input
              id={textNameId}
              value={textName}
              onChange={(event) => setTextName(event.target.value)}
              placeholder={DEFAULT_TEXT_NAME}
            />
          </Field>
        </>
      )}

      {current?.error && <ErrorMessage>{current.error}</ErrorMessage>}

      {ready && encoder && (
        <p className="text-muted-foreground">
          {formatFileSize(ready.rawSize)}, sent as {encoder.chunkCount} {encoder.chunkCount === 1 ? 'frame' : 'frames'}
          {ready.container!.length < ready.rawSize && ` (${formatFileSize(ready.container!.length)} compressed)`}, about{' '}
          {estimateSeconds} s.
        </p>
      )}

      <Button type="button" onClick={start} disabled={!ready} className="mt-auto gap-1.5 self-start">
        <Send />
        Start sending
      </Button>
    </div>
  )
}
