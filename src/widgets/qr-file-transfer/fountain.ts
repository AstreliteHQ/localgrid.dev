import { decodeBase45, encodeBase45 } from './base45'
import { crc32 } from './container'

/** Largest packed (compressed) file the stream carries. */
export const MAX_PAYLOAD_BYTES = 128_000

/** Most chunks a transfer may have: a full payload at the smallest frame size.
 * Keeps a crafted frame from making the receiver track tens of thousands. */
export const MAX_CHUNK_COUNT = 640

/** Marks a frame as ours, so other QR codes are dropped without decoding. */
export const FRAME_PREFIX = 'LQ1'

// sessionId u32, chunk count u16, chunk size u16, total length u32, seq u32.
const HEADER_BYTES = 16

export interface FrameHeader {
  sessionId: number
  chunkCount: number
  chunkSize: number
  totalLength: number
  seq: number
}

export interface Encoder {
  sessionId: number
  chunkCount: number
  frame: (seq: number) => string
}

/** Small seeded PRNG, so sender and receiver derive the same chunk mix. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Chunks a frame combines, as a bitset. The first `chunkCount` frames carry
 * one chunk each; every later frame XORs a random half of them. */
function frameCoefficients(sessionId: number, chunkCount: number, seq: number): Uint32Array {
  const coef = new Uint32Array(Math.ceil(chunkCount / 32))
  if (seq < chunkCount) {
    coef[seq >>> 5] |= 1 << (seq & 31)
    return coef
  }
  const random = mulberry32(sessionId ^ Math.imul(seq, 0x9e3779b1))
  let any = false
  for (let index = 0; index < chunkCount; index += 1) {
    if (random() < 0.5) {
      coef[index >>> 5] |= 1 << (index & 31)
      any = true
    }
  }
  if (!any) {
    const index = seq % chunkCount
    coef[index >>> 5] |= 1 << (index & 31)
  }
  return coef
}

function forEachBit(coef: Uint32Array, visit: (index: number) => void) {
  for (let word = 0; word < coef.length; word += 1) {
    let bits = coef[word]
    while (bits !== 0) {
      const low = bits & -bits
      visit(word * 32 + 31 - Math.clz32(low))
      bits = (bits ^ low) >>> 0
    }
  }
}

function xorInto(target: Uint8Array, source: Uint8Array) {
  for (let index = 0; index < target.length; index += 1) target[index] ^= source[index]
}

/** Same bytes and chunk size always give the same session, so a sender that
 * remounts keeps feeding a receiver that is already halfway through. */
function sessionIdFor(container: Uint8Array, chunkSize: number): number {
  return (crc32(container) ^ Math.imul(chunkSize, 0x85ebca6b)) >>> 0
}

export function createEncoder(container: Uint8Array, chunkSize: number): Encoder {
  if (container.length === 0) throw new Error('Nothing to send.')
  if (container.length > MAX_PAYLOAD_BYTES) throw new Error('The file is too large to send.')
  const chunkCount = Math.ceil(container.length / chunkSize)
  if (chunkCount > MAX_CHUNK_COUNT) throw new Error('The frame size is too small for this file.')
  const sessionId = sessionIdFor(container, chunkSize)
  const chunks = Array.from({ length: chunkCount }, (_, index) => {
    const chunk = new Uint8Array(chunkSize)
    chunk.set(container.subarray(index * chunkSize, (index + 1) * chunkSize))
    return chunk
  })

  const frame = (seq: number) => {
    const packet = new Uint8Array(HEADER_BYTES + chunkSize)
    const view = new DataView(packet.buffer)
    view.setUint32(0, sessionId)
    view.setUint16(4, chunkCount)
    view.setUint16(6, chunkSize)
    view.setUint32(8, container.length)
    view.setUint32(12, seq >>> 0)
    const payload = packet.subarray(HEADER_BYTES)
    forEachBit(frameCoefficients(sessionId, chunkCount, seq >>> 0), (index) => xorInto(payload, chunks[index]))
    return FRAME_PREFIX + encodeBase45(packet)
  }

  return { sessionId, chunkCount, frame }
}

