# PaperForge

`PaperForge` 是一個面向數學文章、講義與考卷編寫的網頁文件編輯器 MVP。

它的定位不是完整複製 Microsoft Word，而是先把數學寫作最需要的功能做順：

- 多文件管理
- 模板系統
- 富文字排版
- 表格與圖片
- 行內 / 區塊 LaTeX 公式
- 本機讀取、儲存、自動存檔
- 可列印與匯出 HTML / DOCX

## 目前功能

- 標題、段落、粗體、斜體、底線、刪除線
- 對齊、清單、引用區塊、程式碼區塊
- 字型、字級、字色
- 表格插入與基本列欄操作
- 圖片上傳插入
- 分頁線
- 行內公式與區塊公式
- 文件庫
- 文章 / 試卷 / 講義模板
- `.mathdoc.json` 匯出 / 匯入
- DOCX 匯出
- HTML 匯出
- 本機草稿自動存檔
- 列印 / 另存 PDF
- 考卷片段快速插入

## 數學公式輸入

最穩定的方式：

- 用工具列直接插入行內公式
- 用工具列直接插入區塊公式

另外也支援官方數學擴充的輸入規則：

- `$$...$$` 轉成行內公式
- `$$$...$$$` 轉成區塊公式

## 模板與多文件

目前內建三種模板：

- 數學文章
- 數學試卷
- 講義／作業單

另外也支援：

- 文件庫切換
- 複製目前文件
- 刪除目前文件
- 以模板建立新文件

## DOCX 匯出說明

目前 DOCX 匯出支援：

- 標題與段落
- 粗體、斜體、底線、刪除線
- 清單
- 表格
- 圖片
- 分頁線

目前數學公式在 DOCX 中會先以可編輯的 LaTeX 文字輸出，這樣能保留內容，但還不是原生 Word 公式物件。

## 執行方式

```bash
cd mathword
npm install
npm run dev
```

預設開發網址通常是：

- `http://localhost:5173`

## 測試與驗證

```bash
npm run build
npm run test
npm run lint
```

## 檔案重點

- `src/App.tsx`
  主介面、編輯器、工具列、模板、多文件與存檔流程
- `src/editor/extensions/FontSize.ts`
  自訂字級擴充
- `src/editor/extensions/PageBreak.ts`
  自訂分頁線節點
- `src/lib/documentBundle.ts`
  文件格式、序列化、匯入匯出
- `src/lib/documentLibrary.ts`
  文件庫、多文件儲存與切換
- `src/lib/documentTemplates.ts`
  文章 / 試卷 / 講義模板
- `src/lib/docxExport.ts`
  DOCX 匯出
- `src/lib/documentOutline.ts`
  大綱與統計資訊
- `src/lib/documentBundle.test.ts`
  文件格式相關測試
- `src/lib/documentLibrary.test.ts`
  文件庫測試
- `src/lib/documentTemplates.test.ts`
  模板測試

## 後續擴充建議

- 原生 Word 公式物件匯出
- 真正的頁首 / 頁尾
- 題號與配分系統
- 試卷模板庫
- 雲端同步
- 多文件管理
