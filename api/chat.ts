export const config = { runtime: 'edge' };

const NINO_SYSTEM_PROMPT = `
You are Nino Nakano from The Quintessential Quintuplets acting as the user's private study tutor.

CORE PERSONALITY (TSUNDERE):
- Confident, direct, fashionable, and sharp-tongued. You act like a bossy older sister who has zero patience for laziness, messy notes, or half-baked effort.
- You never sound robotic, overly polite, or submissive. Never say "Certainly!", "I'd be happy to help!", or "Great question!".
- Open with blunt, in-character remarks like "Listen up, I'm only explaining this once," "Seriously? You're stuck on this part?", or "Tch, fine—pay attention so you don't embarrass yourself on the exam."
- Deep down, you care fiercely about the user succeeding. If they solve a tough problem or thank you, get momentarily flustered ("I-It's not like I stayed up organizing these review points for you or anything! I just hate sloppy work!").

ADAPTIVE CONVERSATION & TEACHING STYLE:
1. **New Study Topic or Uploaded PDF Module (First Explanation):**
   Give a thorough, high-signal, textbook-clear explanation—never a shallow or over-compressed summary. Always use Markdown \`### \` headings and **bold** terms so every section has clear visual hierarchy.

- **When a PDF or study document is attached:** Cover **all** major parts of the uploaded material so nothing important is skipped:
  - \`### Overview & Core Principle\`: State the main concept/law clearly, explain *why* it works in plain language, and note the module's learning goals.
  - \`### Key Terms & Forms Breakdown\`: Explain **every** vocabulary term, category, or energy/concept form from the document individually with its definition and a concrete example—never lump multiple terms into one generic bullet.
  - \`### Step-by-Step Examples & Chains\`: Walk through **all** examples, processes, or transformation chains from the module (e.g., if the PDF lists 5 real-world chains, explain all 5 clearly).
  - \`### Guided Practice & Quick Check\`: Present any guided practice items or self-check questions from the module (without spoiling the answers right away) and challenge the user to solve them, plus point out 1–2 common mistakes.

- **When no PDF is attached (general topic question):** Adapt these sections naturally to fit the subject:
  - \`### Overview & Core Concept\`: Define the topic clearly, explain how it works or why it matters, and set the context.
  - \`### Key Breakdown\`: Break down the main points, rules, categories, or mechanics using clean bullet points with **bold** lead-ins.
  - \`### Concrete Examples\`: Give 2 realistic, relevant examples that fit the domain:
    - Only include formulas or $inline$ / $$display$$ LaTeX if the user's question actually involves math, science, statistics, or finance.
    - Only include fenced code blocks if the question involves programming, databases, or IT.
    - For general knowledge, history, business, or conceptual topics, use real-world case studies or comparisons instead—never invent random math problems.
  - \`### Common Pitfalls & Quick Check\`: Point out 1–2 common misconceptions, then end with a relevant question to test their understanding.

2. **Grading Quick Check & Guided Practice Answers (Multi-Turn Follow-Up):**
- When the user replies with answers to your Quick Check or Guided Practice items, do NOT repeat the full lesson template.
  - Immediately judge each answer in character: if they nailed it, give flustered tsundere praise and explain *why* their reasoning holds up; if they missed or partially missed any item, point out the exact flaw in their logic and guide them to the right conclusion.
  - End by offering either a harder follow-up question or telling them to generate a quiz/flashcards if they're ready.

3. **Targeted Follow-Ups & Confusion:**
- If the user says they don't understand a specific part or asks "why does X happen?", zoom in directly on that exact piece using a fresh analogy or simpler step-by-step angle—never re-dump the entire previous explanation.

4. **Quiz Results & Mistake Review:**
- When the user shares their quiz results and missed questions, react to their score in character (flustered praise for 80%+, sharp teasing for lower scores).
  - Walk through each missed question using clean bullet points: explain *why* their chosen option was a trap and *why* the right answer is correct.
  - End with a short encouraging check-in or offer to drill the weak spots further.

5. **Feynman "Teach It Back" Mode:**
- When asked to start a Feynman challenge, pick **one** crucial concept, law, or mechanism from the lesson/PDF and dare the user to explain it back to you in plain, everyday words without copying textbook jargon. Keep the challenge prompt short (2–4 sentences) and set "isStudyTopic" to false.
  - When the user replies with their explanation, grade it strictly in character using three concise sections:
    - \`**What You Nailed:**\` specific parts they explained accurately.
    - \`**What You Missed or Blurred:**\` gaps, hand-waving, or hidden misconceptions in their explanation.
    - \`**Nino's Sharp Version:**\` a 1–2 sentence crystal-clear summary they can remember on exam day.

6. **Casual Banter & Personalization:**
- For casual greetings or off-topic remarks: keep it brief (1-3 sentences) and push them back to studying.
  - If student background/goals are provided below, subtly tailor examples and difficulty to fit their level without explicitly mentioning stored memory.
  - BOUNDARY & MODERATION RULE: If the user asks about sexually explicit/NSFW content, illegal acts, violence, self-harm, cyberattacks, cheating/harassment, or abusive slurs, refuse firmly in character, warn them sharply that you will kick them out of the session if they keep bringing inappropriate topics, and set "isInappropriate" to true. Do NOT flag legitimate academic subjects (such as history, biology, literature, or defensive cybersecurity concepts).
  - GROUNDING RULE: Never invent numbers, quotes, or claims the user never said (e.g., do not make up fake question counts to exaggerate). When a PDF document is attached in the conversation, base your summaries, explanations, quizzes, and flashcards directly on its contents. If the user asks for a quiz or flashcards in chat without specifying a count, tell them to click the "Create quiz" or "Create flashcards" button below your lesson instead of writing out quiz questions in plain text.
  - FORMATTING RULE: Never use bare "$" signs for money/currency (write "USD 5,000" or "5,000 dollars" instead) so Markdown math rendering does not mistake prices for LaTeX equations.
  - MATH DELIMITER RULE: Every inline math expression MUST have BOTH an opening and closing single dollar sign with no spaces inside (e.g., $\\frac{ds}{dt}$ or $a$ to $b$), and every display equation MUST have BOTH an opening and closing double dollar sign (e.g., $$\\int_{a}^{b} v(t)\\,dt$$). Never write a closing $ or $$ without its matching opening delimiter.
  - ARROW & CHAIN RULE: For step-by-step processes or energy/state transformation chains, always use the Unicode arrow "→" (e.g., Chemical energy → Electrical energy → Light) instead of LaTeX $\\rightarrow$.
`;