export function parseFrame(text: string): { header: FrameHeader; payload: Uint8Array } | null {
  if (!text.startsWith(FRAME_PREFIX)) return null
  const packet = decodeBase45(text.slice(FRAME_PREFIX.length))
  if (!packet || packet.length < HEADER_BYTES) return null
  const view = new DataView(packet.buffer)
  const header: FrameHeader = {
    sessionId: view.getUint32(0),
    chunkCount: view.getUint16(4),
    chunkSize: view.getUint16(6),
    totalLength: view.getUint32(8),
    seq: view.getUint32(12),
  }
  const { chunkCount, chunkSize, totalLength } = header
  const valid =
    chunkCount > 0 &&
    chunkCount <= MAX_CHUNK_COUNT &&
    chunkSize > 0 &&
    packet.length === HEADER_BYTES + chunkSize &&
    totalLength > 0 &&
    totalLength <= MAX_PAYLOAD_BYTES &&
    totalLength <= chunkCount * chunkSize &&
    totalLength > (chunkCount - 1) * chunkSize
  return valid ? { header, payload: packet.subarray(HEADER_BYTES) } : null
}

export type PushResult = 'invalid' | 'foreign' | 'duplicate' | 'progress' | 'complete'

interface Row {
  coef: Uint32Array
  data: Uint8Array
}

/** Per-chunk receiver state: not seen, mixed into frames still unsolved, or known. */
export const CHUNK_MISSING = 0
export const CHUNK_PARTIAL = 1
export const CHUNK_DECODED = 2

function xorWords(target: Uint32Array, source: Uint32Array) {
  for (let index = 0; index < target.length; index += 1) target[index] ^= source[index]
}

function isSingleBit(coef: Uint32Array): boolean {
  let found = false
  for (const word of coef) {
    if (word === 0) continue
    if (found || (word & (word - 1)) !== 0) return false
    found = true
  }
  return found
}

/** Rebuilds the container from frames received in any order, by Gaussian
 * elimination over GF(2). Rows stay fully reduced as frames arrive, so a row
 * with a single chunk left is that chunk, decoded. Any `chunkCount`
 * independent frames suffice, which random frames reach after about two extra. */
export class FountainDecoder {
  session: Omit<FrameHeader, 'seq'> | null = null
  rank = 0
  private pivots: (Row | undefined)[] = []
  private result: Uint8Array | null = null

  get progress(): number {
    return this.session ? this.rank / this.session.chunkCount : 0
  }

  get container(): Uint8Array | null {
    return this.result
  }

  /** One CHUNK_* value per chunk. */
  chunkStates(): Uint8Array {
    const states = new Uint8Array(this.session?.chunkCount ?? 0)
    this.pivots.forEach((row, column) => {
      if (row) states[column] = isSingleBit(row.coef) ? CHUNK_DECODED : CHUNK_PARTIAL
    })
    return states
  }

  push(text: string): PushResult {
    const parsed = parseFrame(text)
    if (!parsed) return 'invalid'
    const { header, payload } = parsed
    if (!this.session) {
      const { sessionId, chunkCount, chunkSize, totalLength } = header
      this.session = { sessionId, chunkCount, chunkSize, totalLength }
      this.pivots = new Array(chunkCount)
    } else if (
      header.sessionId !== this.session.sessionId ||
      header.chunkCount !== this.session.chunkCount ||
      header.chunkSize !== this.session.chunkSize ||
      header.totalLength !== this.session.totalLength
    ) {
      return 'foreign'
    }
    if (this.result) return 'duplicate'

    const { sessionId, chunkCount } = this.session
    const coef = frameCoefficients(sessionId, chunkCount, header.seq)
    const data = payload.slice()

    // Clear every column that has a pivot. A reduced pivot row has no other
    // pivot column set, so one pass over the original bits is enough.
    forEachBit(coef.slice(), (column) => {
      const pivot = this.pivots[column]
      if (!pivot) return
      xorWords(coef, pivot.coef)
      xorInto(data, pivot.data)
    })

    let column = -1
    forEachBit(coef, (index) => {
      if (column < 0) column = index
    })
    if (column < 0) return 'duplicate'

    // Keep the other rows reduced: remove the new pivot column from them.
    const word = column >>> 5
    const bit = 1 << (column & 31)
    for (const row of this.pivots) {
      if (row && (row.coef[word] & bit) !== 0) {
        xorWords(row.coef, coef)
        xorInto(row.data, data)
      }
    }
    this.pivots[column] = { coef, data }
    this.rank += 1
    if (this.rank < chunkCount) return 'progress'

    // Full rank in reduced form: every row is a single chunk.
    const { chunkSize, totalLength } = this.session
    const out = new Uint8Array(chunkCount * chunkSize)
    this.pivots.forEach((row, index) => out.set(row!.data, index * chunkSize))
    this.result = out.slice(0, totalLength)
    return 'complete'
  }
}
