import type { JSONContent } from '@tiptap/react'

export const DOCUMENT_BUNDLE_VERSION = 'paperforge-1'
export const LOCAL_DRAFT_KEY = 'paperforge-local-draft'

export type PageFormat = 'a4' | 'letter'

export type DocumentMeta = {
  title: string
  subtitle: string
  subject: string
  author: string
  pageFormat: PageFormat
}

export type DocumentBundle = {
  version: typeof DOCUMENT_BUNDLE_VERSION
  updatedAt: string
  meta: DocumentMeta
  content: JSONContent
  html: string
}

export const DEFAULT_META: DocumentMeta = {
  title: '未命名數學文件',
  subtitle: '草稿副標題',
  subject: '數學',
  author: '匿名作者',
  pageFormat: 'a4',
}

export const DEFAULT_CONTENT: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1, textAlign: 'left' },
      content: [{ type: 'text', text: '新的數學文章與考卷文件' }],
    },
    {
      type: 'paragraph',
      attrs: { textAlign: 'left' },
      content: [
        { type: 'text', text: '這是一個可排版的文件編輯器。你可以直接輸入公式，例如 ' },
        { type: 'text', text: '$f(x)=x^2+1$', marks: [{ type: 'italic' }] },
        { type: 'text', text: '，稍後它會被轉成真正的數學節點。' },
      ],
    },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: '支援行內與區塊公式' }],
            },
          ],
        },
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: '支援表格、圖片、清單與對齊' }],
            },
          ],
        },
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: '支援本機儲存、自動存檔與匯出' }],
            },
          ],
        },
      ],
    },
    {
      type: 'paragraph',
      attrs: { textAlign: 'left' },
      content: [{ type: 'text', text: '範例區塊公式：' }],
    },
    {
      type: 'blockMath',
      attrs: {
        latex: '\\nabla \\cdot \\vec{E} = \\frac{\\rho}{\\varepsilon_0}',
      },
    },
  ],
}

export function createDefaultBundle(): DocumentBundle {
  return {
    version: DOCUMENT_BUNDLE_VERSION,
    updatedAt: new Date().toISOString(),
    meta: { ...DEFAULT_META },
    content: structuredClone(DEFAULT_CONTENT),
    html: '',
  }
}

export function buildDocumentBundle(input: {
  meta: DocumentMeta
  content: JSONContent
  html: string
  updatedAt?: string
}): DocumentBundle {
  return {
    version: DOCUMENT_BUNDLE_VERSION,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    meta: { ...input.meta },
    content: structuredClone(input.content),
    html: input.html,
  }
}

export function serializeDocumentBundle(bundle: DocumentBundle): string {
  return JSON.stringify(bundle, null, 2)
}

export function parseDocumentBundleText(raw: string): DocumentBundle {
  const parsed = JSON.parse(raw) as Partial<DocumentBundle>

  if (parsed.version !== DOCUMENT_BUNDLE_VERSION) {
    throw new Error('不支援的文件版本。')
  }

  if (!parsed.meta || typeof parsed.meta !== 'object') {
    throw new Error('文件缺少 meta 欄位。')
  }

  if (!parsed.content || typeof parsed.content !== 'object') {
    throw new Error('文件缺少 content 欄位。')
  }

  return {
    version: DOCUMENT_BUNDLE_VERSION,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    meta: {
      title: typeof parsed.meta.title === 'string' ? parsed.meta.title : DEFAULT_META.title,
      subtitle: typeof parsed.meta.subtitle === 'string' ? parsed.meta.subtitle : DEFAULT_META.subtitle,
      subject: typeof parsed.meta.subject === 'string' ? parsed.meta.subject : DEFAULT_META.subject,
      author: typeof parsed.meta.author === 'string' ? parsed.meta.author : DEFAULT_META.author,
      pageFormat: parsed.meta.pageFormat === 'letter' ? 'letter' : 'a4',
    },
    content: parsed.content,
    html: typeof parsed.html === 'string' ? parsed.html : '',
  }
}

export function deriveFileStem(title: string): string {
  const normalized = title.trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/gi, '-')
  return normalized.replace(/^-+|-+$/g, '') || 'paperforge-document'
}
