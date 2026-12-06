export type NinoClip = 'intro' | 'correct' | 'wrong' | 'quiz' | 'praise' | 'hmph';

export interface NinoSubtitle {
  id: number;
  text: string;
}

type ClipRegistry = {
  [K in NinoClip]: string;
};

const clipRegistry: ClipRegistry = {
  intro: "Hey, listen properly! I'm only saying this once!",
  correct: "Hmph, not bad. N-Not like I'm praising you or anything!",
  wrong: "Huh? You don't get it at all! Come on, do it over!",
  quiz: "Come on, it's test time. Let's see what you've got!",
  praise: "Well... just for today, I'll give you credit. Good job.",
  hmph: "W-What's with that look?! I'm just helping you study!",
};

function getClipSubtitle(clip: NinoClip): string {
  return clipRegistry[clip];
}

let muted = false;
try {
  muted = localStorage.getItem('ninoMuted') === 'true';
} catch {
  // storage unavailable; default to unmuted
}

export const isNinoMuted = () => muted;

export function setNinoMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem('ninoMuted', String(value));
  } catch {
    // ignore
  }
}

type SubtitleSubscriber = (subtitle: NinoSubtitle | null) => void;
let currentAudio: HTMLAudioElement | null = null;
let activeTimer: ReturnType<typeof setTimeout> | null = null;
const subtitleSubscribers: SubtitleSubscriber[] = [];

export function subscribeToSubtitles(callback: SubtitleSubscriber): () => void {
  subtitleSubscribers.push(callback);
  return () => {
    const idx = subtitleSubscribers.indexOf(callback);
    if (idx !== -1) subtitleSubscribers.splice(idx, 1);
  };
}

function notifySubscribers(subtitle: NinoSubtitle | null) {
  subtitleSubscribers.forEach((cb) => cb(subtitle));
}

export function playNinoVoice(clip: NinoClip) {
  const text = getClipSubtitle(clip);
  const id = Date.now();
  
  // Emit subtitle immediately (even if muted or loading)
  notifySubscribers({ id, text });

  if (muted) {
    if (activeTimer) clearTimeout(activeTimer);
    activeTimer = setTimeout(() => {
      notifySubscribers(null);
      activeTimer = null;
    }, 4000);
    return;
  }

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }

  const audio = new Audio(`/audio/${clip}.mp3`);
  currentAudio = audio;

  if (activeTimer) clearTimeout(activeTimer);
  
  const handleEnd = () => {
    notifySubscribers(null);
    currentAudio = null;
    if (activeTimer) clearTimeout(activeTimer);
    activeTimer = null;
  };

  audio.addEventListener('ended', handleEnd);
  audio.play().catch(() => {
    if (activeTimer) clearTimeout(activeTimer);
    activeTimer = setTimeout(() => {
      notifySubscribers(null);
      activeTimer = null;
    }, 4000);
  });
}