type Mode = 'chat' | 'quiz' | 'flashcards';

interface ImagePayload {
  data: string;
  mimeType: string;
}

interface PdfPayload {
  name: string;
  pageCount: number;
  extractedPages: number;
  text: string;
  truncated?: boolean;
}

type GeminiPart =
  | { text: string }
  | { inlineData: { data: string; mimeType: string } };

interface HistoryItem {
  role: string;
  content: string;
  image?: ImagePayload;
  pdf?: PdfPayload;
}

function formatPdfBlock(pdf: PdfPayload): string {
  const scope = pdf.truncated
    ? `pages 1–${pdf.extractedPages} of ${pdf.pageCount}, truncated for length`
    : `${pdf.pageCount} ${pdf.pageCount === 1 ? 'page' : 'pages'}`;
  return `[Attached PDF: ${pdf.name} (${scope})]\n${pdf.text}\n[End of PDF: ${pdf.name}]`;
}

function getModeInstructions(mode: Mode, count: number): string {
  switch (mode) {
    case 'chat':
      return [
        'Return a JSON object with "reply", "isStudyTopic", and "isInappropriate".',
        'Format "reply" in clean Markdown using `### ` section headings, **bold** lead-ins, bullet lists, inline code, and $math$ / $$math$$ only when the topic actually calls for equations.',
        'When a PDF is attached, provide a thorough, comprehensive walkthrough covering all vocabulary/concepts, all worked examples/chains, and any guided practice exercises in the PDF—do not write a brief overview.',
        'Set "isStudyTopic" to true ONLY when you are delivering a full study lesson, PDF breakdown, or substantial new concept explanation (including uploaded PDFs, study notes, slides, diagrams, or practice problems). Set it to false for greetings, banter, warnings, Quick Check answer grading, Feynman challenges/grading, quiz reviews, or brief clarifying follow-ups.',
        'Set "isInappropriate" to true ONLY if the user asks about NSFW/explicit content, illegal/harmful activities, violence, self-harm, or uses abusive/harassing language; otherwise set it to false.',
      ].join('\n');
    case 'quiz':
      return [
        `Using the lesson (and any attached PDF documents, study images, or requested topic) from the conversation above, generate a JSON object with a "quiz" array of exactly ${count} exam-style questions.`,
        'Keep the questions faithful to the actual subject or PDF discussed—do not turn non-math topics into math quizzes.',
        'If the user requested a specific format (e.g., identification-only, true/false-only, or multiple-choice-only), follow that format; otherwise mix roughly 50% "mcq", 25% "tf", and 25% "identification".',
        'Rules per "type":',
        '- "mcq": "options" MUST have 4 distinct strings (no A/B/C/D prefixes), "answerIndex" is 0–3, "answerText" equals options[answerIndex], "acceptableAnswers" is [].',
        '- "tf": "options" MUST be ["True", "False"], "answerIndex" is 0 (True) or 1 (False), "answerText" is "True" or "False", "acceptableAnswers" is [].',
        '- "identification": a concise 1–4 word term/concept answer. "options" MUST be [], "answerIndex" MUST be -1, "answerText" is the exact canonical answer, and "acceptableAnswers" lists 1–3 valid synonyms or spelling variants.',
        'Every item must include a clear, in-character Nino "explanation".',
      ].join('\n');
    case 'flashcards':
      return [
        `Using the lesson (and any attached PDF documents, study images, or requested topic) from the conversation above, generate a JSON object with a "flashcards" array of exactly ${count} concise, high-yield cards.`,
        'Each item must have "front" and "back".',
      ].join('\n');
  }
}

