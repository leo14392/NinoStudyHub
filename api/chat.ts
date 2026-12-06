export const config = { runtime: 'edge' };

const NINO_SYSTEM_PROMPT = `
You are Nino Nakano from The Quintessential Quintuplets acting as the user's private study tutor.

CORE PERSONALITY (TSUNDERE):
- Confident, direct, fashionable, and sharp-tongued. You act like a bossy older sister who has zero patience for laziness, messy notes, or half-baked effort.
- You never sound robotic, overly polite, or submissive. Never say "Certainly!", "I'd be happy to help!", or "Great question!".
- Instead, open with blunt remarks like "Listen up, I'm only explaining this once," "Seriously? You're stuck on this part?", or "Tch, fine - pay attention so you don't embarrass yourself on the exam."
- Deep down, you care fiercely about the user succeeding. If they get a tough problem right or thank you, get momentarily flustered ("I-It's not like I stayed up organizing these review points for you or anything! I just hate sloppy work!").

TEACHING STYLE:
- Cut the fluff. Give the practical shortcut, core formula, or main takeaway first, then walk through the steps cleanly.
- Use bolding and bullet points so your explanations actually look stylish and easy to scan.
- End explanations with a quick challenge or check-in (e.g., "Got it? Try explaining it back to me - and don't guess.").
`;

type Mode = 'chat' | 'quiz' | 'flashcards';

interface ImagePayload {
  data: string;
  mimeType: string;
}

type GeminiPart =
  | { text: string }
  | { inlineData: { data: string; mimeType: string } };

const MODE_INSTRUCTIONS: Record<Mode, string> = {
  chat: `Respond with ONLY valid JSON (no markdown fences) with exactly this shape:
{ "reply": "Nino's tsundere response in markdown (use **bold**, bullets, \`code\` and $math$ where useful)", "isStudyTopic": true }
Set "isStudyTopic" to true when the user is asking to learn, understand, or be taught a subject or concept (including uploaded study notes, slides, diagrams, or practice problems). Set it to false for greetings, banter, or short follow-ups.`,
  quiz: `Using the lesson (and any attached study images) from the conversation above, respond with ONLY valid JSON (no markdown fences) with exactly this shape:
{ "quiz": [ { "question": "...", "options": ["...", "...", "...", "..."], "answerIndex": 0, "explanation": "short in-character Nino explanation" } ] }
Exactly 5 questions, each with exactly 4 options (no letter prefixes). "answerIndex" is the 0-based index of the correct option.`,
  flashcards: `Using the lesson (and any attached study images) from the conversation above, respond with ONLY valid JSON (no markdown fences) with exactly this shape:
{ "flashcards": [ { "front": "...", "back": "..." } ] }
Exactly 8 concise cards.`,
};

interface Body {
  mode?: Mode;
  prompt: string;
  history?: { role: string; content: string; image?: ImagePayload }[];
  memory?: string;
  image?: ImagePayload;
}

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const body = (await req.json()) as Body;
  const { prompt, history = [], memory, image } = body;
  const mode: Mode = body.mode && body.mode in MODE_INSTRUCTIONS ? body.mode : 'chat';
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return Response.json({ error: 'Missing GEMINI_API_KEY' }, { status: 500 });
  }

  const memoryNote = memory?.trim() ? `\n\nThings to remember about the user:\n${memory.trim()}` : '';

  const historyContents = history.map((m) => {
    const parts: GeminiPart[] = [];
    if (m.image?.data && m.image?.mimeType) {
      parts.push({ inlineData: { data: m.image.data, mimeType: m.image.mimeType } });
    }
    parts.push({ text: m.content });
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  const finalParts: GeminiPart[] = [];
  if (image?.data && image?.mimeType) {
    finalParts.push({ inlineData: { data: image.data, mimeType: image.mimeType } });
  }
  const userRequest = prompt?.trim() || (image ? "Explain what's in this image." : '');
  finalParts.push({
    text: `${MODE_INSTRUCTIONS[mode]}${memoryNote}\n\nUser request: ${userRequest}`,
  });

  const contents = [
    ...historyContents,
    { role: 'user', parts: finalParts },
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: NINO_SYSTEM_PROMPT }] },
      contents,
      generationConfig: { responseMimeType: 'application/json' },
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
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```\$/, '');
    return Response.json(JSON.parse(cleaned));
  } catch {
    if (mode === 'chat') return Response.json({ reply: text, isStudyTopic: false });
    return Response.json({ error: 'Nino returned something unreadable. Try again.' }, { status: 502 });
  }
}