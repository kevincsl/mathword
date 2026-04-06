import type { DocumentBundle } from './documentBundle'
import { buildDocumentBundle, createDefaultBundle, type DocumentMeta } from './documentBundle'

export type TemplateId = 'article' | 'exam' | 'worksheet'

export type DocumentTemplate = {
  id: TemplateId
  label: string
  description: string
  create: () => DocumentBundle
}

function buildTemplate(meta: Partial<DocumentMeta>, content: DocumentBundle['content']) {
  const base = createDefaultBundle()
  return buildDocumentBundle({
    meta: {
      ...base.meta,
      ...meta,
    },
    content,
    html: '',
  })
}

const articleTemplate: DocumentTemplate = {
  id: 'article',
  label: '數學文章',
  description: '適合寫講義、研究筆記與教材文章。',
  create: () =>
    buildTemplate(
      {
        title: '數學文章標題',
        subtitle: '副標題或摘要',
        subject: '數學文章',
        author: '你的名字',
      },
      {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 1, textAlign: 'left' },
            content: [{ type: 'text', text: '數學文章標題' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '摘要：在這裡先用一小段文字說明本文目標與重點。' }],
          },
          {
            type: 'heading',
            attrs: { level: 2, textAlign: 'left' },
            content: [{ type: 'text', text: '一、問題背景' }],
          },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: '你可以在文中直接插入公式，例如 ' },
              { type: 'inlineMath', attrs: { latex: 'f(x)=x^2+1' } },
              { type: 'text', text: '，用來說明函數、定理或推導。' },
            ],
          },
          {
            type: 'heading',
            attrs: { level: 2, textAlign: 'left' },
            content: [{ type: 'text', text: '二、主要推導' }],
          },
          {
            type: 'blockMath',
            attrs: { latex: '\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}' },
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '在這裡補上完整推導與說明。' }],
          },
        ],
      },
    ),
}

const examTemplate: DocumentTemplate = {
  id: 'exam',
  label: '數學試卷',
  description: '適合建立正式考卷版面與題目結構。',
  create: () =>
    buildTemplate(
      {
        title: '學期數學測驗',
        subtitle: '年級：______　班級：______　姓名：______　座號：______',
        subject: '試卷',
        author: '命題教師',
      },
      {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2, textAlign: 'left' },
            content: [{ type: 'text', text: '一、選擇題（每題 5 分）' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '1. 已知二次函數 ' }, { type: 'inlineMath', attrs: { latex: 'y=x^2-4x+3' } }, { type: 'text', text: ' 的頂點為何？' }],
          },
          {
            type: 'orderedList',
            content: ['(1, -1)', '(2, -1)', '(3, 1)', '(4, 3)'].map((choice) => ({
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: choice }],
                },
              ],
            })),
          },
          {
            type: 'heading',
            attrs: { level: 2, textAlign: 'left' },
            content: [{ type: 'text', text: '二、填充題（每格 4 分）' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '1. 若 ' }, { type: 'inlineMath', attrs: { latex: '\\sin\\theta=\\frac{3}{5}' } }, { type: 'text', text: '，且 θ 在第一象限，則 ' }, { type: 'inlineMath', attrs: { latex: '\\cos\\theta' } }, { type: 'text', text: ' = ______。' }],
          },
          {
            type: 'pageBreak',
          },
          {
            type: 'heading',
            attrs: { level: 2, textAlign: 'left' },
            content: [{ type: 'text', text: '三、計算與證明題' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '1. 證明：' }],
          },
          {
            type: 'blockMath',
            attrs: { latex: '\\sum_{k=1}^{n}(2k-1)=n^2' },
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '作答區：' }],
          },
        ],
      },
    ),
}

const worksheetTemplate: DocumentTemplate = {
  id: 'worksheet',
  label: '講義／作業單',
  description: '適合教學用練習單、課堂講義與整理版。',
  create: () =>
    buildTemplate(
      {
        title: '數學講義與作業單',
        subtitle: '主題：__________________',
        subject: '講義',
        author: '授課教師',
      },
      {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2, textAlign: 'left' },
            content: [{ type: 'text', text: '概念整理' }],
          },
          {
            type: 'bulletList',
            content: [
              '本節核心定義',
              '常見錯誤觀念',
              '計算步驟提醒',
            ].map((item) => ({
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: item }],
                },
              ],
            })),
          },
          {
            type: 'heading',
            attrs: { level: 2, textAlign: 'left' },
            content: [{ type: 'text', text: '例題' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '例 1：求下列極限。' }],
          },
          {
            type: 'blockMath',
            attrs: { latex: '\\lim_{x \\to 0} \\frac{\\sin x}{x}' },
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '提示與解題步驟：' }],
          },
          {
            type: 'heading',
            attrs: { level: 2, textAlign: 'left' },
            content: [{ type: 'text', text: '練習題' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '請完成下列題目並寫出過程。' }],
          },
        ],
      },
    ),
}

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [articleTemplate, examTemplate, worksheetTemplate]

export function getDocumentTemplate(id: TemplateId | string | undefined) {
  return DOCUMENT_TEMPLATES.find((template) => template.id === id) ?? articleTemplate
}

export function createTemplateBundle(id: TemplateId | string | undefined) {
  return getDocumentTemplate(id).create()
}
