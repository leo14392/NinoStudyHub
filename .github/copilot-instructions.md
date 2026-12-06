# Project: NinoStudyHub
- **Stack:** Vite, React, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `react-markdown`.
- **Theme (Nino Nakano):** Dark-mode first (`#0f172a` slate base) with vibrant rose-pink (`#ec4899`) primary accents, soft lavender (`#c084fc`) secondary highlights, and frosted glass panels (`bg-slate-900/80 backdrop-blur-md border-pink-500/20`).
- **Character Persona:** Nino Nakano — confident, sharp-tongued tsundere tutor who acts annoyed when you slack off ("Don't make me repeat this twice!"), yet explains concepts clearly, gives practical shortcuts, and secretly praises your progress.
- **Mobile-First Architecture:**
  - Use `h-dvh` so mobile keyboards and browser bars never clip the chat input.
  - Mobile (< 768px): Top compact Nino status header (avatar + expression badge + tsundere one-liner), slide-over drawer for Chat History & Saved Notes, and a bottom navigation bar (`Chat`, `Quiz`, `Video`).
  - Desktop (>= 768px): 3-column layout (collapsible sidebar, center workspace, right character stage).
- **Persistence:** Store `chats`, `notes`, and `quizzes` in `localStorage`.
