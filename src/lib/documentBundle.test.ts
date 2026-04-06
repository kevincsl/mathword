import { describe, expect, it } from 'vitest'

import {
  DOCUMENT_BUNDLE_VERSION,
  buildDocumentBundle,
  createDefaultBundle,
  deriveFileStem,
  parseDocumentBundleText,
  serializeDocumentBundle,
} from './documentBundle'
import { countCharacters, countMathNodes, extractOutline } from './documentOutline'

describe('document bundle helpers', () => {
  it('creates a valid default bundle', () => {
    const bundle = createDefaultBundle()
    expect(bundle.version).toBe(DOCUMENT_BUNDLE_VERSION)
    expect(bundle.meta.title).toBeTruthy()
    expect(bundle.content.type).toBe('doc')
  })

  it('serializes and parses bundles', () => {
    const bundle = buildDocumentBundle({
      meta: {
        title: '測試文件',
        subtitle: '副標題',
        subject: '代數',
        author: '小 V',
        pageFormat: 'a4',
      },
      content: { type: 'doc', content: [] },
      html: '<p>demo</p>',
    })

    const parsed = parseDocumentBundleText(serializeDocumentBundle(bundle))
    expect(parsed.meta.title).toBe('測試文件')
    expect(parsed.html).toContain('demo')
  })

  it('builds safe file stems', () => {
    expect(deriveFileStem('數學 試卷 2026')).toBe('數學-試卷-2026')
    expect(deriveFileStem('   ')).toBe('paperforge-document')
  })

  it('extracts outline and stats from a document', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: '第一章' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: '這是一段文字' }],
        },
        {
          type: 'inlineMath',
          attrs: { latex: 'x^2+1' },
        },
      ],
    }

    expect(extractOutline(content)).toEqual([
      {
        id: 'heading-1',
        level: 1,
        text: '第一章',
      },
    ])
    expect(countMathNodes(content)).toBe(1)
    expect(countCharacters(content)).toBe(9)
  })
})
