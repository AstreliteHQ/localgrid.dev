import { describe, expect, it } from 'vitest'
import {
  CHUNK_DECODED,
  CHUNK_MISSING,
  CHUNK_PARTIAL,
  createEncoder,
  FountainDecoder,
  FRAME_PREFIX,
  MAX_PAYLOAD_BYTES,
  parseFrame,
} from './fountain'

function randomBytes(length: number, seed: number): Uint8Array {
  let state = seed
  return Uint8Array.from({ length }, () => (state = (Math.imul(state, 1103515245) + 12345) >>> 0) >>> 24)
}

function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items]
  let state = seed
  for (let index = out.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    const swap = state % (index + 1)
    ;[out[index], out[swap]] = [out[swap], out[index]]
  }
  return out
}

describe('fountain code', () => {
  it('decodes from the plain chunks alone', () => {
    const data = randomBytes(1234, 1)
    const encoder = createEncoder(data, 100)
    expect(encoder.chunkCount).toBe(13)
    const decoder = new FountainDecoder()
    const results = Array.from({ length: encoder.chunkCount }, (_, seq) => decoder.push(encoder.frame(seq)))
    expect(results.at(-1)).toBe('complete')
    expect(decoder.container).toEqual(data)
  })

  it('decodes in any order for a receiver that joins late', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const data = randomBytes(20000 + seed * 333, seed)
      const encoder = createEncoder(data, 400)
      const k = encoder.chunkCount
      // Skip the plain chunks and most of the first repair frames.
      const frames = shuffled(
        Array.from({ length: k + 40 }, (_, index) => encoder.frame(k * 2 + index)),
        seed,
      )
      const decoder = new FountainDecoder()
      let used = 0
      for (const frame of frames) {
        used += 1
        if (decoder.push(frame) === 'complete') break
      }
      expect(decoder.container).toEqual(data)
      expect(used).toBeLessThanOrEqual(k + 10)
    }
  })

  it('mixes plain and repair frames with drops', () => {
    const data = randomBytes(5000, 9)
    const encoder = createEncoder(data, 200)
    const decoder = new FountainDecoder()
    for (let seq = 0; decoder.container === null && seq < 500; seq += 1) {
      if (seq % 3 === 0) continue
      decoder.push(encoder.frame(seq))
    }
    expect(decoder.container).toEqual(data)
  })

  it('reports progress, duplicates and foreign sessions', () => {
    const encoder = createEncoder(randomBytes(1000, 3), 100)
    const other = createEncoder(randomBytes(1000, 4), 100)
    const decoder = new FountainDecoder()
    expect(decoder.push(encoder.frame(0))).toBe('progress')
    expect(decoder.progress).toBeCloseTo(0.1)
    expect(decoder.push(encoder.frame(0))).toBe('duplicate')
    expect(decoder.push(other.frame(1))).toBe('foreign')
    expect(decoder.push('https://example.com')).toBe('invalid')
    expect(decoder.push(FRAME_PREFIX + 'NOT BASE45!')).toBe('invalid')
  })

  it('tracks which chunks are decoded, partly known or missing', () => {
    const encoder = createEncoder(randomBytes(1000, 8), 100)
    const decoder = new FountainDecoder()
    decoder.push(encoder.frame(2))
    decoder.push(encoder.frame(5))
    const states = decoder.chunkStates()
    expect(states).toHaveLength(10)
    expect(states[2]).toBe(CHUNK_DECODED)
    expect(states[5]).toBe(CHUNK_DECODED)
    expect(states.filter((state) => state === CHUNK_MISSING)).toHaveLength(8)

    // A mixed frame involving unknown chunks only partly fills one slot.
    let seq = encoder.chunkCount
    while (decoder.push(encoder.frame(seq)) !== 'progress') seq += 1
    expect(decoder.chunkStates().filter((state) => state === CHUNK_PARTIAL).length).toBeLessThanOrEqual(1)
    expect(decoder.chunkStates().filter((state) => state === CHUNK_MISSING)).toHaveLength(7)

    for (let next = 0; decoder.container === null; next += 1) decoder.push(encoder.frame(next))
    expect([...decoder.chunkStates()].every((state) => state === CHUNK_DECODED)).toBe(true)
  })

  it('keeps the same session for the same data and chunk size', () => {
    const data = randomBytes(800, 5)
    expect(createEncoder(data, 100).sessionId).toBe(createEncoder(data, 100).sessionId)
    expect(createEncoder(data, 100).sessionId).not.toBe(createEncoder(data, 200).sessionId)
  })

  it('emits only QR alphanumeric characters', () => {
    const frame = createEncoder(randomBytes(900, 6), 300).frame(7)
    expect(frame).toMatch(/^[0-9A-Z $%*+\-./:]+$/)
    expect(parseFrame(frame)?.header).toMatchObject({ chunkCount: 3, chunkSize: 300, totalLength: 900, seq: 7 })
  })

  it('refuses payloads over the limit', () => {
    expect(() => createEncoder(new Uint8Array(MAX_PAYLOAD_BYTES + 1), 400)).toThrow()
  })
})
