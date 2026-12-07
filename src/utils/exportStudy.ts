import { jsPDF } from 'jspdf';
import type { Flashcard, QuizQuestion } from '../types/study';

const GENERIC_TITLES = new Set([
  'study session',
  'image study',
  'new chat',
  'note',
  'nino study reviewer',
  'help me study this',
  'summarize this',
  'explain this',
]);

const GENERIC_HEADINGS =
  /^(?:overview|key\s+(?:breakdown|terms)|step-by-step|guided\s+practice|common\s+pitfalls|concrete\s+examples?|study\s+notes)\b/i;

export function getQuestionCorrectText(q: QuizQuestion): string {
  if (q.type === 'identification') {
    return q.answerText?.trim() || q.options[q.answerIndex] || '';
  }
  return q.options[q.answerIndex] ?? q.answerText ?? '';
}

export function stripNinoChatter(md: string): string {
  const normalized = md
    .replace(/\x0d?ightarrow/g, '→')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  let lines = normalized.split('\n');

  const firstHeadingIdx = lines.findIndex((line) => /^#{1,4}\s+/.test(line.trim()));
  if (firstHeadingIdx > 0) {
    lines = lines.slice(firstHeadingIdx);
  } else {
    while (
      lines.length > 0 &&
      (!lines[0].trim() ||
        /^(?:tch\b|listen up|seriously\?|fine[—,-]|hmph|i-it's not like|excuse me\?!|pay attention)/i.test(
          lines[0].trim(),
        ))
    ) {
      lines.shift();
    }
  }

  while (lines.length > 0 && !lines[lines.length - 1].trim()) {
    lines.pop();
  }
  if (lines.length > 1) {
    const lastLine = lines[lines.length - 1].trim();
    const isStructured = /^(?:#{1,4}\s+|[-*]\s+|\d+\.\s+|>\s+|```)/.test(lastLine);
    if (
      !isStructured &&
      /\b(?:don't mess up|create quiz|create flashcards|embarrass yourself|not like i|don't make me wait|pay attention)\b/i.test(
        lastLine,
      )
    ) {
      lines.pop();
    }
  }

  return lines.join('\n').trim();
}

export function getCleanStudyTitle(content: string, chatTitle?: string): string {
  const cleanedChat = chatTitle
    ?.replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  if (
    cleanedChat &&
    !GENERIC_TITLES.has(cleanedChat.toLowerCase()) &&
    !/^(?:tch\b|help me|summarize|explain)\b/i.test(cleanedChat)
  ) {
    return cleanedChat.slice(0, 60);
  }

  const headings = Array.from(content.matchAll(/^#{1,4}\s+(.+)$/gm)).map((m) =>
    m[1].replace(/[*_`]/g, '').trim(),
  );
  const specificHeading = headings.find((h) => !GENERIC_HEADINGS.test(h));
  if (specificHeading) {
    return specificHeading.slice(0, 60);
  }

  const focusMatch = content.match(/focusing on\s+\*\*([^*]+)\*\*/i);
  if (focusMatch?.[1]) {
    return focusMatch[1].trim().slice(0, 60);
  }

  return 'Study Reviewer';
}

export function formatLessonReviewer(
  title: string,
  lessonMarkdown: string,
  quiz?: QuizQuestion[],
  flashcards?: Flashcard[],
): string {
  const cleanNotes = stripNinoChatter(lessonMarkdown);
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const sections: string[] = [
    `# ${title || 'Study Reviewer'}`,
    `*Study Reviewer · ${dateStr}*`,
    '---',
    cleanNotes,
  ];

  if (flashcards && flashcards.length > 0) {
    sections.push('---', '## Flashcards');
    flashcards.forEach((card, i) => {
      sections.push(`**${i + 1}. ${card.front.trim()}**\n- ${card.back.trim()}`);
    });
  }

  if (quiz && quiz.length > 0) {
    sections.push('---', '## Practice Quiz');
    quiz.forEach((q, i) => {
      const qType = q.type ?? 'mcq';
      if (qType === 'identification') {
        sections.push(`**${i + 1}. [Identification]** ${q.question}\n- Answer: ________________________`);
      } else if (qType === 'tf') {
        sections.push(`**${i + 1}. [True or False]** ${q.question}\n- [ ] True\n- [ ] False`);
      } else {
        const letters = ['A', 'B', 'C', 'D'];
        const opts = q.options
          .map((opt, idx) => `- **${letters[idx] ?? idx + 1}.** ${opt}`)
          .join('\n');
        sections.push(`**${i + 1}.** ${q.question}\n${opts}`);
      }
    });

    sections.push('---', '## Answer Key & Explanations');
    quiz.forEach((q, i) => {
      const answer = getQuestionCorrectText(q);
      sections.push(`**${i + 1}. ${answer}** — ${q.explanation}`);
    });
  }

  return sections.join('\n\n');
}

function toPdfSafeText(raw: string): string {
  return raw
    .replace(/\x0d?ightarrow/g, '->')
    .replace(/\$\$([^$]+)\$\$/g, '$1')
    .replace(/\$([^$\n]+)\$/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\\(?:rightarrow|to)\b/g, '->')
    .replace(/\\leftarrow\b/g, '<-')
    .replace(/\\times\b/g, 'x')
    .replace(/\\div\b/g, '/')
    .replace(/\\cdot\b/g, '*')
    .replace(/\\pm\b/g, '+/-')
    .replace(/\\le\b/g, '<=')
    .replace(/\\ge\b/g, '>=')
    .replace(/\\neq\b/g, '!=')
    .replace(/\\approx\b/g, '~')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1 / $2)')
    .replace(/\\sqrt\{([^{}]+)\}/g, 'sqrt($1)')
    .replace(/\\([a-zA-Z]+)/g, '$1')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/×/g, 'x')
    .replace(/÷/g, '/')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/≈/g, '~')
    .replace(/√/g, 'sqrt')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '');
}

interface TextSegment {
  text: string;
  bold: boolean;
}

function parseBoldSegments(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const regex = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: input.slice(lastIndex, match.index), bold: false });
    }
    segments.push({ text: match[1], bold: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({ text: input.slice(lastIndex), bold: false });
  }

  return segments.length > 0 ? segments : [{ text: input, bold: false }];
}

