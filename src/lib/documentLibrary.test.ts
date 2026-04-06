import { beforeEach, describe, expect, it } from 'vitest'

import { buildDocumentBundle } from './documentBundle'
import {
  createLibraryDocument,
  listLibraryEntries,
  loadLibraryDocument,
  loadOrCreateInitialDocument,
  removeLibraryDocument,
  saveLibraryDocument,
} from './documentLibrary'

describe('document library', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    const memoryStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
      clear: () => {
        store.clear()
      },
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      get length() {
        return store.size
      },
    }

    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      configurable: true,
    })
  })

  it('bootstraps the first document automatically', () => {
    const state = loadOrCreateInitialDocument()
    expect(state.entries).toHaveLength(1)
    expect(state.bundle.meta.title).toBeTruthy()
  })

  it('creates and loads a document', () => {
    const created = createLibraryDocument('exam')
    const loaded = loadLibraryDocument(created.id)
    expect(loaded?.meta.subject).toBe('試卷')
  })

  it('saves updates back into the index', () => {
    const created = createLibraryDocument('article')
    const nextBundle = buildDocumentBundle({
      meta: {
        ...created.bundle.meta,
        title: '新的標題',
      },
      content: created.bundle.content,
      html: '',
    })

    saveLibraryDocument(created.id, nextBundle, 'article')
    expect(listLibraryEntries()[0]?.title).toBe('新的標題')
  })

  it('removes a document from the library', () => {
    const created = createLibraryDocument('worksheet')
    const remaining = removeLibraryDocument(created.id)
    expect(remaining).toHaveLength(0)
  })
})
