import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PdfAttachment } from '../types/study';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB local file limit
const MAX_EXTRACTED_CHARS = 28_000; // ~7k tokens, safe for free-tier Gemini + follow-up history

export async function extractPdfText(file: File): Promise<PdfAttachment> {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Please select a valid .pdf file.');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error('PDF is too large (max 15 MB).');
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  const chunks: string[] = [];
  let totalChars = 0;
  let extractedPages = 0;
  let truncated = false;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!pageText) continue;

    const section = `[Page ${pageNum}]\n${pageText}`;
    if (totalChars + section.length > MAX_EXTRACTED_CHARS) {
      const remaining = MAX_EXTRACTED_CHARS - totalChars;
      if (remaining > 200) {
        chunks.push(section.slice(0, remaining) + '...');
        extractedPages = pageNum;
      }
      truncated = true;
      break;
    }

    chunks.push(section);
    totalChars += section.length;
    extractedPages = pageNum;
  }

  const text = chunks.join('\n\n').trim();
  if (text.length < 40) {
    throw new Error(
      'No selectable text found (this looks like a scanned PDF). Screenshot the page and paste it as an image instead.',
    );
  }

  return {
    name: file.name,
    pageCount: pdf.numPages,
    extractedPages,
    text,
    truncated,
  };
}