import alertService from '@/services/alertService'

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const QUOTATION_PRINT_CSS = `
  @page {
    size: A4 portrait;
    margin: 10mm 12mm;
  }

  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff !important;
    color: #0f172a !important;
    font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
    direction: rtl;
    font-size: 11.5px;
    line-height: 1.55;
  }

  .official-quotation-paper {
    width: 100%;
    max-width: 794px;
    margin: 0 auto;
    background: #ffffff !important;
    color: #0f172a !important;
    padding: 4px 2px;
  }

  .doc-top-rule {
    height: 3px;
    background: #0f172a;
    margin-bottom: 14px;
  }

  .doc-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 18px;
    padding-bottom: 14px;
    border-bottom: 1px solid #cbd5e1;
    margin-bottom: 14px;
  }

  .brand-identity {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    flex: 1;
    min-width: 0;
  }

  .brand-logo-frame {
    width: 56px;
    height: 56px;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 4px;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .brand-logo-frame img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }

  .brand-text-block {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .company-title {
    margin: 0;
    font-size: 17px;
    font-weight: 900;
    color: #0f172a;
    line-height: 1.25;
  }

  .company-tagline {
    margin: 0;
    font-size: 10.5px;
    font-weight: 600;
    color: #475569;
  }

  .company-legal-line {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    margin-top: 5px;
    font-size: 10px;
    color: #334155;
  }

  .legal-item strong {
    color: #0f172a;
    font-weight: 700;
  }

  .doc-badge-box {
    border: 1.5px solid #0f172a;
    background: #f8fafc;
    border-radius: 4px;
    padding: 8px 14px;
    min-width: 210px;
    text-align: left;
  }

  .doc-type-en {
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: #475569;
  }

  .doc-type-ar {
    font-size: 16px;
    font-weight: 900;
    color: #0f172a;
    line-height: 1.2;
    margin-top: 1px;
  }

  .doc-number-mono {
    font-family: 'JetBrains Mono', monospace;
    font-size: 12px;
    font-weight: 700;
    color: #0f172a;
    margin-top: 4px;
    direction: ltr;
    unicode-bidi: isolate;
  }

  .doc-status-line {
    font-size: 10px;
    font-weight: 700;
    color: #334155;
    margin-top: 2px;
  }

  .meta-parties-grid {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
    gap: 12px;
    margin-bottom: 14px;
    page-break-inside: avoid;
  }

  .party-box {
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 10px 12px;
    background: #ffffff;
  }

  .party-box-title {
    font-size: 10px;
    font-weight: 800;
    color: #475569;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 4px;
    margin: 0 0 7px;
  }

  .party-name {
    font-size: 13px;
    font-weight: 800;
    color: #0f172a;
    margin: 0 0 2px;
  }

  .party-sub {
    font-size: 11px;
    font-weight: 600;
    color: #334155;
    margin: 0 0 5px;
  }

  .party-detail-row {
    display: flex;
    gap: 6px;
    font-size: 10.5px;
    color: #334155;
    margin-bottom: 2px;
  }

  .party-detail-row strong {
    color: #0f172a;
    min-width: 78px;
    font-weight: 700;
  }

  .subject-banner {
    border: 1px solid #cbd5e1;
    border-right: 3px solid #0f172a;
    background: #f8fafc;
    border-radius: 4px;
    padding: 7px 12px;
    margin-bottom: 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    page-break-inside: avoid;
  }

  .subject-label {
    font-size: 10px;
    font-weight: 700;
    color: #475569;
    margin-left: 6px;
  }

  .subject-value {
    font-size: 12px;
    font-weight: 800;
    color: #0f172a;
  }

  .items-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
    border: 1px solid #cbd5e1;
  }

  .items-table thead {
    display: table-header-group;
  }

  .items-table th {
    background: #f1f5f9;
    color: #0f172a;
    font-size: 10.5px;
    font-weight: 800;
    text-align: right;
    padding: 8px 10px;
    border-bottom: 1.5px solid #0f172a;
    border-left: 1px solid #cbd5e1;
    white-space: nowrap;
  }

  .items-table th.col-num,
  .items-table td.col-num {
    text-align: center;
    width: 36px;
  }

  .items-table th.col-qty,
  .items-table td.col-qty {
    text-align: center;
    width: 68px;
  }

  .items-table th.col-price,
  .items-table td.col-price,
  .items-table th.col-total,
  .items-table td.col-total {
    text-align: left;
    width: 112px;
  }

  .items-table td {
    padding: 9px 10px;
    vertical-align: top;
    border-bottom: 1px solid #e2e8f0;
    border-left: 1px solid #e2e8f0;
    color: #0f172a;
  }

  .items-table tbody tr {
    page-break-inside: avoid;
  }

  .items-table tbody tr:last-child td {
    border-bottom: none;
  }

  .item-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px;
    margin-bottom: 3px;
  }

  .item-title {
    font-size: 12px;
    font-weight: 800;
    color: #0f172a;
  }

  .item-meta-tag {
    font-size: 9.5px;
    font-weight: 700;
    color: #475569;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 3px;
    padding: 0 5px;
  }

  .item-desc {
    margin: 2px 0 4px;
    font-size: 10.5px;
    color: #475569;
  }

  .item-deliverables {
    margin: 4px 0 0;
    padding-right: 16px;
    padding-left: 0;
    list-style-type: disc;
  }

  .item-deliverables li {
    font-size: 10.5px;
    color: #1e293b;
    line-height: 1.45;
    margin-bottom: 1.5px;
  }

  .num-mono {
    font-family: 'JetBrains Mono', monospace;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    direction: ltr;
    unicode-bidi: isolate;
    white-space: nowrap;
  }

  .unit-sub {
    display: block;
    font-family: 'Cairo', sans-serif;
    font-size: 9px;
    font-weight: 600;
    color: #64748b;
    direction: rtl;
  }

  .summary-split {
    display: grid;
    grid-template-columns: 1.2fr 0.8fr;
    gap: 16px;
    align-items: start;
    margin-bottom: 16px;
    page-break-inside: avoid;
  }

  .tafqeet-card {
    border: 1px solid #cbd5e1;
    border-right: 3px solid #0f172a;
    background: #f8fafc;
    border-radius: 4px;
    padding: 8px 12px;
    margin-bottom: 10px;
  }

  .tafqeet-label {
    font-size: 9.5px;
    font-weight: 800;
    color: #475569;
    display: block;
    margin-bottom: 2px;
  }

  .tafqeet-value {
    font-size: 11.5px;
    font-weight: 800;
    color: #0f172a;
  }

  .notes-card {
    border: 1px solid #e2e8f0;
    border-radius: 4px;
    padding: 8px 11px;
    margin-bottom: 8px;
    background: #ffffff;
  }

  .notes-title {
    font-size: 10px;
    font-weight: 800;
    color: #0f172a;
    margin: 0 0 3px;
  }

  .notes-body {
    margin: 0;
    font-size: 10.5px;
    color: #334155;
    white-space: pre-line;
    line-height: 1.5;
  }

  .totals-table {
    width: 100%;
    border-collapse: collapse;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    overflow: hidden;
  }

  .totals-table td {
    padding: 7px 11px;
    border-bottom: 1px solid #e2e8f0;
    font-size: 11px;
  }

  .totals-table td.t-label {
    color: #334155;
    font-weight: 700;
  }

  .totals-table td.t-val {
    text-align: left;
    color: #0f172a;
  }

  .totals-table tr.grand-total td {
    background: #f1f5f9;
    border-top: 2px solid #0f172a;
    border-bottom: none;
    padding: 10px 11px;
    font-size: 13px;
    font-weight: 900;
    color: #0f172a;
  }

  .doc-signatures {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 28px;
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px solid #cbd5e1;
    page-break-inside: avoid;
  }

  .sign-col {
    text-align: center;
    padding: 0 12px;
  }

  .sign-title {
    font-size: 10.5px;
    font-weight: 800;
    color: #0f172a;
    margin-bottom: 28px;
  }

  .sign-person {
    font-size: 11px;
    font-weight: 700;
    color: #334155;
    margin-bottom: 4px;
    min-height: 16px;
  }

  .sign-line {
    border-top: 1px dashed #94a3b8;
    padding-top: 4px;
    font-size: 9.5px;
    color: #64748b;
  }

  .doc-footer-strip {
    margin-top: 14px;
    padding-top: 8px;
    border-top: 1px solid #e2e8f0;
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 9px;
    color: #64748b;
  }
`

