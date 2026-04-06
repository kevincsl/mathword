import type { JSONContent } from '@tiptap/react'
import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'

import type { DocumentBundle, DocumentMeta } from './documentBundle'

function dataUrlToUint8Array(dataUrl: string) {
  const [, base64 = ''] = dataUrl.split(',', 2)
  const binary = window.atob(base64)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}

function imageRunFromDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/)
  if (!match) {
    return null
  }

  const mime = match[1].toLowerCase()
  const type =
    mime === 'image/png'
      ? 'png'
      : mime === 'image/jpeg' || mime === 'image/jpg'
        ? 'jpg'
        : mime === 'image/gif'
          ? 'gif'
          : mime === 'image/bmp'
            ? 'bmp'
            : null

  if (!type) {
    return null
  }

  return new ImageRun({
    type,
    data: dataUrlToUint8Array(dataUrl),
    transformation: {
      width: 420,
      height: 240,
    },
  })
}

function alignmentFromNode(node: JSONContent | undefined) {
  const textAlign = node?.attrs?.textAlign
  if (textAlign === 'center') {
    return AlignmentType.CENTER
  }
  if (textAlign === 'right') {
    return AlignmentType.RIGHT
  }
  if (textAlign === 'justify') {
    return AlignmentType.JUSTIFIED
  }
  return AlignmentType.LEFT
}

function headingLevelFrom(level: number | undefined) {
  if (level === 1) {
    return HeadingLevel.HEADING_1
  }
  if (level === 2) {
    return HeadingLevel.HEADING_2
  }
  return HeadingLevel.HEADING_3
}

function textRunsFromChildren(children: JSONContent[] | undefined): (TextRun | ExternalHyperlink | ImageRun)[] {
  const runs: (TextRun | ExternalHyperlink | ImageRun)[] = []

  for (const child of children ?? []) {
    if (child.type === 'text') {
      const marks = child.marks ?? []
      const textStyle = marks.find((mark) => mark.type === 'textStyle')?.attrs ?? {}
      const linkMark = marks.find((mark) => mark.type === 'link')
      const run = new TextRun({
        text: child.text ?? '',
        bold: marks.some((mark) => mark.type === 'bold'),
        italics: marks.some((mark) => mark.type === 'italic'),
        strike: marks.some((mark) => mark.type === 'strike'),
        underline: marks.some((mark) => mark.type === 'underline') ? {} : undefined,
        color: typeof textStyle.color === 'string' ? textStyle.color.replace('#', '') : undefined,
        size:
          typeof textStyle.fontSize === 'string' && textStyle.fontSize.endsWith('px')
            ? Math.round(Number.parseInt(textStyle.fontSize, 10) * 1.5)
            : undefined,
        font: typeof textStyle.fontFamily === 'string' ? textStyle.fontFamily.replaceAll('"', '') : undefined,
      })

      if (linkMark?.attrs?.href) {
        runs.push(
          new ExternalHyperlink({
            link: String(linkMark.attrs.href),
            children: [run],
          }),
        )
      } else {
        runs.push(run)
      }
    } else if (child.type === 'inlineMath') {
      runs.push(
        new TextRun({
          text: `$${String(child.attrs?.latex ?? '')}$`,
          italics: true,
          font: 'JetBrains Mono',
          color: '0B4F57',
        }),
      )
    } else if (child.type === 'image' && typeof child.attrs?.src === 'string' && child.attrs.src.startsWith('data:image/')) {
      const imageRun = imageRunFromDataUrl(child.attrs.src)
      if (imageRun) {
        runs.push(imageRun)
      } else {
        runs.push(
          new TextRun({
            text: '[未支援的圖片格式]',
            italics: true,
            color: '9A3412',
          }),
        )
      }
    }
  }

  if (runs.length === 0) {
    runs.push(new TextRun(''))
  }

  return runs
}