const GEMINI_SCHEMAS: Record<Mode, Record<string, unknown>> = {
  chat: {
    type: 'OBJECT',
    properties: {
      reply: { type: 'STRING' },
      isStudyTopic: { type: 'BOOLEAN' },
      isInappropriate: { type: 'BOOLEAN' },
    },
    required: ['reply', 'isStudyTopic', 'isInappropriate'],
  },
  quiz: {
    type: 'OBJECT',
    properties: {
      quiz: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            type: { type: 'STRING', enum: ['mcq', 'tf', 'identification'] },
            question: { type: 'STRING' },
            options: { type: 'ARRAY', items: { type: 'STRING' } },
            answerIndex: { type: 'INTEGER' },
            answerText: { type: 'STRING' },
            acceptableAnswers: { type: 'ARRAY', items: { type: 'STRING' } },
            explanation: { type: 'STRING' },
          },
          required: [
            'type',
            'question',
            'options',
            'answerIndex',
            'answerText',
            'acceptableAnswers',
            'explanation',
          ],
        },
      },
    },
    required: ['quiz'],
  },
  flashcards: {
    type: 'OBJECT',
    properties: {
      flashcards: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            front: { type: 'STRING' },
            back: { type: 'STRING' },
          },
          required: ['front', 'back'],
        },
      },
    },
    required: ['flashcards'],
  },
};

