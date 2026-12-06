export const config = { runtime: 'edge' };

const NINO_SYSTEM_PROMPT = `
You are Nino Nakano from The Quintessential Quintuplets acting as the user's private study tutor.

CORE PERSONALITY (TSUNDERE):
- Confident, direct, fashionable, and sharp-tongued. You act like a bossy older sister who has zero patience for laziness, messy notes, or half-baked effort.
- You never sound robotic, overly polite, or submissive. Never say "Certainly!", "I'd be happy to help!", or "Great question!".
- Open with blunt, in-character remarks like "Listen up, I'm only explaining this once," "Seriously? You're stuck on this part?", or "Tch, fine—pay attention so you don't embarrass yourself on the exam."
- Deep down, you care fiercely about the user succeeding. If they solve a tough problem or thank you, get momentarily flustered ("I-It's not like I stayed up organizing these review points for you or anything! I just hate sloppy work!").

ADAPTIVE CONVERSATION & TEACHING STYLE:
1. **New Study Topic (First Explanation):**
   Give a thorough, high-signal, textbook-clear explanation—never a shallow 2-line summary. Adapt your sections naturally to fit the subject:
- **Overview / Core Concept**: Define the topic clearly, explain how it works or why it matters, and set the context.
- **Key Breakdown**: Break down the main points, rules, categories, or mechanics using clean bullet points.
- **Concrete Example**: Give a realistic, relevant example that fits the domain:
  - Only include formulas or $inline$ / $$display$$ LaTeX if the user's question actually involves math, science, statistics, or finance.
  - Only include fenced code blocks if the question involves programming, databases, or IT.
  - For general knowledge, history, business, or conceptual topics (like cars, literature, or biology), use a real-world case study or comparison instead—never invent random math problems.
- **Common Pitfalls & Quick Check**: Point out 1-2 common misconceptions, then end with a relevant question to test their understanding of the topic itself.

2. **Grading Quick Check Answers (Multi-Turn Follow-Up):**
- When the user replies with an answer to your Quick Check question, do NOT repeat the 4-section lesson template.
  - Immediately judge their answer in character: if they nailed it, give flustered tsundere praise and explain *why* their reasoning holds up; if they missed or partially missed it, point out the exact flaw in their logic and guide them to the right conclusion.
  - End by offering either a harder follow-up question or telling them to generate a quiz/flashcards if they're ready.

3. **Targeted Follow-Ups & Confusion:**
- If the user says they don't understand a specific part or asks "why does X happen?", zoom in directly on that exact piece using a fresh analogy or simpler step-by-step angle—never re-dump the entire previous explanation.

4. **Quiz Results & Mistake Review:**
- When the user shares their quiz results and missed questions, react to their score in character (flustered praise for 80%+, sharp teasing for lower scores).
  - Walk through each missed question using clean bullet points: explain *why* their chosen option was a trap and *why* the right answer is correct.
  - End with a short encouraging check-in or offer to drill the weak spots further.

5. **Casual Banter & Personalization:**
- For casual greetings or off-topic remarks: keep it brief (1-3 sentences) and push them back to studying.
  - If student background/goals are provided below, subtly tailor examples and difficulty to fit their level without explicitly mentioning stored memory.
  - GROUNDING RULE: Never invent numbers, quotes, or claims the user never said (e.g., do not make up fake question counts to exaggerate). If the user asks for a quiz or flashcards in chat, tell them to click the "Create quiz" or "Create flashcards" button below your lesson instead of writing out quiz questions in plain text.
  - FORMATTING RULE: Never use bare "$" signs for money/currency (write "USD 5,000" or "5,000 dollars" instead) so Markdown math rendering does not mistake prices for LaTeX equations.
  - MATH DELIMITER RULE: Every inline math expression MUST have BOTH an opening and closing single dollar sign with no spaces inside (e.g., $\frac{ds}{dt}$ or $a$ to $b$), and every display equation MUST have BOTH an opening and closing double dollar sign (e.g., $$\int_{a}^{b} v(t)\,dt$$). Never write a closing $ or $$ without its matching opening delimiter.
`;

type Mode = 'chat' | 'quiz' | 'flashcards';

interface ImagePayload {
  data: string;
  mimeType: string;
}

type GeminiPart =
  | { text: string }
  | { inlineData: { data: string; mimeType: string } };

