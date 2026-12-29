import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, CameraOff, Download, FileCheck, RotateCcw, SwitchCamera } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/CopyButton'
import { ErrorMessage } from '@/components/ErrorMessage'
import { formatFileSize } from '@/widgets/image-converter/imageFormats'
import { useWidgetState } from '@/widgets/useWidgetState'
import type { WidgetProps } from '@/widgets/types'
import { ChunkBar } from './ChunkBar'
import { unpackFile } from './container'
import { FountainDecoder } from './fountain'
import { NO_FRAMES, type ReceivedFile } from './transferState'
import { useWakeLock } from './useWakeLock'

const MAX_PREVIEW_BYTES = 16_000
// Poll interval where requestVideoFrameCallback is missing.
const FALLBACK_POLL_MS = 50

interface Progress {
  rank: number
  chunkCount: number
  totalLength: number
  /** One CHUNK_* value per chunk, for the segmented bar. */
  chunks: Uint8Array
  foreign: boolean
}

const EMPTY_PROGRESS: Progress = { rank: 0, chunkCount: 0, totalLength: 0, chunks: new Uint8Array(), foreign: false }

function progressOf(decoder: FountainDecoder, foreign: boolean): Progress {
  return {
    rank: decoder.rank,
    chunkCount: decoder.session?.chunkCount ?? 0,
    totalLength: decoder.session?.totalLength ?? 0,
    chunks: decoder.chunkStates(),
    foreign,
  }
}

function describeCameraError(cause: unknown): string {
  const name = cause instanceof DOMException ? cause.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera access was blocked. Allow it in the browser site settings, then try again.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device.'
    case 'NotReadableError':
      return 'The camera is in use by another app.'
    default:
      return cause instanceof Error ? cause.message : 'Could not start the camera.'
  }
}

/** Text shown for preview only when it is small and valid UTF-8 without NUL. */
function textPreview(file: ReceivedFile): string | null {
  if (file.bytes.length === 0 || file.bytes.length > MAX_PREVIEW_BYTES) return null
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(file.bytes)
    return text.includes('\0') ? null : text
  } catch {
    return null
  }
}

