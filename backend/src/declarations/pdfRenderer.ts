import { existsSync } from "node:fs";
import DOMPurify from "isomorphic-dompurify";
import { marked } from "marked";
import puppeteer from "puppeteer";

export interface PdfRenderer {
  renderMarkdownToPdf(markdown: string, timeoutMs?: number): Promise<Buffer>;
}

const DEFAULT_PDF_TIMEOUT_MS = 30_000;

const FORBIDDEN_TAGS = [
  "script",
  "iframe",
  "object",
  "embed",
  "style",
  "link",
  "meta",
  "base",
  "form",
  "input",
  "button",
  "svg",
];

const FORBIDDEN_ATTRS = [
  "onerror",
  "onload",
  "onclick",
  "onmouseover",
  "onfocus",
  "style",
];

const PRINT_STYLES = `
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 11pt;
    line-height: 1.5;
    color: #17202b;
    margin: 0;
  }
  h1 { font-size: 18pt; border-bottom: 2px solid #1f5f8b; padding-bottom: 6px; }
  h2 { font-size: 14pt; margin-top: 20px; color: #1f5f8b; }
  h3 { font-size: 12pt; margin-top: 14px; }
  h4 { font-size: 11pt; margin-top: 10px; color: #334155; }
  blockquote {
    margin: 6px 0 12px 0;
    padding: 6px 12px;
    border-left: 3px solid #94a3b8;
    background: #f8fafc;
    white-space: pre-wrap;
  }
  ul { padding-left: 20px; }
  code { font-family: monospace; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; }
`;

/**
 * Markdown beyanını HTML'e çevirir ve DOMPurify ile temizler (T9).
 * CSP başlığı her türlü dış ağ isteğini ve betik çalışmasını tarayıcı seviyesinde de engeller.
 */
export function markdownToSafeHtml(markdown: string): string {
  const rawHtml = marked.parse(markdown, {
    async: false,
    gfm: true,
    breaks: false,
  });
  const sanitizedBody = DOMPurify.sanitize(rawHtml, {
    FORBID_TAGS: FORBIDDEN_TAGS,
    FORBID_ATTR: FORBIDDEN_ATTRS,
  });

  return [
    "<!doctype html>",
    '<html lang="tr">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\';">',
    "<title>DIR Kullanım Beyanı</title>",
    `<style>${PRINT_STYLES}</style>`,
    "</head>",
    `<body>${sanitizedBody}</body>`,
    "</html>",
  ].join("\n");
}

function isAllowedRequestUrl(url: string): boolean {
  return url === "about:blank" || url.startsWith("data:");
}

const SYSTEM_BROWSER_CANDIDATES = [
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

async function resolveExecutablePath(): Promise<string | undefined> {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const bundled = await puppeteer.executablePath();
  if (bundled && existsSync(bundled)) {
    return bundled;
  }
  return SYSTEM_BROWSER_CANDIDATES.find((candidate) => existsSync(candidate));
}

async function renderSinglePdf(
  markdown: string,
  timeoutMs: number
): Promise<Buffer> {
  const html = markdownToSafeHtml(markdown);
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: await resolveExecutablePath(),
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-background-networking",
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setOfflineMode(true);
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      if (isAllowedRequestUrl(req.url())) {
        void req.continue();
      } else {
        void req.abort("blockedbyclient");
      }
    });

    await page.setContent(html, {
      waitUntil: "domcontentloaded",
      timeout: timeoutMs,
    });

    const pdfBytes = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "20mm", right: "18mm", bottom: "20mm", left: "18mm" },
      timeout: timeoutMs,
    });

    return Buffer.from(pdfBytes);
  } finally {
    await browser.close();
  }
}

/**
 * Ağ erişimi kapalı Puppeteer ile PDF üretir (T9 SSRF önlemi, T10 zaman aşımı).
 * Düşük bellekli ortamlarda (ör. 512 MB Render) OOM'u önlemek için eşzamanlı
 * PDF üretimi en fazla 1 tarayıcı örneğiyle sınırlandırılır.
 */
export function createPuppeteerPdfRenderer(): PdfRenderer {
  let queue: Promise<unknown> = Promise.resolve();

  return {
    renderMarkdownToPdf(
      markdown: string,
      timeoutMs = DEFAULT_PDF_TIMEOUT_MS
    ): Promise<Buffer> {
      const task = queue.then(
        () => renderSinglePdf(markdown, timeoutMs),
        () => renderSinglePdf(markdown, timeoutMs)
      );
      queue = task.catch(() => undefined);
      return task;
    },
  };
}