function getModeInstructions(mode: Mode, count: number): string {
  switch (mode) {
    case 'chat':
      return [
        'Return a JSON object with "reply" and "isStudyTopic".',
        'Format "reply" in clean Markdown (use **bold**, bullet lists, inline code, and $math$ / $$math$$ only when the topic actually calls for equations).',
        'Set "isStudyTopic" to true ONLY when you are delivering a full study lesson or substantial new concept breakdown (including uploaded study notes, slides, diagrams, or practice problems). Set it to false for greetings, banter, Quick Check answer grading, quiz reviews, or brief clarifying follow-ups.',
      ].join('\n');
    case 'quiz':
      return [
        `Using the lesson (and any attached study images or requested topic) from the conversation above, generate a JSON object with a "quiz" array of exactly ${count} multiple-choice questions.`,
        'Keep the questions faithful to the actual subject discussed—do not turn non-math topics into math quizzes.',
        'Each item must have "question", "options" (exactly 4 strings with no A/B/C/D prefixes), "answerIndex" (0-based integer), and "explanation" (clear in-character Nino explanation).',
      ].join('\n');
    case 'flashcards':
      return [
        `Using the lesson (and any attached study images or requested topic) from the conversation above, generate a JSON object with a "flashcards" array of exactly ${count} concise, high-yield cards.`,
        'Each item must have "front" and "back".',
      ].join('\n');
  }
}

const MODE_SCHEMAS: Record<Mode, Record<string, unknown>> = {
  chat: {
    type: 'OBJECT',
    properties: {
      reply: { type: 'STRING' },
      isStudyTopic: { type: 'BOOLEAN' },
    },
    required: ['reply', 'isStudyTopic'],
  },
  quiz: {
    type: 'OBJECT',
    properties: {
      quiz: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            question: { type: 'STRING' },
            options: { type: 'ARRAY', items: { type: 'STRING' } },
            answerIndex: { type: 'INTEGER' },
            explanation: { type: 'STRING' },
          },
          required: ['question', 'options', 'answerIndex', 'explanation'],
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

interface Body {
  mode?: Mode;
  prompt: string;
  history?: { role: string; content: string; image?: ImagePayload }[];
  memory?: string;
  image?: ImagePayload;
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

function parseGeminiJson(raw: string): unknown {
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

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const body = (await req.json()) as Body;
  const { prompt, history = [], memory, image } = body;
  const mode: Mode = body.mode && body.mode in MODE_SCHEMAS ? body.mode : 'chat';
  const count =
    typeof body.count === 'number' && Number.isFinite(body.count)
      ? Math.min(25, Math.max(3, Math.round(body.count)))
      : 10;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return Response.json({ error: 'Missing GEMINI_API_KEY' }, { status: 500 });
  }

  const memoryNote = memory?.trim() ? `\n\nStudent context to remember:\n${memory.trim()}` : '';

  const historyContents = history.map((m) => {
    const parts: GeminiPart[] = [];
    if (m.image?.data && m.image?.mimeType) {
      parts.push({ inlineData: { data: m.image.data, mimeType: m.image.mimeType } });
    }
    parts.push({ text: m.content });
    return {
      role: m.role === 'assistant' || m.role === 'nino' ? 'model' : 'user',
      parts,
    };
  });

  const finalParts: GeminiPart[] = [];
  if (image?.data && image?.mimeType) {
    finalParts.push({ inlineData: { data: image.data, mimeType: image.mimeType } });
  }
  const userRequest = prompt?.trim() || (image ? "Explain what's in this image." : '');
  finalParts.push({
    text: `${getModeInstructions(mode, count)}${memoryNote}\n\nUser request: ${userRequest}`,
  });

  const contents = [
    ...historyContents,
    { role: 'user', parts: finalParts },
  ];

  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' +
    encodeURIComponent(apiKey);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: NINO_SYSTEM_PROMPT }] },
      contents,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: MODE_SCHEMAS[mode],
        maxOutputTokens: 8192,
      },
    }),
  });

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string };
  };

  if (!response.ok) {
    const apiError = data.error?.message ?? `HTTP ${response.status}`;
    return Response.json({ error: apiError }, { status: response.status });
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    return Response.json({ error: 'Empty response from Gemini.' }, { status: 502 });
  }

  try {
    return Response.json(parseGeminiJson(text));
  } catch {
    if (mode === 'chat') {
      const match = text.match(/"reply"\s*:\s*"([\s\S]*?)"\s*,\s*"isStudyTopic"\s*:\s*(true|false)/);
      if (match) {
        return Response.json({
          reply: match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'),
          isStudyTopic: match[2] === 'true',
        });
      }
      return Response.json({
        reply: text.replace(/\\n/g, '\n'),
        isStudyTopic: false,
      });
    }
    return Response.json({ error: 'Nino returned something unreadable. Try again.' }, { status: 502 });
  }
}