function paragraphFromNode(node: JSONContent): Paragraph {
  if (node.type === 'heading') {
    return new Paragraph({
      heading: headingLevelFrom(node.attrs?.level as number | undefined),
      alignment: alignmentFromNode(node),
      children: textRunsFromChildren(node.content),
    })
  }

  if (node.type === 'blockquote') {
    return new Paragraph({
      children: textRunsFromChildren(node.content),
      alignment: alignmentFromNode(node),
      indent: { left: 480 },
      border: {
        left: {
          color: '0F766E',
          size: 8,
          style: 'single',
        },
      },
    })
  }

  if (node.type === 'codeBlock') {
    const codeText = (node.content ?? [])
      .flatMap((child) => child.content ?? [])
      .map((child) => child.text ?? '')
      .join('')

    return new Paragraph({
      children: [
        new TextRun({
          text: codeText,
          font: 'JetBrains Mono',
        }),
      ],
      shading: {
        fill: 'F4F1EA',
      },
    })
  }

  if (node.type === 'blockMath') {
    return new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `$$${String(node.attrs?.latex ?? '')}$$`,
          italics: true,
          font: 'JetBrains Mono',
          color: '0B4F57',
        }),
      ],
      shading: {
        fill: 'EEF6F4',
      },
    })
  }

  return new Paragraph({
    alignment: alignmentFromNode(node),
    children: textRunsFromChildren(node.content),
  })
}

function paragraphsFromList(
  nodes: JSONContent[] | undefined,
  ordered: boolean,
  level = 0,
  state = { counters: [] as number[] },
): Paragraph[] {
  const paragraphs: Paragraph[] = []

  for (const item of nodes ?? []) {
    if (item.type !== 'listItem') {
      continue
    }

    if (ordered) {
      state.counters[level] = (state.counters[level] ?? 0) + 1
    }

    const prefix = ordered ? `${state.counters[level]}. ` : '• '

    for (const child of item.content ?? []) {
      if (child.type === 'paragraph') {
        const runs = textRunsFromChildren(child.content)
        paragraphs.push(
          new Paragraph({
            children: [new TextRun(prefix), ...runs],
            indent: { left: 360 * (level + 1) },
          }),
        )
      } else if (child.type === 'bulletList') {
        paragraphs.push(...paragraphsFromList(child.content, false, level + 1, state))
      } else if (child.type === 'orderedList') {
        paragraphs.push(...paragraphsFromList(child.content, true, level + 1, state))
      }
    }
  }

  return paragraphs
}

function tableFromNode(node: JSONContent): Table {
  const rows = (node.content ?? [])
    .filter((child) => child.type === 'tableRow')
    .map(
      (row) =>
        new TableRow({
          children: (row.content ?? [])
            .filter((cell) => cell.type === 'tableCell' || cell.type === 'tableHeader')
            .map(
              (cell) =>
                new TableCell({
                  width: {
                    size: 33.33,
                    type: WidthType.PERCENTAGE,
                  },
                  children: (cell.content ?? []).map((contentNode) => paragraphFromNode(contentNode)),
                }),
            ),
        }),
    )

  return new Table({
    rows,
    width: {
      size: 100,
      type: WidthType.PERCENTAGE,
    },
  })
}

function fileChildrenFromContent(content: JSONContent): (Paragraph | Table)[] {
  const children: (Paragraph | Table)[] = []

  for (const node of content.content ?? []) {
    if (node.type === 'heading' || node.type === 'paragraph' || node.type === 'blockquote' || node.type === 'codeBlock' || node.type === 'blockMath') {
      children.push(paragraphFromNode(node))
      continue
    }

    if (node.type === 'bulletList') {
      children.push(...paragraphsFromList(node.content, false))
      continue
    }

    if (node.type === 'orderedList') {
      children.push(...paragraphsFromList(node.content, true))
      continue
    }

    if (node.type === 'table') {
      children.push(tableFromNode(node))
      continue
    }

    if (node.type === 'pageBreak') {
      children.push(
        new Paragraph({
          children: [new PageBreak()],
        }),
      )
    }
  }

  return children
}

function buildHeader(meta: DocumentMeta) {
  return [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      children: [new TextRun(meta.title)],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun(meta.subtitle)],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun(`${meta.subject} · ${meta.author}`)],
    }),
  ]
}

export async function exportDocumentBundleToDocx(bundle: DocumentBundle) {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [...buildHeader(bundle.meta), ...fileChildrenFromContent(bundle.content)],
      },
    ],
  })

  return Packer.toBlob(doc)
}