export function saveStudyPdf(title: string, markdown: string): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const marginY = 18;
  const contentWidth = pageWidth - marginX * 2;
  let y = marginY;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - marginY) {
      doc.addPage();
      y = marginY;
    }
  };

  const drawRichParagraph = (
    raw: string,
    xStart: number,
    maxWidth: number,
    fontSize: number,
    color: [number, number, number],
    italic = false,
  ) => {
    const cleaned = toPdfSafeText(raw).replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '$1');
    const segments = parseBoldSegments(cleaned);
    const tokens: { text: string; bold: boolean }[] = [];

    for (const seg of segments) {
      const parts = seg.text.split(/(\s+)/);
      for (const part of parts) {
        if (part.length > 0) {
          tokens.push({ text: part, bold: seg.bold });
        }
      }
    }

    const lineHeight = fontSize * 0.45;
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);

    let cursorX = xStart;
    ensureSpace(lineHeight);

    for (const token of tokens) {
      const style = token.bold
        ? italic
          ? 'bolditalic'
          : 'bold'
        : italic
          ? 'italic'
          : 'normal';
      doc.setFont('helvetica', style);
      const tokenWidth = doc.getTextWidth(token.text);

      if (/^\s+$/.test(token.text)) {
        if (cursorX > xStart) {
          cursorX += tokenWidth;
        }
        continue;
      }

      if (cursorX > xStart && cursorX + tokenWidth > xStart + maxWidth) {
        y += lineHeight;
        ensureSpace(lineHeight);
        cursorX = xStart;
      }

      doc.text(token.text, cursorX, y);
      cursorX += tokenWidth;
    }

    y += lineHeight + 1.5;
  };

  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let inCodeBlock = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      y += 1.5;
      continue;
    }

    if (inCodeBlock) {
      const codeLine = toPdfSafeText(rawLine);
      doc.setFont('courier', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      const wrapped = doc.splitTextToSize(codeLine || ' ', contentWidth - 6) as string[];
      for (const wl of wrapped) {
        ensureSpace(4.8);
        doc.text(wl, marginX + 3, y);
        y += 4.6;
      }
      continue;
    }

    if (!trimmed) {
      y += 2;
      continue;
    }

    if (trimmed === '---') {
      ensureSpace(5);
      y += 1.5;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 3.5;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      ensureSpace(12);
      drawRichParagraph(trimmed.slice(2), marginX, contentWidth, 17, [190, 24, 93]);
      doc.setDrawColor(251, 207, 232);
      doc.setLineWidth(0.6);
      doc.line(marginX, y - 0.5, pageWidth - marginX, y - 0.5);
      y += 3;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      y += 2;
      ensureSpace(9);
      drawRichParagraph(trimmed.slice(3), marginX, contentWidth, 13, [107, 33, 168]);
      continue;
    }

    if (trimmed.startsWith('### ')) {
      y += 1.5;
      ensureSpace(8);
      drawRichParagraph(trimmed.slice(4), marginX, contentWidth, 11, [30, 41, 59]);
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const startY = y - 3;
      drawRichParagraph(trimmed.slice(2), marginX + 5, contentWidth - 5, 10, [71, 85, 105], true);
      doc.setDrawColor(192, 132, 252);
      doc.setLineWidth(0.8);
      doc.line(marginX + 1.5, startY, marginX + 1.5, y - 2);
      continue;
    }

    const ulMatch = trimmed.match(/^[-*]\s+(.*)\$/);
    if (ulMatch) {
      ensureSpace(5.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(190, 24, 93);
      doc.text('-', marginX + 2.5, y);
      drawRichParagraph(ulMatch[1], marginX + 7, contentWidth - 7, 10.5, [15, 23, 42]);
      continue;
    }

    const olMatch = trimmed.match(/^(\d+\.)\s+(.*)\$/);
    if (olMatch) {
      ensureSpace(5.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(107, 33, 168);
      doc.text(olMatch[1], marginX + 1.5, y);
      drawRichParagraph(olMatch[2], marginX + 8.5, contentWidth - 8.5, 10.5, [15, 23, 42]);
      continue;
    }

    const isSubtitleItalic = /^\*[^*]+\*\$/.test(trimmed);
    drawRichParagraph(trimmed, marginX, contentWidth, 10.5, [15, 23, 42], isSubtitleItalic);
  }

  const safeFilename =
    (title || 'Study Reviewer')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'Study_Reviewer';

  doc.save(`${safeFilename}.pdf`);
}