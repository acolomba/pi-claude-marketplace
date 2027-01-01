import { extractText, getDocumentProxy } from "unpdf";

import type { PDFDocumentProxy } from "unpdf/pdfjs";

// A small PDF can reuse a single compressed stream on many pages.
const PAGE_LIMIT = 100;

async function readPages(
  pdf: PDFDocumentProxy,
  remaining: number,
  pages: string[],
): Promise<Uint8Array | undefined> {
  if (pages.length === pdf.numPages) {
    const text = pages.join("\n");
    return text.trim() === "" ? undefined : new TextEncoder().encode(text);
  }

  // Read one page at a time so an oversized page stops the rest of the work.
  const { text } = await extractText(pdf, { pages: [pages.length + 1], mergePages: true });
  const size = Buffer.byteLength(text) + (pages.length === 0 ? 0 : 1);
  if (size > remaining) {
    return undefined;
  }

  pages.push(text);
  return readPages(pdf, remaining - size, pages);
}

/** Opens the bytes of a local attachment. Pass the document to pdfText to read and close it. */
export function openLocalPdf(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  // The parser takes ownership of the input buffer. Give it a copy of just the bytes read.
  return getDocumentProxy(new Uint8Array(bytes), {
    verbosity: 0,
    stopAtErrors: true,
    useWorkerFetch: false,
    useWasm: false,
    disableFontFace: true,
    // Ignore the font and character map paths that an optional pdfjs-dist can supply.
    standardFontDataUrl: undefined,
    cMapUrl: undefined,
  });
}

/** Reads the pages in order and closes the document even if a page fails. */
export async function pdfText(
  pdf: PDFDocumentProxy,
  byteLimit: number,
): Promise<Uint8Array | undefined> {
  try {
    return pdf.numPages > PAGE_LIMIT ? undefined : await readPages(pdf, byteLimit, []);
  } finally {
    await pdf.loadingTask.destroy();
  }
}
