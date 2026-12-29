import { describe, expect, it } from 'vitest'
import { decodeBase45, encodeBase45 } from './base45'

const bytes = (text: string) => new TextEncoder().encode(text)

describe('base45', () => {
  it('matches the RFC 9285 examples', () => {
    expect(encodeBase45(bytes('AB'))).toBe('BB8')
    expect(encodeBase45(bytes('Hello!!'))).toBe('%69 VD92EX0')
    expect(encodeBase45(bytes('base-45'))).toBe('UJCLQE7W581')
    expect(new TextDecoder().decode(decodeBase45('QED8WEX0')!)).toBe('ietf!')
  })

  it('round-trips every byte value at odd and even lengths', () => {
    const all = Uint8Array.from({ length: 256 }, (_, index) => index)
    expect(decodeBase45(encodeBase45(all))).toEqual(all)
    expect(decodeBase45(encodeBase45(all.subarray(1)))).toEqual(all.subarray(1))
    expect(decodeBase45('')).toEqual(new Uint8Array())
  })

  it('rejects invalid input', () => {
    expect(decodeBase45('A')).toBeNull()
    expect(decodeBase45('abc')).toBeNull()
    expect(decodeBase45('GGW')).toBeNull()
    expect(decodeBase45('::')).toBeNull()
  })
})
