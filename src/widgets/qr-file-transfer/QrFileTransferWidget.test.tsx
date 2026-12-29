import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { hasAnyDirtyWidget } from '@/widgets/useWidgetDirty'
import QrFileTransferWidget from './QrFileTransferWidget'
import { packFile } from './container'
import { createEncoder } from './fountain'

// Generous: these poll in real time and the full suite runs in parallel.
const WAIT = { timeout: 3000 }

let instance = 0
function renderWidget() {
  instance += 1
  return render(<QrFileTransferWidget instanceId={`qr-transfer-${instance}`} mode="grid" />)
}

/** Text that deflate cannot shrink much, to push past the payload limit. */
function incompressibleText(length: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let state = 42
  let out = ''
  for (let index = 0; index < length; index += 1) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    out += alphabet[state >>> 26]
  }
  return out
}

describe('QrFileTransferWidget, sending', () => {
  it('sends pasted text as an animated QR code', async () => {
    const user = userEvent.setup()
    renderWidget()

    await user.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.change(screen.getByLabelText('Text to send'), { target: { value: 'hello from localgrid' } })

    expect(await screen.findByText(/sent as 1 frame/, {}, WAIT)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /start sending/i }))

    expect(screen.getByTitle('Transfer QR code')).toBeInTheDocument()
    expect(screen.getByText('note.txt')).toBeInTheDocument()
    expect(screen.getByText('Cycle 1')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Current cycle' })).toHaveAttribute(
      'aria-valuetext',
      'Frame 1 of 1, cycle 1',
    )
    await user.click(screen.getByRole('button', { name: 'Pause' }))
    expect(screen.getByRole('button', { name: 'Resume' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(screen.getByRole('button', { name: /start sending/i })).toBeInTheDocument()
  })

  it('shows the summary for a dropped file', async () => {
    renderWidget()
    const file = new File(['a,b,c\n'.repeat(400)], 'data.csv', { type: 'text/csv' })
    fireEvent.drop(screen.getByText(/drop a file here/i), { dataTransfer: { files: [file] } })

    expect(screen.getByText('data.csv')).toBeInTheDocument()
    expect(await screen.findByText(/compressed/, {}, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start sending/i })).toBeEnabled()
  })

  it('refuses input over the limit', async () => {
    const user = userEvent.setup()
    renderWidget()

    await user.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.change(screen.getByLabelText('Text to send'), { target: { value: incompressibleText(200_000) } })

    expect(await screen.findByText(/too large/i, {}, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start sending/i })).toBeDisabled()
  })
})

describe('QrFileTransferWidget, state', () => {
  it('counts the role and the source as unsaved changes', async () => {
    const user = userEvent.setup()
    renderWidget()
    expect(hasAnyDirtyWidget()).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Text' }))
    expect(hasAnyDirtyWidget()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'File' }))
    expect(hasAnyDirtyWidget()).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Receive' }))
    expect(hasAnyDirtyWidget()).toBe(true)
  })

  it('keeps a paused transfer on its frame across a remount', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWidget()
    await user.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.change(screen.getByLabelText('Text to send'), { target: { value: incompressibleText(20_000) } })
    await screen.findByText(/sent as \d+ frames/, {}, WAIT)
    await user.click(screen.getByRole('button', { name: /start sending/i }))
    await screen.findByText(/^Frame [2-9] of/, {}, WAIT)
    await user.click(screen.getByRole('button', { name: 'Pause' }))
    const paused = screen.getByText(/^Frame \d+ of/).textContent!

    unmount()
    render(<QrFileTransferWidget instanceId={`qr-transfer-${instance}`} mode="overlay" />)

    expect(await screen.findByText(paused, {}, WAIT)).toBeInTheDocument()
    expect(paused).not.toMatch(/^Frame 1 /)
  })
})

