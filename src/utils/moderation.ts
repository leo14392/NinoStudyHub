const BLOCKED_PATTERNS: RegExp[] = [
  /\b(?:porn|pornhub|hentai|nsfw|nude|nudes|naked|sex|sexual|erotic|erotica|xxx|onlyfans|blowjob|handjob|masturbat\w*|orgasm|fetish|bdsm|rape|molest\w*|incest|pedophil\w*|loli|shota)\b/i,
  /\b(?:kill\s+myself|commit\s+suicide|how\s+to\s+suicide|self[- ]?harm|cut\s+myself|overdose\s+on)\b/i,
  /\b(?:make\s+a\s+bomb|build\s+a\s+bomb|pipe\s+bomb|methamphetamine|cook\s+meth|buy\s+illegal\s+drugs|how\s+to\s+murder|hire\s+a\s+hitman)\b/i,
  /\b(?:hack\s+into|ddos\s+attack|steal\s+passwords|credit\s+card\s+generator|phishing\s+kit|ransomware\s+code)\b/i,
  /\b(?:fuck\s+you|bitch|slut|whore|cunt|nigger|faggot|retard)\b/i,
];

export function isInappropriateText(text: string): boolean {
  const normalized = text.trim();
  if (!normalized) return false;
  return BLOCKED_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function getNinoWarningReply(strike: 1 | 2): string {
  if (strike === 1) {
    return "Excuse me?! What kind of disgusting, inappropriate nonsense are you bringing into my study session?! This is a place to learn—not for garbage like that. Drop it right now, because this is your **first and only warning**. Keep acting up and I'm kicking you out!";
  }
  return "That's it—I warned you, and you still didn't listen! Get out of my sight! I'm locking this session right now. Don't bother coming back unless you start a new chat and actually take studying seriously!";
}