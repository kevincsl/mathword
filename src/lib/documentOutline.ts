import type { JSONContent } from '@tiptap/react'

export type OutlineItem = {
  id: string
  level: number
  text: string
}

function extractText(node: JSONContent | undefined): string {
  if (!node) {
    return ''
  }
  if (node.type === 'text') {
    return node.text ?? ''
  }
  return (node.content ?? []).map((child) => extractText(child)).join('')
}

export function extractOutline(content: JSONContent): OutlineItem[] {
  const items: OutlineItem[] = []
  let index = 1

  function walk(node: JSONContent | undefined): void {
    if (!node) {
      return
    }

    if (node.type === 'heading') {
      const text = extractText(node).trim()
      if (text) {
        items.push({
          id: `heading-${index}`,
          level: typeof node.attrs?.level === 'number' ? node.attrs.level : 1,
          text,
        })
        index += 1
      }
    }

    for (const child of node.content ?? []) {
      walk(child)
    }
  }

  walk(content)
  return items
}

export function countMathNodes(content: JSONContent): number {
  let count = 0

  function walk(node: JSONContent | undefined): void {
    if (!node) {
      return
    }

    if (node.type === 'inlineMath' || node.type === 'blockMath') {
      count += 1
    }

    for (const child of node.content ?? []) {
      walk(child)
    }
  }

  walk(content)
  return count
}

export function countCharacters(content: JSONContent): number {
  function walk(node: JSONContent | undefined): string {
    if (!node) {
      return ''
    }
    if (node.type === 'text') {
      return node.text ?? ''
    }
    return (node.content ?? []).map((child) => walk(child)).join('')
  }

  return walk(content).replace(/\s+/g, '').length
}
