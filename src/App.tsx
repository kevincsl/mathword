import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  startTransition,
  type ChangeEvent,
} from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import Image from '@tiptap/extension-image'
import TextAlign from '@tiptap/extension-text-align'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import { TextStyle } from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import FontFamily from '@tiptap/extension-font-family'
import { Mathematics } from '@tiptap/extension-mathematics'
import {
  AlertCircle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Copy,
  Bold,
  ChevronRight,
  Code2,
  Download,
  FileInput,
  FileJson,
  FilePlus2,
  FolderOpen,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  PanelBottomOpen,
  Pilcrow,
  Printer,
  Save,
  Sigma,
  Split,
  Table2,
  Trash2,
  Type,
  Underline as UnderlineIcon,
  Upload,
  WandSparkles,
} from 'lucide-react'
import 'katex/dist/katex.min.css'

import { FontSize } from './editor/extensions/FontSize'
import { PageBreak } from './editor/extensions/PageBreak'
import {
  LOCAL_DRAFT_KEY,
  buildDocumentBundle,
  deriveFileStem,
  parseDocumentBundleText,
  serializeDocumentBundle,
  type DocumentBundle,
  type DocumentMeta,
} from './lib/documentBundle'
import {
  createLibraryDocument,
  duplicateLibraryDocument,
  listLibraryEntries,
  loadLibraryDocument,
  loadOrCreateInitialDocument,
  removeLibraryDocument,
  saveLibraryDocument,
  type LibraryEntry,
} from './lib/documentLibrary'
import { exportDocumentBundleToDocx } from './lib/docxExport'
import { DOCUMENT_TEMPLATES, createTemplateBundle, type TemplateId } from './lib/documentTemplates'
import { countCharacters, countMathNodes, extractOutline } from './lib/documentOutline'

type SaveState = 'idle' | 'saving' | 'saved'

type FormulaDialogState = {
  open: boolean
  mode: 'inline' | 'block'
  latex: string
  pos?: number
}

type SnippetAction = {
  label: string
  description: string
  apply: () => void
}

const FONT_FAMILIES = [
  { label: '數學內文', value: '"Noto Serif TC", serif' },
  { label: '現代無襯線', value: '"IBM Plex Sans", sans-serif' },
  { label: '講義標題', value: '"Fraunces", serif' },
  { label: '等寬推導', value: '"JetBrains Mono", monospace' },
]

const FONT_SIZES = ['14px', '16px', '18px', '20px', '24px', '28px', '32px']

const COLOR_SWATCHS = ['#12263a', '#7b2cbf', '#c1121f', '#005f73', '#9c6644', '#2b2d42']

const DEFAULT_FORMULA_DIALOG: FormulaDialogState = {
  open: false,
  mode: 'inline',
  latex: '',
}

function ToolbarButton({
  active = false,
  children,
  onClick,
  title,
}: {
  active?: boolean
  children: ReactNode
  onClick: () => void
  title: string
}) {
  return (
    <button
      className={`toolbar-button${active ? ' is-active' : ''}`}
      onClick={onClick}
      title={title}
      type="button"
    >
      {children}
    </button>
  )
}

