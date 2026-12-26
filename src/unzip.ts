/** Reads zip files, which compressed MusicXML is. Browsers can unpack the data but not find the files in it. */

/** Throws when the file is damaged, or a file in it is larger than `most` bytes once unpacked. */
export function unzip(bytes: Uint8Array<ArrayBuffer>, most: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // The list of files is at the end, before a comment of up to 65535 bytes.
  let end = bytes.length - 22
  while (end >= 0 && end >= bytes.length - 22 - 65_535 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw new Error('Not a zip file')
  const files = new Map<string, { method: number; size: number; at: number }>()
  let at = view.getUint32(end + 16, true)
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('Damaged zip file')
    const [name, extra, comment] = [28, 30, 32].map((o) => view.getUint16(at + o, true))
    files.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name)), { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), at: view.getUint32(at + 42, true) })
    at += 46 + name + extra + comment
  }
  return {
    names: [...files.keys()],
    /** Null when there is no such file. */
    async read(name: string): Promise<Uint8Array | null> {
      const file = files.get(name)
      if (!file) return null
      const from = file.at + 30 + view.getUint16(file.at + 26, true) + view.getUint16(file.at + 28, true)
      const packed = bytes.subarray(from, from + file.size)
      if (file.method === 0) return packed
      if (file.method !== 8) throw new Error('Unknown compression')
      return collect(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')), most)
    },
  }
}

/** Stops as soon as there is too much, because a tiny file can unpack to a huge one. */
async function collect(stream: ReadableStream<Uint8Array>, most: number): Promise<Uint8Array> {
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = stream.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > most) {
      void reader.cancel().catch(() => {})
      throw new Error('Too big')
    }
    chunks.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.length
  }
  return all
}
