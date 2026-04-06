import { describe, expect, it } from 'vitest'

import { DOCUMENT_TEMPLATES, createTemplateBundle, getDocumentTemplate } from './documentTemplates'

describe('document templates', () => {
  it('exposes stable template ids', () => {
    expect(DOCUMENT_TEMPLATES.map((template) => template.id)).toEqual([
      'article',
      'exam',
      'worksheet',
    ])
  })

  it('creates an exam bundle', () => {
    const bundle = createTemplateBundle('exam')
    expect(bundle.meta.subject).toBe('試卷')
    expect(bundle.content.type).toBe('doc')
  })

  it('falls back to the default template for unknown ids', () => {
    expect(getDocumentTemplate('unknown').id).toBe('article')
  })
})
