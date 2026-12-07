# Nino Study Tutor

An interactive AI study companion featuring Nino Nakano (*The Quintessential Quintuplets*), built with React, TypeScript, Vite, Tailwind CSS, and Google Gemini. Upload PDF modules, paste notes or screenshots, generate quizzes and flashcards, and export clean PDF reviewers.

## Features

- **In-Character AI Tutoring:** Powered by Google Gemini (`gemini-3.5-flash-lite`) via a Vercel Edge endpoint (`api/chat.ts`), delivering structured lesson breakdowns, guided practice checks, and targeted follow-up explanations.
- **PDF & Image Study Support:** Extract and analyze multi-page PDF handouts or attach and paste screenshots directly into the chat composer.
- **Interactive Quizzes & Flashcards:** Generate structured Multiple Choice, True/False, and Identification quizzes with automatic mistake reviews, alongside interactive flip-card decks.
- **Notes & Direct PDF Export:** Save formatted lessons, quizzes, and flashcards to local notes, or download chatter-free study reviewers directly as `.pdf` files via `jsPDF`.
- **Math & Code Rendering:** Renders inline and display LaTeX equations with `remark-math` and `rehype-katex`, plus formatted code blocks for technical subjects.
- **Focus & Personalization:** Includes character voice lines with live subtitles, a built-in Pomodoro timer, persistent student memory, custom Nino wallpapers with adjustable opacity, and a dark/light theme toggle using the View Transitions API.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS v4, Lucide React
- **Markdown & Math:** `react-markdown`, `remark-math`, `rehype-katex`
- **PDF & Media:** `jspdf`, client-side PDF text extraction, and image compression
- **Backend / AI:** Vercel Edge Runtime (`api/chat.ts`) + Google Gemini API (`gemini-3.5-flash-lite`)

## Project Structure

```text
├── api/
│   └── chat.ts                  # Vercel Edge Function for Gemini chat, quiz & flashcard generation
├── public/
│   └── wallpapers/              # Preset Nino background wallpapers & audio assets
└── src/
    ├── components/
    │   ├── FlashcardCard.tsx    # Interactive flip-card deck viewer
    │   ├── NinoAvatar.tsx       # Character avatar component
    │   ├── PomodoroTimer.tsx    # Header focus timer
    │   ├── QuizCard.tsx         # Interactive MCQ, True/False & Identification quiz player
    │   ├── SubtitleOverlay.tsx  # Voice line subtitle banner
    │   └── ThinkingBubble.tsx   # Loading indicator
    ├── lib/
    │   └── api.ts               # Client wrappers for /api/chat
    ├── types/
    │   └── study.ts             # Shared TypeScript interfaces
    ├── utils/
    │   ├── compressImage.ts     # Client-side image resizing & compression
    │   ├── exportStudy.ts       # Chatter stripping, reviewer formatting & jsPDF export
    │   ├── extractPdf.ts        # Client-side PDF text extractor
    │   ├── moderation.ts        # Session warning & content guardrails
    │   └── ninoAudio.ts         # Voice line playback & mute state
    ├── App.tsx                  # Main chat interface, sidebar (Chats, Notes, Memory) & state
    └── index.css                # Tailwind CSS v4 theme palette & view transition styles
