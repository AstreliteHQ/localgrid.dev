/** Base45 (RFC 9285). Its alphabet is exactly the QR alphanumeric charset,
 * so a base45 string is stored in the denser alphanumeric mode. */
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'

const LOOKUP = new Map<string, number>([...ALPHABET].map((char, index) => [char, index]))

export function encodeBase45(bytes: Uint8Array): string {
  let out = ''
  for (let index = 0; index + 1 < bytes.length; index += 2) {
    const value = bytes[index] * 256 + bytes[index + 1]
    out += ALPHABET[value % 45] + ALPHABET[Math.floor(value / 45) % 45] + ALPHABET[Math.floor(value / 2025)]
  }
  if (bytes.length % 2 === 1) {
    const value = bytes[bytes.length - 1]
    out += ALPHABET[value % 45] + ALPHABET[Math.floor(value / 45)]
  }
  return out
}

/** Returns null for anything that is not valid base45. */
export function decodeBase45(text: string): Uint8Array | null {
  if (text.length % 3 === 1) return null
  const out = new Uint8Array(Math.floor(text.length / 3) * 2 + (text.length % 3 === 2 ? 1 : 0))
  let written = 0
  for (let index = 0; index < text.length; index += 3) {
    const c = LOOKUP.get(text[index])
    const d = LOOKUP.get(text[index + 1])
    if (c === undefined || d === undefined) return null
    if (index + 2 < text.length) {
      const e = LOOKUP.get(text[index + 2])
      if (e === undefined) return null
      const value = c + d * 45 + e * 2025
      if (value > 0xffff) return null
      out[written++] = value >> 8
      out[written++] = value & 0xff
    } else {
      const value = c + d * 45
      if (value > 0xff) return null
      out[written++] = value
    }
  }
  return out
}
