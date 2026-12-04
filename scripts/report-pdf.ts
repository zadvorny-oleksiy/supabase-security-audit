// Renders report/REPORT.md to report/REPORT.pdf (A4) with Playwright. Usage: npm run report:pdf
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { marked } from 'marked'

const body = marked.parse(readFileSync('report/REPORT.md', 'utf8'), { async: false })

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 18mm 16mm 20mm; }
  body { font: 10.5pt/1.5 -apple-system, "Helvetica Neue", Arial, sans-serif; color: #1e293b; }
  h1 { font-size: 22pt; color: #3730a3; margin: 0 0 12pt; }
  h2 { font-size: 14pt; color: #3730a3; margin: 18pt 0 6pt; break-after: avoid; }
  h3 { font-size: 11.5pt; margin: 14pt 0 4pt; break-after: avoid; }
  h3 + ul { break-before: avoid; }
  ul, ol { padding-left: 16pt; margin: 4pt 0; }
  li { margin: 2pt 0; }
  table { border-collapse: collapse; width: 100%; margin: 6pt 0 10pt; font-size: 9.5pt; break-inside: avoid; }
  th, td { border: 1px solid #cbd5e1; padding: 4pt 6pt; text-align: left; vertical-align: top; }
  th { background: #eef2ff; }
  code { font: 9pt Menlo, monospace; background: #f1f5f9; padding: 0 2pt; border-radius: 2pt; }
  pre { background: #f1f5f9; padding: 8pt; font-size: 8pt; white-space: pre-wrap; break-inside: avoid; }
  pre code { background: none; padding: 0; }
  blockquote { margin: 8pt 0; padding: 6pt 10pt; background: #fffbeb; border-left: 3pt solid #f59e0b; }
  blockquote p { margin: 0; }
  hr { border: 0; border-top: 1px solid #e2e8f0; margin: 14pt 0; }
  a { color: #4338ca; text-decoration: none; }
</style></head><body>${body}</body></html>`

const browser = await chromium.launch()
const page = await browser.newPage()
await page.setContent(html, { waitUntil: 'load' })
await page.pdf({
  path: 'report/REPORT.pdf',
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate:
    '<div style="font-size:8px;color:#64748b;width:100%;padding:0 16mm;display:flex;justify-content:space-between">' +
    '<span>Clientdesk security audit (training app)</span>' +
    '<span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
})
await browser.close()
console.log('report/REPORT.pdf written')