/**
 * Opens an isolated print iframe with the official A4 quotation/invoice document,
 * waits for logo image & Google Cairo font readiness, and launches the browser Print-to-PDF dialog.
 */
export function printQuotationDocument({
  elementId = 'official-quotation-paper',
  title = 'عرض سعر رسمي',
  notFoundMessage = 'تعذر العثور على الوثيقة للطباعة',
} = {}) {
  const printableEl = document.getElementById(elementId)
  if (!printableEl) {
    alertService.toast(notFoundMessage, 'error')
    return
  }

  const printIframe = document.createElement('iframe')
  Object.assign(printIframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: 'none',
    zIndex: '-9999',
  })
  document.body.appendChild(printIframe)

  const iframeWin = printIframe.contentWindow
  const doc = iframeWin.document

  doc.open()
  doc.write(`
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="UTF-8" />
      <title>${escapeHtml(title)}</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
      <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
      <style>${QUOTATION_PRINT_CSS}</style>
    </head>
    <body>${printableEl.outerHTML}</body>
    </html>
  `)
  doc.close()

  let triggered = false
  const triggerPrint = () => {
    if (triggered) return
    triggered = true
    setTimeout(() => {
      iframeWin.focus()
      iframeWin.print()
      setTimeout(() => {
        if (document.body.contains(printIframe)) {
          document.body.removeChild(printIframe)
        }
      }, 2500)
    }, 250)
  }

  const waitImages = Array.from(doc.getElementsByTagName('img')).map(
    (img) =>
      new Promise((resolve) => {
        if (img.complete) resolve()
        else {
          img.onload = resolve
          img.onerror = resolve
        }
      }),
  )

  const waitFonts = doc.fonts?.ready ? doc.fonts.ready.catch(() => {}) : Promise.resolve()

  Promise.all([...waitImages, waitFonts]).then(triggerPrint)
  setTimeout(triggerPrint, 2200)
}
