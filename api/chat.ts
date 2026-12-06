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

const STUDY_INSTRUCTION = `Respond with ONLY valid JSON (no markdown fences) with exactly this shape:
{
  "reply": "Nino's tsundere explanation in markdown (use **bold**, bullets, \`code\` and $math$ where useful)",
  "slides": [ { "title": "Slide heading", "visualType": "flow" | "list" | "compare" | "formula", "points": ["short point", "..."], "narration": "What Nino says aloud for this slide, in character", "expression": "idle" | "thinking" | "explaining" | "proud" } ],
  "quiz": [ { "question": "...", "options": ["A text", "B text", "C text", "D text"], "answerIndex": 0, "explanation": "In-character Nino explanation" } ],
  "flashcards": [ { "front": "...", "back": "..." } ]
}
Requirements: 4-6 slides, exactly 5 quiz questions each with exactly 4 options, exactly 8 flashcards. Options must not include letter prefixes.`;

interface Body {
  prompt: string;
  history?: { role: string; content: string }[];
  memory?: string;
}

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const { prompt, history = [], memory } = (await req.json()) as Body;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return Response.json({ error: 'Missing GEMINI_API_KEY' }, { status: 500 });
  }

  const memoryNote = memory?.trim() ? `\n\nThings to remember about the user:\n${memory.trim()}` : '';
  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: `${STUDY_INSTRUCTION}${memoryNote}\n\nUser request: ${prompt}` }] },
  ];

  // Route AQ. keys to Vertex AI Express and AIza keys to Google AI Studio
  const endpoint = apiKey.startsWith('AQ.')
    ? `https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent?key=${apiKey}`
    : `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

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
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    return Response.json(JSON.parse(cleaned));
  } catch {
    return Response.json({ reply: text, slides: [], quiz: [], flashcards: [] });
  }
}