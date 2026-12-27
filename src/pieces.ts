/**
 * The music players have brought in, kept on this device for everyone who plays here. It is in IndexedDB and not with the scores,
 * because `localStorage` is small: a few long pieces could fill it, and then scores would stop being saved.
 */
import type { Piece } from './music/piece.ts'

export interface SavedPiece extends Piece { id: string; added: number;
  /** Which part of the file it is, when there were several. */
  part?: string }

const STORE = 'pieces'
let opening: Promise<IDBDatabase> | undefined
function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('piano-basics-pieces', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => {
      // Let a newer copy of the app change the database, and open it again when it is next needed.
      request.result.onversionchange = () => { request.result.close(); opening = undefined }
      request.result.onclose = () => { opening = undefined }
      resolve(request.result)
    }
    request.onerror = () => reject(request.error)
  }).catch((e: unknown) => { opening = undefined; throw e })
  return opening
}
async function run<T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const change = db.transaction(STORE, mode)
    const request = ask(change.objectStore(STORE))
    // Only now is it really saved.
    change.oncomplete = () => resolve(request.result)
    change.onabort = change.onerror = () => reject(change.error)
  })
}

/** These all fail when the browser won't keep data, as in some private windows. */
export const listPieces = async () => (await run<SavedPiece[]>('readonly', (s) => s.getAll())).sort((a, b) => b.added - a.added)
export const getPiece = (id: string) => run<SavedPiece | undefined>('readonly', (s) => s.get(id))
export const deletePiece = (id: string) => run('readwrite', (s) => s.delete(id))
export async function addPiece(piece: Piece, part?: string): Promise<SavedPiece> {
  const added = Date.now()
  // The same music from before the app kept its rhythm gets it now, instead of being listed twice.
  const old = (await listPieces()).find((p) => !p.written && p.title === piece.title && p.part === part && JSON.stringify(p.steps) === JSON.stringify(piece.steps))
  if (old) {
    const updated: SavedPiece = { ...old, ...piece }
    await run('readwrite', (s) => s.put(updated))
    return updated
  }
  const saved: SavedPiece = { ...piece, id: added.toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0'), added, ...(part && { part }) }
  await run('readwrite', (s) => s.add(saved))
  return saved
}
