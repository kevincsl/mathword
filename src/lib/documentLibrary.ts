import type { DocumentBundle } from './documentBundle'
import { createTemplateBundle, type TemplateId } from './documentTemplates'

export const LOCAL_LIBRARY_INDEX_KEY = 'paperforge-library-index'
export const LOCAL_ACTIVE_DOCUMENT_ID_KEY = 'paperforge-active-document-id'

export type LibraryEntry = {
  id: string
  title: string
  updatedAt: string
  templateId: TemplateId
}

export type LibraryBootstrap = {
  activeId: string
  activeTemplateId: TemplateId
  bundle: DocumentBundle
  entries: LibraryEntry[]
}

function storageKey(id: string) {
  return `paperforge-document-${id}`
}

function readEntries(): LibraryEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_LIBRARY_INDEX_KEY)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.filter((item): item is LibraryEntry => {
      return Boolean(item && typeof item.id === 'string' && typeof item.title === 'string')
    })
  } catch {
    return []
  }
}

function writeEntries(entries: LibraryEntry[]) {
  window.localStorage.setItem(LOCAL_LIBRARY_INDEX_KEY, JSON.stringify(entries))
}

export function listLibraryEntries() {
  return readEntries().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

export function setActiveLibraryDocumentId(id: string) {
  window.localStorage.setItem(LOCAL_ACTIVE_DOCUMENT_ID_KEY, id)
}

export function getActiveLibraryDocumentId() {
  return window.localStorage.getItem(LOCAL_ACTIVE_DOCUMENT_ID_KEY)
}

export function saveLibraryDocument(id: string, bundle: DocumentBundle, templateId: TemplateId) {
  window.localStorage.setItem(storageKey(id), JSON.stringify(bundle))
  const entries = readEntries()
  const nextEntry: LibraryEntry = {
    id,
    title: bundle.meta.title,
    updatedAt: bundle.updatedAt,
    templateId,
  }
  const nextEntries = [nextEntry, ...entries.filter((entry) => entry.id !== id)]
  writeEntries(nextEntries)
  setActiveLibraryDocumentId(id)
  return nextEntries
}

export function loadLibraryDocument(id: string) {
  const raw = window.localStorage.getItem(storageKey(id))
  if (!raw) {
    return null
  }
  try {
    return JSON.parse(raw) as DocumentBundle
  } catch {
    return null
  }
}

export function removeLibraryDocument(id: string) {
  window.localStorage.removeItem(storageKey(id))
  const remaining = readEntries().filter((entry) => entry.id !== id)
  writeEntries(remaining)

  const activeId = getActiveLibraryDocumentId()
  if (activeId === id) {
    if (remaining[0]) {
      setActiveLibraryDocumentId(remaining[0].id)
    } else {
      window.localStorage.removeItem(LOCAL_ACTIVE_DOCUMENT_ID_KEY)
    }
  }

  return remaining
}

function createId() {
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function createLibraryDocument(templateId: TemplateId = 'article') {
  const bundle = createTemplateBundle(templateId)
  const id = createId()
  const entries = saveLibraryDocument(id, bundle, templateId)
  return {
    id,
    bundle,
    entries,
    templateId,
  }
}

export function loadOrCreateInitialDocument(): LibraryBootstrap {
  const entries = listLibraryEntries()
  const activeId = getActiveLibraryDocumentId()

  if (activeId) {
    const bundle = loadLibraryDocument(activeId)
    const entry = entries.find((item) => item.id === activeId)
    if (bundle && entry) {
      return {
        activeId,
        activeTemplateId: entry.templateId,
        bundle,
        entries,
      }
    }
  }

  if (entries[0]) {
    const bundle = loadLibraryDocument(entries[0].id)
    if (bundle) {
      setActiveLibraryDocumentId(entries[0].id)
      return {
        activeId: entries[0].id,
        activeTemplateId: entries[0].templateId,
        bundle,
        entries,
      }
    }
  }

  const created = createLibraryDocument('article')
  return {
    activeId: created.id,
    activeTemplateId: created.templateId,
    bundle: created.bundle,
    entries: created.entries,
  }
}

export function duplicateLibraryDocument(id: string) {
  const source = loadLibraryDocument(id)
  if (!source) {
    return null
  }
  const nextBundle: DocumentBundle = {
    ...source,
    updatedAt: new Date().toISOString(),
    meta: {
      ...source.meta,
      title: `${source.meta.title}（副本）`,
    },
  }
  const nextId = createId()
  const templateId = listLibraryEntries().find((entry) => entry.id === id)?.templateId ?? 'article'
  const entries = saveLibraryDocument(nextId, nextBundle, templateId)
  return {
    id: nextId,
    bundle: nextBundle,
    entries,
    templateId,
  }
}