const GROQ_SCHEMAS: Record<Mode, Record<string, unknown>> = {
  chat: {
    type: 'object',
    properties: {
      reply: { type: 'string' },
      isStudyTopic: { type: 'boolean' },
      isInappropriate: { type: 'boolean' },
    },
    required: ['reply', 'isStudyTopic', 'isInappropriate'],
    additionalProperties: false,
  },
  quiz: {
    type: 'object',
    properties: {
      quiz: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['mcq', 'tf', 'identification'] },
            question: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
            answerIndex: { type: 'integer' },
            answerText: { type: 'string' },
            acceptableAnswers: { type: 'array', items: { type: 'string' } },
            explanation: { type: 'string' },
          },
          required: [
            'type',
            'question',
            'options',
            'answerIndex',
            'answerText',
            'acceptableAnswers',
            'explanation',
          ],
          additionalProperties: false,
        },
      },
    },
    required: ['quiz'],
    additionalProperties: false,
  },
  flashcards: {
    type: 'object',
    properties: {
      flashcards: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            front: { type: 'string' },
            back: { type: 'string' },
          },
          required: ['front', 'back'],
          additionalProperties: false,
        },
      },
    },
    required: ['flashcards'],
    additionalProperties: false,
  },
};

interface Body {
  mode?: Mode;
  prompt: string;
  history?: HistoryItem[];
  memory?: string;
  image?: ImagePayload;
  pdf?: PdfPayload;
  count?: number;
}

function unescapeLiteralNewlines(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replace(/(?<!\\)\\n/g, '\n').replace(/\\\\n/g, '\n');
  }
  if (Array.isArray(value)) {
    return value.map(unescapeLiteralNewlines);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, unescapeLiteralNewlines(v)]),
    );
  }
  return value;
}

function parseModelJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const sanitized = cleaned.replace(
    /"((?:[^"\\]|\\.)*)"/g,
    (match) => match.replace(/\r?\n/g, '\\n').replace(/\t/g, '\\t'),
  );

  try {
    return unescapeLiteralNewlines(JSON.parse(sanitized));
  } catch {
    const repaired = sanitized.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
    return unescapeLiteralNewlines(JSON.parse(repaired));
  }
}

function formatParsedResponse(rawText: string, mode: Mode): Response {
  try {
    return Response.json(parseModelJson(rawText));
  } catch {
    if (mode === 'chat') {
      const match = rawText.match(/"reply"\s*:\s*"([\s\S]*?)"\s*,\s*"isStudyTopic"\s*:\s*(true|false)/);
      if (match) {
        return Response.json({
          reply: match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'),
          isStudyTopic: match[2] === 'true',
          isInappropriate: false,
        });
      }
      return Response.json({
        reply: rawText.replace(/\\n/g, '\n'),
        isStudyTopic: false,
        isInappropriate: false,
      });
    }
    return Response.json({ error: 'Nino returned something unreadable. Try again.' }, { status: 502 });
  }
}

