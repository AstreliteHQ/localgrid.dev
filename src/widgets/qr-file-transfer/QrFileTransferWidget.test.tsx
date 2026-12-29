import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
    await user.click(await screen.findByRole('button', { name: /start camera/i }))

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
    await user.click(await screen.findByRole('button', { name: /start camera/i }))

    expect(await screen.findByText('notes.txt', {}, WAIT)).toBeInTheDocument()
    expect(screen.getByLabelText('Received text')).toHaveTextContent('line of text')
    expect(screen.getByRole('button', { name: 'Download' })).toBeInTheDocument()
    expect(stop).toHaveBeenCalled()
  })
})
