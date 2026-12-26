import { expect, test } from 'vitest'
import { unzip } from '../src/unzip.ts'

const join = (parts: Uint8Array[]) => new Uint8Array(parts.flatMap((p) => [...p]))
const encode = (t: string) => new TextEncoder().encode(t)
const deflate = async (t: string) => new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
/** Bytes with some numbers in them: where, how many bytes, and the number. */
function record(size: number, ...numbers: [at: number, bytes: 2 | 4, value: number][]) {
  const view = new DataView(new ArrayBuffer(size))
  for (const [at, bytes, value] of numbers) bytes === 2 ? view.setUint16(at, value, true) : view.setUint32(at, value, true)
  return new Uint8Array(view.buffer)
}
async function zip(files: Record<string, { text: string; store?: boolean }>, comment = '') {
  const [local, central]: Uint8Array[][] = [[], []]
  let at = 0
  for (const [name, { text, store }] of Object.entries(files)) {
    const packed = store ? encode(text) : await deflate(text)
    const method = store ? 0 : 8
    // The extra data here isn't in the list at the end, as in real files.
    const whole = join([record(30, [0, 4, 0x04034b50], [8, 2, method], [26, 2, name.length], [28, 2, 3]), encode(name + 'xyz'), packed])
    local.push(whole)
    central.push(record(46, [0, 4, 0x02014b50], [10, 2, method], [20, 4, packed.length], [24, 4, text.length], [28, 2, name.length], [42, 4, at]), encode(name))
    at += whole.length
  }
  const list = join(central)
  return join([...local, list, record(22, [0, 4, 0x06054b50], [10, 2, Object.keys(files).length], [12, 4, list.length], [16, 4, at], [20, 2, comment.length]), encode(comment)])
}
const text = (bytes: Uint8Array | null) => bytes && new TextDecoder().decode(bytes)

test('reads compressed and plain files, with a comment at the end', async () => {
  const files = unzip(await zip({ mimetype: { text: 'plain', store: true }, 'a/b.xml': { text: '<x/>'.repeat(500) } }, 'made by a test'), 10_000)
  expect(files.names).toEqual(['mimetype', 'a/b.xml'])
  expect(text(await files.read('mimetype'))).toBe('plain')
  expect(text(await files.read('a/b.xml'))).toBe('<x/>'.repeat(500))
  expect(await files.read('gone')).toBeNull()
})
test('stops when a small file unpacks to a huge one', async () => {
  await expect(unzip(await zip({ bomb: { text: '0'.repeat(1_000_000) } }), 50_000).read('bomb')).rejects.toThrow('Too big')
})
test('refuses damaged files', async () => {
  expect(() => unzip(new Uint8Array(5), 100)).toThrow()
  expect(() => unzip(new Uint8Array(500), 100)).toThrow()
  const cut = await zip({ a: { text: 'hello' } })
  expect(() => unzip(cut.slice(20), 100)).toThrow()
})