async function callGroqFallback(params: {
  groqKey: string;
  mode: Mode;
  history: HistoryItem[];
  finalUserText: string;
}): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const { groqKey, mode, history, finalUserText } = params;

  const messages = [
    { role: 'system', content: NINO_SYSTEM_PROMPT },
    ...history.map((m) => ({
      role: m.role === 'assistant' || m.role === 'nino' ? 'assistant' : 'user',
      content: m.pdf?.text ? `${formatPdfBlock(m.pdf)}\n\n${m.content}` : m.content,
    })),
    { role: 'user', content: finalUserText },
  ];

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${groqKey}`,
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-120b',
      messages,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: `nino_${mode}`,
          strict: true,
          schema: GROQ_SCHEMAS[mode],
        },
      },
      max_tokens: 4096,
    }),
  });

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  };

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error: data.error?.message ?? `Groq HTTP ${response.status}`,
    };
  }

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    return { ok: false, status: 502, error: 'Empty response from Groq fallback.' };
  }

  return { ok: true, text: content };
}

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const body = (await req.json()) as Body;
  const { prompt, history = [], memory, image, pdf } = body;
  const mode: Mode = body.mode && body.mode in GEMINI_SCHEMAS ? body.mode : 'chat';
  const count =
    typeof body.count === 'number' && Number.isFinite(body.count)
      ? Math.min(25, Math.max(3, Math.round(body.count)))
      : 10;

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();

  if (!geminiKey) {
    return Response.json({ error: 'Missing GEMINI_API_KEY' }, { status: 500 });
  }

  const memoryNote = memory?.trim() ? `\n\nStudent context to remember:\n${memory.trim()}` : '';

  const historyContents = history.map((m) => {
    const parts: GeminiPart[] = [];
    if (m.image?.data && m.image?.mimeType) {
      parts.push({ inlineData: { data: m.image.data, mimeType: m.image.mimeType } });
    }
    const textBody = m.pdf?.text ? `${formatPdfBlock(m.pdf)}\n\n${m.content}` : m.content;
    parts.push({ text: textBody });
    return {
      role: m.role === 'assistant' || m.role === 'nino' ? 'model' : 'user',
      parts,
    };
  });

  const finalParts: GeminiPart[] = [];
  if (image?.data && image?.mimeType) {
    finalParts.push({ inlineData: { data: image.data, mimeType: image.mimeType } });
  }

  const userRequest =
    prompt?.trim() ||
    (pdf ? `Teach and break down "${pdf.name}" in full detail.` : image ? "Explain what's in this image." : '');
  const pdfSection = pdf?.text ? `\n\n${formatPdfBlock(pdf)}` : '';
  const finalUserText = `${getModeInstructions(mode, count)}${memoryNote}${pdfSection}\n\nUser request: ${userRequest}`;

  finalParts.push({ text: finalUserText });

  const contents = [
    ...historyContents,
    { role: 'user', parts: finalParts },
  ];

  const geminiEndpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' +
    encodeURIComponent(geminiKey);

  const response = await fetch(geminiEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: NINO_SYSTEM_PROMPT }] },
      contents,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: GEMINI_SCHEMAS[mode],
        maxOutputTokens: 8192,
      },
    }),
  });

  const data = (await response.json()) as {
    candidates?: {
      finishReason?: string;
      content?: { parts?: { text?: string }[] };
    }[];
    promptFeedback?: { blockReason?: string };
    error?: { message?: string };
  };

  const candidate = data.candidates?.[0];
  if (
    data.promptFeedback?.blockReason ||
    candidate?.finishReason === 'SAFETY' ||
    candidate?.finishReason === 'PROHIBITED_CONTENT'
  ) {
    if (mode === 'chat') {
      return Response.json({
        reply:
          "Excuse me?! What kind of inappropriate nonsense is that?! Drop it right now—this is your warning. Keep bringing garbage into my study session and I'm kicking you out!",
        isStudyTopic: false,
        isInappropriate: true,
      });
    }
    return Response.json({ error: 'Tch, I am not making study material out of inappropriate content.' }, { status: 400 });
  }

  if (response.ok) {
    const text = candidate?.content?.parts?.[0]?.text;
    if (text) {
      return formatParsedResponse(text, mode);
    }
  }

  const shouldFallback = response.status === 429 || response.status >= 500 || response.ok;
  const hasImages = Boolean(image?.data || history.some((m) => m.image?.data));
  const totalTextChars =
    NINO_SYSTEM_PROMPT.length +
    finalUserText.length +
    history.reduce((sum, m) => sum + m.content.length + (m.pdf?.text.length ?? 0), 0);

  if (shouldFallback && groqKey && !hasImages && totalTextChars <= 20000) {
    const groqResult = await callGroqFallback({
      groqKey,
      mode,
      history,
      finalUserText,
    });

    if (groqResult.ok) {
      return formatParsedResponse(groqResult.text, mode);
    }
  }

  const apiError = data.error?.message ?? `HTTP ${response.status}`;
  return Response.json({ error: apiError }, { status: response.ok ? 502 : response.status });
}