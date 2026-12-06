# Project: NinoStudyHub
- **Stack:** Vite, React, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `react-markdown`.
- **Visual Design (Clean Minimalist + Nino Accents):**
  - Default clean light/white workspace (`#ffffff` canvas, `#f8fafc` sidebar, subtle `#e2e8f0` borders) with a bottom-right dark-mode toggle.
  - Nino Nakano rose-pink (`#ec4899`) and soft lavender (`#c084fc`) accents for active states, avatars, and badges.
- **Character Persona (Nino Nakano):** Confident, sharp-tongued tsundere tutor who acts bossy when you slack off, explains concepts clearly with practical shortcuts, and gets flustered when praised.
- **Layout Architecture (Single-Stream Chat + Inline Widgets):**
  - **Left Sidebar (collapsible on desktop, slide-over drawer on mobile):** Nino avatar + toggle button, `New chat`, `Search chats`, `Notes`, `Memory`, and grouped chat history (`Today`).
  - **Top Bar:** Character badge (`Nino ▾`).
  - **Empty State:** Centered circular Nino portrait (`/assets/idle.png`), tsundere prompt headline (*"What do you want to learn? Don't make me wait."*), and a rounded pill input bar (`Ask anything`) with an attachment icon and send button.
  - **Inline Study Widgets in Assistant Replies:** Every study response renders:
    1. Clean markdown explanation (with math/code formatting).
    2. **Interactive Explainer Slide Card:** Visual diagram/slide stage with a rounded square Nino sprite (`explaining`/`proud`) in the bottom-right corner, centered Play/Pause button using `window.speechSynthesis`, and slide controls.
    3. **Inline Quiz Card:** `Question X of Y` with full-width `A`, `B`, `C`, `D` option rows and instant grading.
    4. **Inline Flashcard Card:** `Card X of Y` with progress bar, flip interaction (`Click or press Space to flip`), `Show answer` button, and collapsible `All X cards` list.