function downloadFile(file: ReceivedFile) {
  const blob = new Blob([file.bytes as Uint8Array<ArrayBuffer>], { type: file.type || 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name || 'received-file'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function ReceivePanel({ instanceId }: WidgetProps) {
  const [received, setReceived] = useWidgetState<ReceivedFile | null>(instanceId, 'received', null)
  // Every frame that added data, so a remount can rebuild the decoder.
  const [frames, setFrames] = useWidgetState<readonly string[]>(instanceId, 'frames', NO_FRAMES)
  const [restored] = useState(() => {
    const decoder = new FountainDecoder()
    for (const frame of frames) decoder.push(frame)
    return decoder
  })
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [starting, setStarting] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [damaged, setDamaged] = useState(false)
  const [cameras, setCameras] = useState<string[]>([])
  const [progress, setProgress] = useState<Progress>(() => progressOf(restored, false))
  const [formatsOk, setFormatsOk] = useState<boolean | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const decoderRef = useRef(restored)
  // Identifies the latest camera request. Bumping it makes a pending one stale.
  const requestRef = useRef(0)

  const Detector = typeof window === 'undefined' ? undefined : window.BarcodeDetector
  const secure = window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia)

  useEffect(() => {
    return () => {
      requestRef.current += 1
    }
  }, [])

  useEffect(() => {
    if (!Detector) return
    let cancelled = false
    Detector.getSupportedFormats()
      .then((formats) => {
        if (!cancelled) setFormatsOk(formats.includes('qr_code'))
      })
      .catch(() => {
        if (!cancelled) setFormatsOk(false)
      })
    return () => {
      cancelled = true
    }
  }, [Detector])

  useWakeLock(stream !== null)

  // Attach the stream to the video, and stop it when replaced or unmounted.
  // Cleanup is registered even without a video, so no camera is left running.
  useEffect(() => {
    if (!stream) return
    const video = videoRef.current
    streamRef.current = stream
    if (video) {
      video.srcObject = stream
      video.play()?.catch(() => {})
    }
    return () => {
      stream.getTracks().forEach((track) => track.stop())
      if (video) video.srcObject = null
      if (streamRef.current === stream) streamRef.current = null
    }
  }, [stream])

  // Decode loop: one detect() at a time, one per camera frame where possible.
  useEffect(() => {
    const video = videoRef.current
    if (!stream || !video || !Detector) return
    const detector = new Detector({ formats: ['qr_code'] })
    let cancelled = false
    let frameHandle: number | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    const finish = (container: Uint8Array) => {
      try {
        setReceived(unpackFile(container))
        requestRef.current += 1
        setStarting(false)
        setStream(null)
      } catch {
        decoderRef.current = new FountainDecoder()
        setDamaged(true)
        setProgress(EMPTY_PROGRESS)
      }
      setFrames(NO_FRAMES)
    }

    const handle = (codes: DetectedBarcode[]) => {
      const decoder = decoderRef.current
      const accepted: string[] = []
      let foreign = false
      for (const code of codes) {
        const result = decoder.push(code.rawValue)
        if (result === 'foreign') foreign = true
        if (result === 'progress') accepted.push(code.rawValue)
        if (result === 'complete') {
          finish(decoder.container!)
          return
        }
      }
      if (accepted.length > 0) setFrames((previous) => [...previous, ...accepted])
      setProgress((previous) => {
        const nextForeign = codes.length > 0 ? foreign : previous.foreign
        const chunkCount = decoder.session?.chunkCount ?? 0
        // Chunk states only change when the rank does.
        if (decoder.rank === previous.rank && chunkCount === previous.chunkCount && nextForeign === previous.foreign) {
          return previous
        }
        return progressOf(decoder, nextForeign)
      })
    }

    const schedule = () => {
      if (cancelled) return
      if (video.requestVideoFrameCallback) frameHandle = video.requestVideoFrameCallback(tick)
      else timer = setTimeout(tick, FALLBACK_POLL_MS)
    }

    function tick() {
      if (cancelled) return
      if (document.hidden || video!.readyState < 2) {
        schedule()
        return
      }
      detector
        .detect(video!)
        .then((codes) => {
          if (!cancelled) handle(codes)
        })
        .catch(() => {})
        .finally(schedule)
    }

    schedule()
    return () => {
      cancelled = true
      clearTimeout(timer)
      if (frameHandle !== null) video.cancelVideoFrameCallback?.(frameHandle)
    }
  }, [stream, Detector, setReceived, setFrames])

  const startCamera = async (deviceId?: string) => {
    requestRef.current += 1
    const request = requestRef.current
    setCameraError(null)
    setStarting(true)
    // Some phones refuse a second camera while the first is still open.
    streamRef.current?.getTracks().forEach((track) => track.stop())
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' },
        audio: false,
      })
      if (request !== requestRef.current) {
        next.getTracks().forEach((track) => track.stop())
        return
      }
      setStream(next)
      const devices = (await navigator.mediaDevices.enumerateDevices?.()) ?? []
      if (request === requestRef.current) {
        setCameras(devices.filter((device) => device.kind === 'videoinput' && device.deviceId).map((d) => d.deviceId))
      }
    } catch (cause) {
      if (request === requestRef.current) {
        setStream(null)
        setCameraError(describeCameraError(cause))
      }
    } finally {
      if (request === requestRef.current) setStarting(false)
    }
  }

  const stopCamera = () => {
    requestRef.current += 1
    setStarting(false)
    setStream(null)
  }

  const switchCamera = () => {
    const activeId = stream?.getVideoTracks()[0]?.getSettings().deviceId
    const index = cameras.indexOf(activeId ?? '')
    void startCamera(cameras[(index + 1) % cameras.length])
  }

  const startOver = () => {
    decoderRef.current = new FountainDecoder()
    setFrames(NO_FRAMES)
    setProgress(EMPTY_PROGRESS)
    setDamaged(false)
  }

  const receiveAnother = () => {
    startOver()
    setReceived(null)
    if (formatsOk) void startCamera()
  }

  const preview = useMemo(() => (received ? textPreview(received) : null), [received])

  if (received) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5" role="status">
          <FileCheck className="size-4 shrink-0 text-success" />
          <span className="truncate font-medium" title={received.name}>
            {received.name || 'received-file'}
          </span>
          <span className="ml-auto shrink-0 text-muted-foreground">{formatFileSize(received.bytes.length)}</span>
        </div>
        {received.type && <p className="text-muted-foreground">{received.type}</p>}

        {preview !== null && (
          <pre
            aria-label="Received text"
            className="min-h-0 flex-1 overflow-auto rounded-md border border-border bg-muted/30 p-2 font-mono text-xs whitespace-pre-wrap break-all"
          >
            {preview}
          </pre>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          <Button type="button" size="sm" onClick={() => downloadFile(received)} className="gap-1">
            <Download />
            Download
          </Button>
          {preview !== null && <CopyButton value={preview} label="Copy text" />}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={receiveAnother}
            className="ml-auto h-auto gap-1 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            Receive another
          </Button>
        </div>
      </div>
    )
  }

  if (!Detector || formatsOk === false) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center text-muted-foreground">
        <CameraOff className="size-6" />
        <p className="font-medium text-foreground">This browser cannot read QR codes from the camera.</p>
        <p>Receive with Chrome or Edge on Android, or Chrome on macOS. This device can still send.</p>
      </div>
    )
  }

  if (!secure) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center text-muted-foreground">
        <CameraOff className="size-6" />
        <p className="font-medium text-foreground">The camera needs a secure page.</p>
        <p>Open localgrid over https (or on localhost) to receive.</p>
      </div>
    )
  }

  const percent = progress.chunkCount > 0 ? Math.floor((progress.rank / progress.chunkCount) * 100) : 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {stream ? (
        <>
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg bg-black">
            <video
              ref={videoRef}
              muted
              playsInline
              aria-label="Camera preview"
              className="absolute inset-0 size-full object-contain"
            />
            {/* Aiming guide over the live feed. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 aspect-square h-3/4 max-w-[75%] -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 border-white/70"
            />
          </div>

          <ChunkBar states={progress.chunks} />

          <p className="text-muted-foreground" aria-live="polite">
            {progress.chunkCount === 0
              ? 'Point the camera at the moving QR code on the other device.'
              : `Receiving ${formatFileSize(progress.totalLength)}, ${percent}%`}
          </p>
          {progress.foreign && (
            <p className="text-muted-foreground">Another transfer is on screen. Press Start over to switch to it.</p>
          )}
          {damaged && <ErrorMessage>The file arrived damaged. Scanning again.</ErrorMessage>}

          <div className="flex flex-wrap items-center gap-1.5">
            {cameras.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={switchCamera}
                disabled={starting}
                className="h-auto gap-1 px-2 py-1 text-xs"
              >
                <SwitchCamera className="size-3.5" />
                Switch camera
              </Button>
            )}
            {progress.chunkCount > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={startOver}
                className="h-auto gap-1 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="size-3.5" />
                Start over
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={stopCamera}
              className="ml-auto h-auto gap-1 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <CameraOff className="size-3.5" />
              Stop camera
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center text-muted-foreground">
          <Camera className="size-6" />
          <p>
            On the other device, open this widget, choose Send and start sending. Then point this camera at the code.
          </p>
          <Button
            type="button"
            onClick={() => void startCamera()}
            disabled={starting || formatsOk !== true}
            className="gap-1.5"
          >
            <Camera />
            {starting ? 'Starting camera…' : 'Start camera'}
          </Button>
          {cameraError && <ErrorMessage>{cameraError}</ErrorMessage>}
        </div>
      )}
    </div>
  )
}