function formatTimeLabel(iso: string) {
  try {
    return new Intl.DateTimeFormat('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function saveFile(filename: string, content: BlobPart, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function renderStandaloneHtml(bundle: DocumentBundle) {
  return `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${bundle.meta.title}</title>
  <style>
    @page { size: ${bundle.meta.pageFormat === 'letter' ? 'Letter' : 'A4'}; margin: 18mm 16mm; }
    body { margin: 0; font-family: "Noto Serif TC", "PMingLiU", serif; color: #132238; background: #f6f1e7; }
    main { max-width: 840px; margin: 32px auto; background: #fffdfa; padding: 36px 44px; box-shadow: 0 18px 48px rgba(16, 24, 40, 0.12); border: 1px solid rgba(19, 34, 56, 0.08); }
    .document-head { margin-bottom: 24px; border-bottom: 1px solid rgba(19, 34, 56, 0.12); padding-bottom: 18px; }
    .document-head h1 { margin: 0 0 8px; font-size: 2.1rem; }
    .document-head p { margin: 0 0 4px; color: #45556c; }
    table { border-collapse: collapse; width: 100%; margin: 18px 0; }
    td, th { border: 1px solid rgba(19, 34, 56, 0.16); padding: 8px 10px; vertical-align: top; }
    img { max-width: 100%; height: auto; border-radius: 12px; }
    [data-type="page-break"] { display: block; page-break-after: always; height: 0; margin: 36px 0; border-top: 2px dashed rgba(19, 34, 56, 0.2); }
  </style>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.45/dist/katex.min.css">
</head>
<body>
  <main>
    <header class="document-head">
      <h1>${bundle.meta.title}</h1>
      <p>${bundle.meta.subtitle}</p>
      <p>${bundle.meta.subject} · ${bundle.meta.author}</p>
    </header>
    ${bundle.html}
  </main>
</body>
</html>`
}

function App() {
  const [bootstrapState] = useState(() => loadOrCreateInitialDocument())
  const [documentBundle, setDocumentBundle] = useState<DocumentBundle>(() => bootstrapState.bundle)
  const [meta, setMeta] = useState<DocumentMeta>(() => bootstrapState.bundle.meta)
  const [activeDocumentId, setActiveDocumentId] = useState(() => bootstrapState.activeId)
  const [activeTemplateId, setActiveTemplateId] = useState<TemplateId>(() => bootstrapState.activeTemplateId)
  const [libraryEntries, setLibraryEntries] = useState<LibraryEntry[]>(() => bootstrapState.entries)
  const [selectedTemplateId, setSelectedTemplateId] = useState<TemplateId>(() => bootstrapState.activeTemplateId)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [lastSavedAt, setLastSavedAt] = useState(documentBundle.updatedAt)
  const [formulaDialog, setFormulaDialog] = useState<FormulaDialogState>(DEFAULT_FORMULA_DIALOG)
  const [statusMessage, setStatusMessage] = useState('輸入內容後會自動存成本機草稿。')
  const draftBundle = useDeferredValue(documentBundle)
  const documentInputRef = useRef<HTMLInputElement | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)

  const editor = useEditor({
    immediatelyRender: false,
    autofocus: 'end',
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextStyle,
      FontSize,
      Color,
      FontFamily,
      Link.configure({
        openOnClick: false,
        autolink: true,
        defaultProtocol: 'https',
      }),
      Placeholder.configure({
        placeholder: '開始撰寫你的數學文章、講義或試卷。可直接用工具列插入公式，或輸入 $$x^2+1$$ / $$$\\int_0^1 x^2\\,dx$$$。',
      }),
      Image.configure({
        inline: false,
        allowBase64: true,
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Table.configure({
        resizable: true,
        lastColumnResizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      Mathematics.configure({
        katexOptions: {
          throwOnError: false,
          strict: 'ignore',
          output: 'htmlAndMathml',
        },
        inlineOptions: {
          onClick: (node, pos) =>
            setFormulaDialog({
              open: true,
              mode: 'inline',
              latex: String(node.attrs.latex ?? ''),
              pos,
            }),
        },
        blockOptions: {
          onClick: (node, pos) =>
            setFormulaDialog({
              open: true,
              mode: 'block',
              latex: String(node.attrs.latex ?? ''),
              pos,
            }),
        },
      }),
      PageBreak,
    ],
    content: documentBundle.content,
    editorProps: {
      attributes: {
        class: 'paper-editor__content',
      },
    },
  })

  const syncBundleFromEditor = useCallback(() => {
    if (!editor) {
      return
    }

    const nextBundle = buildDocumentBundle({
      meta,
      content: editor.getJSON(),
      html: editor.getHTML(),
    })

    startTransition(() => {
      setDocumentBundle(nextBundle)
    })
  }, [editor, meta])

  const persistDraft = (bundle: DocumentBundle) => {
    window.localStorage.setItem(LOCAL_DRAFT_KEY, serializeDocumentBundle(bundle))
    setSaveState('saved')
    setLastSavedAt(bundle.updatedAt)
    setStatusMessage(`本機草稿已更新：${formatTimeLabel(bundle.updatedAt)}`)
  }

  useEffect(() => {
    if (!editor) {
      return
    }

    const handleUpdate = () => {
      setSaveState('saving')
      syncBundleFromEditor()
    }

    editor.on('update', handleUpdate)

    syncBundleFromEditor()

    return () => {
      editor.off('update', handleUpdate)
    }
  }, [editor, syncBundleFromEditor])

  useEffect(() => {
    if (!editor) {
      return
    }

    syncBundleFromEditor()
  }, [editor, meta, syncBundleFromEditor])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      persistDraft(documentBundle)
      setLibraryEntries(saveLibraryDocument(activeDocumentId, documentBundle, activeTemplateId))
    }, 450)

    return () => window.clearTimeout(handle)
  }, [activeDocumentId, activeTemplateId, documentBundle])

  const outline = extractOutline(draftBundle.content)
  const characterCount = countCharacters(draftBundle.content)
  const mathCount = countMathNodes(draftBundle.content)
  const approximatePages = Math.max(1, Math.ceil((characterCount + mathCount * 40) / 1800))
  const activeFontSize = editor?.getAttributes('textStyle').fontSize || '16px'
  const activeFontFamily = editor?.getAttributes('textStyle').fontFamily || FONT_FAMILIES[0].value
  const activeColor = editor?.getAttributes('textStyle').color || COLOR_SWATCHS[0]

  const activateBundle = useCallback(
    (bundle: DocumentBundle, documentId: string, templateId: TemplateId, message: string) => {
      if (!editor) {
        return
      }

      setActiveDocumentId(documentId)
      setActiveTemplateId(templateId)
      setMeta(bundle.meta)
      editor.commands.setContent(bundle.content)
      setDocumentBundle(bundle)
      setLastSavedAt(bundle.updatedAt)
      setStatusMessage(message)
    },
    [editor],
  )

  const updateMeta = (key: keyof DocumentMeta, value: string) => {
    setMeta((current) => ({
      ...current,
      [key]: key === 'pageFormat' ? (value as DocumentMeta['pageFormat']) : value,
    }))
  }

  const createDocumentFromTemplate = (templateId: TemplateId) => {
    if (!editor) {
      return
    }

    const created = createLibraryDocument(templateId)
    setLibraryEntries(created.entries)
    setSelectedTemplateId(templateId)
    activateBundle(created.bundle, created.id, created.templateId, `已建立新文件：${created.bundle.meta.title}`)
  }

  const openLibraryDocument = (entry: LibraryEntry) => {
    const bundle = loadLibraryDocument(entry.id)
    if (!bundle) {
      setStatusMessage(`無法載入文件：${entry.title}`)
      setLibraryEntries(listLibraryEntries())
      return
    }

    activateBundle(bundle, entry.id, entry.templateId, `已切換到文件：${entry.title}`)
  }

  const duplicateCurrentDocument = () => {
    const duplicated = duplicateLibraryDocument(activeDocumentId)
    if (!duplicated) {
      setStatusMessage('目前文件無法複製。')
      return
    }

    setLibraryEntries(duplicated.entries)
    activateBundle(duplicated.bundle, duplicated.id, duplicated.templateId, `已建立副本：${duplicated.bundle.meta.title}`)
  }

  const deleteCurrentDocument = () => {
    const removed = removeLibraryDocument(activeDocumentId)
    if (removed.length > 0) {
      setLibraryEntries(removed)
      openLibraryDocument(removed[0])
      return
    }

    const created = createLibraryDocument('article')
    setLibraryEntries(created.entries)
    activateBundle(created.bundle, created.id, created.templateId, '最後一份文件已刪除，已建立新的空白文章。')
  }

  const exportBundle = () => {
    const filename = `${deriveFileStem(meta.title)}.mathdoc.json`
    saveFile(filename, serializeDocumentBundle(documentBundle), 'application/json;charset=utf-8')
    setStatusMessage('已下載 .mathdoc 檔案。')
  }

  const exportHtml = () => {
    const filename = `${deriveFileStem(meta.title)}.html`
    saveFile(filename, renderStandaloneHtml(documentBundle), 'text/html;charset=utf-8')
    setStatusMessage('已下載 HTML 文件。')
  }

  const exportDocx = async () => {
    const blob = await exportDocumentBundleToDocx(documentBundle)
    const filename = `${deriveFileStem(meta.title)}.docx`
    saveFile(filename, blob, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    setStatusMessage('已下載 DOCX 文件。公式目前會以可編輯 LaTeX 文字輸出。')
  }

  const clearDraft = () => {
    window.localStorage.removeItem(LOCAL_DRAFT_KEY)
    setStatusMessage('已清除本機草稿。')
  }

  const restoreDraft = () => {
    const draft = window.localStorage.getItem(LOCAL_DRAFT_KEY)
    if (!draft || !editor) {
      setStatusMessage('目前沒有可還原的本機草稿。')
      return
    }

    try {
      const nextBundle = parseDocumentBundleText(draft)
      setMeta(nextBundle.meta)
      editor.commands.setContent(nextBundle.content)
      setDocumentBundle(nextBundle)
      setStatusMessage('已還原本機草稿。')
    } catch {
      setStatusMessage('本機草稿格式損壞，無法還原。')
    }
  }

  const resetDocument = () => {
    if (!editor) {
      return
    }

    const fresh = createTemplateBundle(activeTemplateId)
    setMeta(fresh.meta)
    editor.commands.setContent(fresh.content)
    setDocumentBundle(fresh)
    setStatusMessage('已依目前模板重置文件內容。')
  }

  const printDocument = () => {
    const previewWindow = window.open('', '_blank', 'noopener,noreferrer,width=1280,height=900')
    if (!previewWindow) {
      setStatusMessage('瀏覽器阻擋了列印視窗。')
      return
    }

    previewWindow.document.write(renderStandaloneHtml(documentBundle))
    previewWindow.document.close()
    previewWindow.focus()
    previewWindow.print()
    setStatusMessage('已開啟列印 / PDF 視窗。')
  }

  const openLinkPrompt = () => {
    if (!editor) {
      return
    }

    const previousUrl = editor.getAttributes('link').href ?? ''
    const nextUrl = window.prompt('輸入或編輯連結網址', previousUrl)
    if (nextUrl === null) {
      return
    }

    if (!nextUrl.trim()) {
      editor.chain().focus().unsetLink().run()
      return
    }

    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: nextUrl, target: '_blank', rel: 'noopener noreferrer nofollow' })
      .run()
  }

  const onPickImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !editor) {
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      editor.chain().focus().setImage({ src: String(reader.result), alt: file.name }).run()
      setStatusMessage(`已插入圖片：${file.name}`)
    }
    reader.readAsDataURL(file)
  }

  const onOpenDocument = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file || !editor) {
      return
    }

    const raw = await file.text()
    try {
      if (file.name.endsWith('.json') || file.name.endsWith('.mathdoc')) {
        const bundle = parseDocumentBundleText(raw)
        setMeta(bundle.meta)
        editor.commands.setContent(bundle.content)
        setDocumentBundle(bundle)
      } else {
        editor.commands.setContent(raw)
        syncBundleFromEditor()
      }
      setStatusMessage(`已載入文件：${file.name}`)
    } catch {
      setStatusMessage(`無法載入文件：${file.name}`)
    }
  }

  const openFormulaDialog = (mode: 'inline' | 'block') => {
    setFormulaDialog({
      open: true,
      mode,
      latex: mode === 'inline' ? 'x^2 + y^2 = z^2' : '\\int_0^1 x^2\\,dx = \\frac{1}{3}',
    })
  }

  const closeFormulaDialog = () => setFormulaDialog(DEFAULT_FORMULA_DIALOG)

  const applyFormulaDialog = () => {
    if (!editor) {
      return
    }

    const latex = formulaDialog.latex.trim()
    if (!latex) {
      closeFormulaDialog()
      return
    }

    if (formulaDialog.mode === 'inline') {
      if (typeof formulaDialog.pos === 'number') {
        editor.chain().focus().updateInlineMath({ latex, pos: formulaDialog.pos }).run()
      } else {
        editor.chain().focus().insertInlineMath({ latex }).run()
      }
    } else if (typeof formulaDialog.pos === 'number') {
      editor.chain().focus().updateBlockMath({ latex, pos: formulaDialog.pos }).run()
    } else {
      editor.chain().focus().insertBlockMath({ latex }).run()
    }

    syncBundleFromEditor()
    setStatusMessage('公式已更新。')
    closeFormulaDialog()
  }

  const snippetActions: SnippetAction[] = [
    {
      label: '選擇題區塊',
      description: '插入題幹與四個選項',
      apply: () => {
        editor
          ?.chain()
          .focus()
          .insertContent([
            { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '選擇題' }] },
            { type: 'paragraph', content: [{ type: 'text', text: '1. 題目敘述寫在這裡。' }] },
            {
              type: 'orderedList',
              content: Array.from({ length: 4 }, (_, index) => ({
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: `選項 ${String.fromCharCode(65 + index)}` }],
                  },
                ],
              })),
            },
          ])
          .run()
      },
    },
    {
      label: '證明題模板',
      description: '插入題目與作答區',
      apply: () => {
        editor
          ?.chain()
          .focus()
          .insertContent([
            { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '證明題' }] },
            { type: 'paragraph', content: [{ type: 'text', text: '證明下列命題：' }] },
            { type: 'blockMath', attrs: { latex: '\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}' } },
            { type: 'paragraph', content: [{ type: 'text', text: '解：' }] },
            { type: 'paragraph', content: [{ type: 'text', text: '請在此輸入推導過程。' }] },
          ])
          .run()
      },
    },
    {
      label: '評分表',
      description: '插入簡單的配分表格',
      apply: () => {
        editor
          ?.chain()
          .focus()
          .insertTable({ rows: 4, cols: 3, withHeaderRow: true })
          .run()
      },
    },
    {
      label: '分頁線',
      description: '插入列印分頁點',
      apply: () => editor?.chain().focus().insertPageBreak().run(),
    },
  ]

  if (!editor) {
    return <div className="app-shell">正在啟動編輯器...</div>
  }

  return (
    <div className="app-shell">
      <input
        accept=".json,.mathdoc,.html,.htm"
        className="hidden-input"
        onChange={onOpenDocument}
        ref={documentInputRef}
        type="file"
      />
      <input
        accept="image/*"
        className="hidden-input"
        onChange={onPickImage}
        ref={imageInputRef}
        type="file"
      />

      <header className="hero-bar">
        <div>
          <p className="hero-bar__eyebrow">PaperForge</p>
          <h1>數學文章與考卷編輯器</h1>
          <p className="hero-bar__copy">
            用一個真正適合數學寫作的網頁編輯器，取代難用的 Word 工作流。支援富文字、表格、圖片、頁面分隔、行內與區塊 TeX、讀取、儲存與自動存檔。
          </p>
        </div>
        <div className="hero-bar__metrics">
          <span>字數 {characterCount}</span>
          <span>公式 {mathCount}</span>
          <span>估算頁數 {approximatePages}</span>
        </div>
      </header>

      <section className="workspace">
        <aside className="panel panel--left">
          <div className="panel-card">
            <div className="panel-card__head">
              <FolderOpen size={18} />
              <h2>文件庫</h2>
            </div>
            <label>
              新文件模板
              <select
                onChange={(event) => setSelectedTemplateId(event.target.value as TemplateId)}
                value={selectedTemplateId}
              >
                {DOCUMENT_TEMPLATES.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="action-grid">
              <button onClick={() => createDocumentFromTemplate(selectedTemplateId)} type="button">
                <FilePlus2 size={16} />
                用模板建立
              </button>
              <button onClick={duplicateCurrentDocument} type="button">
                <Copy size={16} />
                複製目前文件
              </button>
            </div>
            <div className="library-list">
              {libraryEntries.map((entry) => (
                <button
                  className={`library-item${entry.id === activeDocumentId ? ' is-active' : ''}`}
                  key={entry.id}
                  onClick={() => openLibraryDocument(entry)}
                  type="button"
                >
                  <strong>{entry.title}</strong>
                  <span>{DOCUMENT_TEMPLATES.find((template) => template.id === entry.templateId)?.label ?? entry.templateId}</span>
                  <small>{formatTimeLabel(entry.updatedAt)}</small>
                </button>
              ))}
            </div>
            <div className="action-grid">
              <button onClick={deleteCurrentDocument} type="button">
                <Trash2 size={16} />
                刪除目前文件
              </button>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-card__head">
              <Type size={18} />
              <h2>文件資訊</h2>
            </div>
            <label>
              標題
              <input onChange={(event) => updateMeta('title', event.target.value)} value={meta.title} />
            </label>
            <label>
              副標題
              <input onChange={(event) => updateMeta('subtitle', event.target.value)} value={meta.subtitle} />
            </label>
            <label>
              科目
              <input onChange={(event) => updateMeta('subject', event.target.value)} value={meta.subject} />
            </label>
            <label>
              作者
              <input onChange={(event) => updateMeta('author', event.target.value)} value={meta.author} />
            </label>
            <label>
              紙張
              <select onChange={(event) => updateMeta('pageFormat', event.target.value)} value={meta.pageFormat}>
                <option value="a4">A4</option>
                <option value="letter">Letter</option>
              </select>
            </label>
          </div>

          <div className="panel-card">
            <div className="panel-card__head">
              <FileJson size={18} />
              <h2>檔案操作</h2>
            </div>
            <div className="action-grid">
              <button onClick={exportBundle} type="button"><FileJson size={16} />下載 .mathdoc</button>
              <button onClick={exportDocx} type="button"><Download size={16} />下載 DOCX</button>
              <button onClick={exportHtml} type="button"><Download size={16} />下載 HTML</button>
              <button onClick={() => documentInputRef.current?.click()} type="button"><FolderOpen size={16} />開啟文件</button>
              <button onClick={restoreDraft} type="button"><Upload size={16} />還原草稿</button>
              <button onClick={clearDraft} type="button"><Trash2 size={16} />清除草稿</button>
              <button onClick={resetDocument} type="button"><FilePlus2 size={16} />新文件</button>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-card__head">
              <WandSparkles size={18} />
              <h2>考卷片段</h2>
            </div>
            <div className="snippet-list">
              {snippetActions.map((snippet) => (
                <button className="snippet-card" key={snippet.label} onClick={snippet.apply} type="button">
                  <strong>{snippet.label}</strong>
                  <span>{snippet.description}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <main className="editor-stage">
          <div className="toolbar">
            <div className="toolbar-row">
              <div className="toolbar-group">
              <select
                onChange={(event) => {
                  const value = event.target.value
                  if (value === 'paragraph') {
                    editor.chain().focus().setParagraph().run()
                  } else {
                    editor.chain().focus().toggleHeading({ level: Number(value) as 1 | 2 | 3 }).run()
                  }
                }}
                value={
                  editor.isActive('heading', { level: 1 })
                    ? '1'
                    : editor.isActive('heading', { level: 2 })
                      ? '2'
                      : editor.isActive('heading', { level: 3 })
                        ? '3'
                        : 'paragraph'
                }
              >
                <option value="paragraph">內文</option>
                <option value="1">標題 1</option>
                <option value="2">標題 2</option>
                <option value="3">標題 3</option>
              </select>

              <select
                onChange={(event) => editor.chain().focus().setFontFamily(event.target.value).run()}
                value={activeFontFamily}
              >
                {FONT_FAMILIES.map((font) => (
                  <option key={font.value} value={font.value}>
                    {font.label}
                  </option>
                ))}
              </select>

              <select
                onChange={(event) => editor.chain().focus().setFontSize(event.target.value).run()}
                value={activeFontSize}
              >
                {FONT_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              </div>

              <div className="toolbar-group">
                <ToolbarButton active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} title="粗體">
                  <Bold size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} title="斜體">
                  <Italic size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} title="底線">
                  <UnderlineIcon size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} title="刪除線">
                  <Split size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="引用區塊">
                  <ChevronRight size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} title="程式碼區塊">
                  <Code2 size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} title="項目清單">
                  <List size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="編號清單">
                  <ListOrdered size={16} />
                </ToolbarButton>
              </div>

              <div className="toolbar-group">
                <ToolbarButton active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()} title="靠左對齊">
                  <AlignLeft size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} title="置中">
                  <AlignCenter size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()} title="靠右對齊">
                  <AlignRight size={16} />
                </ToolbarButton>
                <ToolbarButton active={editor.isActive({ textAlign: 'justify' })} onClick={() => editor.chain().focus().setTextAlign('justify').run()} title="左右對齊">
                  <AlignJustify size={16} />
                </ToolbarButton>
              </div>
            </div>

            <div className="toolbar-row">
              <div className="toolbar-group toolbar-group--palette">
                {COLOR_SWATCHS.map((color) => (
                  <button
                    aria-label={`設定字色 ${color}`}
                    className={`color-swatch${activeColor === color ? ' is-active' : ''}`}
                    key={color}
                    onClick={() => editor.chain().focus().setColor(color).run()}
                    style={{ '--swatch': color } as CSSProperties}
                    type="button"
                  />
                ))}
                <ToolbarButton onClick={() => editor.chain().focus().unsetColor().run()} title="清除字色">
                  <Highlighter size={16} />
                </ToolbarButton>
              </div>

              <div className="toolbar-group">
                <ToolbarButton onClick={openLinkPrompt} title="插入連結">
                  <Link2 size={16} />
                </ToolbarButton>
                <ToolbarButton onClick={() => imageInputRef.current?.click()} title="插入圖片">
                  <ImagePlus size={16} />
                </ToolbarButton>
                <ToolbarButton onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} title="插入表格">
                  <Table2 size={16} />
                </ToolbarButton>
                <ToolbarButton onClick={() => openFormulaDialog('inline')} title="插入行內公式">
                  <Sigma size={16} />
                </ToolbarButton>
                <ToolbarButton onClick={() => openFormulaDialog('block')} title="插入區塊公式">
                  <PanelBottomOpen size={16} />
                </ToolbarButton>
                <ToolbarButton onClick={() => editor.chain().focus().insertPageBreak().run()} title="插入分頁線">
                  <Pilcrow size={16} />
                </ToolbarButton>
                <button onClick={() => editor.chain().focus().addRowAfter().run()} type="button">加列</button>
                <button onClick={() => editor.chain().focus().addColumnAfter().run()} type="button">加欄</button>
                <button onClick={() => editor.chain().focus().deleteRow().run()} type="button">刪列</button>
                <button onClick={() => editor.chain().focus().deleteColumn().run()} type="button">刪欄</button>
                <button onClick={() => editor.chain().focus().toggleHeaderRow().run()} type="button">表頭列</button>
                <button onClick={() => editor.chain().focus().deleteTable().run()} type="button">刪表格</button>
                <button onClick={() => openFormulaDialog('inline')} type="button">快速插入行內公式</button>
              </div>
            </div>
          </div>

          <section className={`paper-shell paper-shell--${meta.pageFormat}`}>
            <div className="paper-meta">
              <p>{meta.subject}</p>
              <p>{meta.author}</p>
            </div>
            <div className="paper-title-block">
              <h2>{meta.title}</h2>
              <p>{meta.subtitle}</p>
            </div>
            <EditorContent editor={editor} />
          </section>
        </main>

        <aside className="panel panel--right">
          <div className="panel-card">
            <div className="panel-card__head">
              <Save size={18} />
              <h2>保存狀態</h2>
            </div>
            <div className="status-stack">
              <span className={`status-pill status-pill--${saveState}`}>{saveState === 'saving' ? '保存中' : saveState === 'saved' ? '已保存' : '待輸入'}</span>
              <p>{statusMessage}</p>
              <p>最近保存：{formatTimeLabel(lastSavedAt)}</p>
            </div>
            <div className="action-grid">
              <button onClick={exportBundle} type="button"><Save size={16} />下載文件</button>
              <button onClick={exportDocx} type="button"><Download size={16} />下載 DOCX</button>
              <button onClick={printDocument} type="button"><Printer size={16} />列印 / PDF</button>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-card__head">
              <FileInput size={18} />
              <h2>文件結構</h2>
            </div>
            <ul className="outline-list">
              {outline.length === 0 ? (
                <li className="outline-empty">目前沒有標題，建議先建立章節結構。</li>
              ) : (
                outline.map((item) => (
                  <li className={`outline-item outline-item--${item.level}`} key={item.id}>
                    {item.text}
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="panel-card">
            <div className="panel-card__head">
              <AlertCircle size={18} />
              <h2>使用提醒</h2>
            </div>
            <ul className="tips-list">
              <li>最穩定的方式是直接用工具列插入行內或區塊公式。</li>
              <li>如果你偏好純文字語法，官方數學擴充支援輸入 `$$...$$` 作為行內公式，`$$$...$$$` 作為區塊公式。</li>
              <li>圖片與文件目前採瀏覽器端保存，適合個人草稿與試卷編修。</li>
              <li>下載 `.mathdoc` 可保留完整格式；下載 HTML 適合分享或列印。</li>
              <li>DOCX 匯出目前會保留段落、表格、圖片與分頁；數學公式會以可編輯的 LaTeX 文字輸出。</li>
            </ul>
          </div>
        </aside>
      </section>

      {formulaDialog.open ? (
        <div className="formula-modal">
          <div className="formula-modal__card">
            <div className="formula-modal__head">
              <h2>{formulaDialog.mode === 'inline' ? '行內公式' : '區塊公式'}</h2>
              <button onClick={closeFormulaDialog} type="button">
                關閉
              </button>
            </div>
            <p>
              可直接輸入 LaTeX，例如 <code>\frac{'{a+b}'}{'{c}'}</code> 或 <code>\int_0^1 x^2\,dx</code>。
            </p>
            <textarea
              onChange={(event) =>
                setFormulaDialog((current) => ({
                  ...current,
                  latex: event.target.value,
                }))
              }
              rows={6}
              value={formulaDialog.latex}
            />
            <div className="formula-modal__actions">
              <button onClick={closeFormulaDialog} type="button">取消</button>
              <button className="primary-button" onClick={applyFormulaDialog} type="button">套用公式</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default App