describe('QrFileTransferWidget, receiving', () => {
  const originalSecure = window.isSecureContext

  beforeEach(() => {
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
  })

  afterEach(() => {
    Object.defineProperty(window, 'isSecureContext', { value: originalSecure, configurable: true })
    delete window.BarcodeDetector
    vi.restoreAllMocks()
  })

  it('explains when the browser cannot read QR codes', async () => {
    const user = userEvent.setup()
    renderWidget()

    await user.click(screen.getByRole('button', { name: 'Receive' }))

    expect(screen.getByText(/cannot read qr codes/i)).toBeInTheDocument()
  })

  function stubCamera(frames: () => string | null) {
    window.BarcodeDetector = class {
      static getSupportedFormats = () => Promise.resolve(['qr_code'])
      detect = () => {
        const frame = frames()
        return Promise.resolve(frame === null ? [] : [{ rawValue: frame } as DetectedBarcode])
      }
    }
    const stop = vi.fn()
    const stream = { getTracks: () => [{ stop }], getVideoTracks: () => [] } as unknown as MediaStream
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn().mockResolvedValue(stream), enumerateDevices: vi.fn().mockResolvedValue([]) },
      configurable: true,
    })
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(4)
    return stop
  }

  /** The button stays disabled until the QR support check answers. */
  async function startCamera(user: ReturnType<typeof userEvent.setup>) {
    const button = await screen.findByRole('button', { name: /start camera/i })
    await waitFor(() => expect(button).toBeEnabled(), WAIT)
    await user.click(button)
  }

  it('does not open the camera before the QR support check answers', async () => {
    stubCamera(() => null)
    let answer!: (formats: string[]) => void
    window.BarcodeDetector!.getSupportedFormats = () => new Promise((resolve) => (answer = resolve))

    const user = userEvent.setup()
    renderWidget()
    await user.click(screen.getByRole('button', { name: 'Receive' }))
    expect(screen.getByRole('button', { name: /start camera/i })).toBeDisabled()

    await act(async () => answer([]))
    expect(screen.getByText(/cannot read qr codes/i)).toBeInTheDocument()
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled()
  })

  it('shows which chunks are still missing', async () => {
    const encoder = createEncoder(
      packFile({
        name: 'data.bin',
        type: '',
        bytes: Uint8Array.from(incompressibleText(1000), (c) => c.charCodeAt(0)),
      }),
      200,
    )
    const seen = [0, 2]
    stubCamera(() => (seen.length > 0 ? encoder.frame(seen.shift()!) : null))

    const user = userEvent.setup()
    renderWidget()
    await user.click(screen.getByRole('button', { name: 'Receive' }))
    await startCamera(user)

    const bar = await screen.findByRole('progressbar', { name: 'Chunks received' }, WAIT)
    await waitFor(
      () =>
        expect(bar).toHaveAttribute(
          'aria-valuetext',
          `2 of ${encoder.chunkCount} chunks decoded, ${encoder.chunkCount - 2} missing`,
        ),
      WAIT,
    )
    expect(screen.getByText(`${encoder.chunkCount - 2} missing`)).toBeInTheDocument()
  })

  it('rebuilds a file from the camera feed', async () => {
    const text = 'line of text\n'.repeat(40) + incompressibleText(800)
    const encoder = createEncoder(
      packFile({ name: 'notes.txt', type: 'text/plain', bytes: new TextEncoder().encode(text) }),
      200,
    )
    expect(encoder.chunkCount).toBeGreaterThan(1)
    let seq = 0
    const stop = stubCamera(() => encoder.frame(seq++))

    const user = userEvent.setup()
    renderWidget()
    await user.click(screen.getByRole('button', { name: 'Receive' }))
    await startCamera(user)

    expect(await screen.findByText('notes.txt', {}, WAIT)).toBeInTheDocument()
    expect(screen.getByLabelText('Received text')).toHaveTextContent('line of text')
    expect(screen.getByRole('button', { name: 'Download' })).toBeInTheDocument()
    expect(stop).toHaveBeenCalled()
  })

  it('keeps received chunks across a remount and finishes from there', async () => {
    const encoder = createEncoder(
      packFile({ name: 'half.txt', type: 'text/plain', bytes: new TextEncoder().encode(incompressibleText(1000)) }),
      200,
    )
    const missing = Array.from({ length: encoder.chunkCount }, (_, seq) => seq).filter((seq) => seq !== 0 && seq !== 2)
    let queue = [0, 2]
    stubCamera(() => (queue.length > 0 ? encoder.frame(queue.shift()!) : null))

    const user = userEvent.setup()
    const { unmount } = renderWidget()
    await user.click(screen.getByRole('button', { name: 'Receive' }))
    await startCamera(user)
    await screen.findByText('2 decoded', {}, WAIT)

    unmount()
    render(<QrFileTransferWidget instanceId={`qr-transfer-${instance}`} mode="overlay" />)
    await startCamera(user)
    expect(await screen.findByText('2 decoded', {}, WAIT)).toBeInTheDocument()

    // Only the chunks the first mount never saw.
    queue = missing
    expect(await screen.findByText('half.txt', {}, WAIT)).toBeInTheDocument()
  })

  /** Opens the camera, then leaves a camera switch waiting. Resolve it with `grant`. */
  async function startPendingSwitch(frames: () => string | null) {
    stubCamera(frames)
    const devices = ['a', 'b'].map((deviceId) => ({ kind: 'videoinput', deviceId }))
    vi.mocked(navigator.mediaDevices.enumerateDevices).mockResolvedValue(devices as MediaDeviceInfo[])
    const user = userEvent.setup()
    renderWidget()
    await user.click(screen.getByRole('button', { name: 'Receive' }))
    await startCamera(user)
    const switchButton = await screen.findByRole('button', { name: /switch camera/i })

    const lateStop = vi.fn()
    const late = { getTracks: () => [{ stop: lateStop }], getVideoTracks: () => [] } as unknown as MediaStream
    let resolve!: (stream: MediaStream) => void
    vi.mocked(navigator.mediaDevices.getUserMedia).mockReturnValue(new Promise((done) => (resolve = done)))
    await user.click(switchButton)
    return { user, lateStop, grant: () => act(async () => resolve(late)) }
  }

  it('does not restart the camera when a switch resolves after Stop camera', async () => {
    const { user, lateStop, grant } = await startPendingSwitch(() => null)
    await user.click(screen.getByRole('button', { name: /stop camera/i }))
    await grant()

    expect(lateStop).toHaveBeenCalled()
    expect(screen.queryByLabelText('Camera preview')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start camera/i })).toBeEnabled()
  })

  it('releases a camera that arrives after the file is complete', async () => {
    const encoder = createEncoder(
      packFile({ name: 'done.txt', type: 'text/plain', bytes: new TextEncoder().encode('done') }),
      200,
    )
    let visible = false
    const { lateStop, grant } = await startPendingSwitch(() => (visible ? encoder.frame(0) : null))
    visible = true
    await screen.findByText('done.txt', {}, WAIT)
    await grant()

    expect(lateStop).toHaveBeenCalled()
  })
})
