import { deflateSync, inflateSync } from 'fflate'

/** What travels over the QR stream: the file plus its name and type. */
export interface TransferFile {
  name: string
  type: string
  bytes: Uint8Array
}

/** Inputs above this are refused before compression is attempted. Also the
 * most a received payload may inflate to. */
export const MAX_INPUT_BYTES = 2_000_000

const FLAG_DEFLATE = 1
// flags u8 + raw length u32 before the body, crc32 u32 after it.
const PREFIX_BYTES = 5
const CRC_BYTES = 4
const MAX_FIELD_BYTES = 255

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let index = 0; index < bytes.length; index += 1) {
    crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

/** UTF-8 bytes of `text`, cut on a character boundary to fit one length byte. */
function encodeField(text: string): Uint8Array {
  const encoder = new TextEncoder()
  let chars = [...text]
  let bytes = encoder.encode(text)
  while (bytes.length > MAX_FIELD_BYTES) {
    chars = chars.slice(0, -1)
    bytes = encoder.encode(chars.join(''))
  }
  return bytes
}

/** Serializes a file, deflating it when that makes it smaller, and appends a
 * CRC32 so the receiver can verify the rebuilt bytes. */
export function packFile(file: TransferFile): Uint8Array {
  const name = encodeField(file.name)
  const type = encodeField(file.type)
  const raw = new Uint8Array(2 + name.length + type.length + file.bytes.length)
  raw[0] = name.length
  raw.set(name, 1)
  raw[1 + name.length] = type.length
  raw.set(type, 2 + name.length)
  raw.set(file.bytes, 2 + name.length + type.length)

  const deflated = deflateSync(raw, { level: 9 })
  const useDeflate = deflated.length < raw.length
  const body = useDeflate ? deflated : raw

  const out = new Uint8Array(PREFIX_BYTES + body.length + CRC_BYTES)
  const view = new DataView(out.buffer)
  out[0] = useDeflate ? FLAG_DEFLATE : 0
  view.setUint32(1, raw.length)
  out.set(body, PREFIX_BYTES)
  view.setUint32(PREFIX_BYTES + body.length, crc32(out.subarray(0, PREFIX_BYTES + body.length)))
  return out
}

/** Reverses packFile. Throws when the bytes are damaged or not a packed file. */
export function unpackFile(container: Uint8Array): TransferFile {
  if (container.length < PREFIX_BYTES + CRC_BYTES) throw new Error('The received data is too short.')
  const view = new DataView(container.buffer, container.byteOffset, container.byteLength)
  const end = container.length - CRC_BYTES
  if (view.getUint32(end) !== crc32(container.subarray(0, end))) {
    throw new Error('The received file failed its checksum.')
  }

  const flags = container[0]
  const rawLength = view.getUint32(1)
  if (rawLength > MAX_INPUT_BYTES + 2 * (MAX_FIELD_BYTES + 1)) throw new Error('The received file is too large.')
  const body = container.subarray(PREFIX_BYTES, end)
  // One spare byte: inflating more than declared shows up as a length mismatch.
  const raw = flags & FLAG_DEFLATE ? inflateSync(body, { out: new Uint8Array(rawLength + 1) }) : body
  if (raw.length !== rawLength) throw new Error('The received file is damaged.')

  const nameLength = raw[0]
  const typeOffset = 1 + nameLength
  if (typeOffset >= raw.length) throw new Error('The received file is damaged.')
  const typeLength = raw[typeOffset]
  const dataOffset = typeOffset + 1 + typeLength
  if (dataOffset > raw.length) throw new Error('The received file is damaged.')

  const decoder = new TextDecoder()
  return {
    name: decoder.decode(raw.subarray(1, typeOffset)),
    type: decoder.decode(raw.subarray(typeOffset + 1, dataOffset)),
    bytes: raw.slice(dataOffset),
  }
}
