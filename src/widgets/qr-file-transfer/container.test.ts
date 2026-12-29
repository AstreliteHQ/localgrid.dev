import { describe, expect, it } from 'vitest'
import { crc32, packFile, unpackFile } from './container'

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
})

describe('packFile and unpackFile', () => {
  it('round-trips compressible text and shrinks it', () => {
    const bytes = Uint8Array.from(new TextEncoder().encode('hello world\n'.repeat(500)))
    const packed = packFile({ name: 'notes.txt', type: 'text/plain', bytes })
    expect(packed[0]).toBe(1)
    expect(packed.length).toBeLessThan(bytes.length / 10)
    expect(unpackFile(packed)).toEqual({ name: 'notes.txt', type: 'text/plain', bytes })
  })

  it('stores incompressible bytes as they are', () => {
    let seed = 7
    const bytes = Uint8Array.from({ length: 2000 }, () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 24)
    const packed = packFile({ name: 'random.bin', type: '', bytes })
    expect(packed[0]).toBe(0)
    expect(unpackFile(packed)).toEqual({ name: 'random.bin', type: '', bytes })
  })

  it('keeps non-ASCII names and cuts long ones on a character boundary', () => {
    const name = 'résumé-'.repeat(60) + '.pdf'
    const unpacked = unpackFile(packFile({ name, type: 'application/pdf', bytes: new Uint8Array([1, 2, 3]) }))
    expect(new TextEncoder().encode(unpacked.name).length).toBeLessThanOrEqual(255)
    expect(name.startsWith(unpacked.name)).toBe(true)
    expect(unpackFile(packFile({ name: 'ça.txt', type: 'text/plain', bytes: new Uint8Array() })).name).toBe('ça.txt')
  })

  it('fills the whole field when cutting a very long name', () => {
    const cut = (name: string) => unpackFile(packFile({ name, type: '', bytes: new Uint8Array() })).name
    expect(cut('a'.repeat(100_000))).toBe('a'.repeat(255))
    // Four bytes each, so 63 fit and the 64th must not be split.
    expect(cut('\u{1F600}'.repeat(100))).toBe('\u{1F600}'.repeat(63))
  })

  it('rejects a corrupted byte', () => {
    const packed = packFile({ name: 'a.txt', type: 'text/plain', bytes: new TextEncoder().encode('abc'.repeat(50)) })
    packed[8] ^= 0x40
    expect(() => unpackFile(packed)).toThrow(/checksum/)
  })

  it('rejects data that is too short', () => {
    expect(() => unpackFile(new Uint8Array(4))).toThrow()
  })
})
