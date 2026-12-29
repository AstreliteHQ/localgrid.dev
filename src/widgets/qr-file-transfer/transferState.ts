import type { TransferFile } from './container'

export type Role = 'send' | 'receive'
export type Source = 'file' | 'text'
export type Speed = 'slow' | 'normal' | 'fast'
export type FrameSize = 'small' | 'medium' | 'large'

export const DEFAULT_ROLE: Role = 'send'
export const DEFAULT_SOURCE: Source = 'file'
export const DEFAULT_SPEED: Speed = 'normal'
export const DEFAULT_FRAME_SIZE: FrameSize = 'medium'
export const DEFAULT_TEXT_NAME = 'note.txt'

/** Frames per second shown by the sender. */
export const FPS: Record<Speed, number> = { slow: 5, normal: 8, fast: 12 }

/** Payload bytes per frame. With error correction L these give QR versions
 * of about 9, 14 and 19. */
export const CHUNK_BYTES: Record<FrameSize, number> = { small: 200, medium: 400, large: 700 }

export const SPEED_OPTIONS: { label: string; value: Speed }[] = [
  { label: 'Slow', value: 'slow' },
  { label: 'Normal', value: 'normal' },
  { label: 'Fast', value: 'fast' },
]

export const FRAME_SIZE_OPTIONS: { label: string; value: FrameSize }[] = [
  { label: 'Small', value: 'small' },
  { label: 'Medium', value: 'medium' },
  { label: 'Large', value: 'large' },
]

export type ReceivedFile = TransferFile

/** Default for the receiver's accepted frames. Shared so the reference is stable. */
export const NO_FRAMES: readonly string[] = []
