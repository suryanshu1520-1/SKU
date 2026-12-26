---
type: object
status: verified 2026-12-26
universe: live
---

# Object: Arena UI (`Arena.tsx`, `Autopsy.tsx`, State Persistence)

## 1. What It Is
The high-stakes examination interface comprising the timed quiz player, question navigation grid, live timer, submission barrier, and the autopsy review dashboard.

## 2. Why This Shape
- **Amnesia Prevention**: Quiz and autopsy states are backed by `localStorage` so switching navigation tabs or accidentally reloading does not erase candidate progress.
- **Sterile Focus**: High-contrast, minimal distraction aesthetic tailored for intense analytical examination conditions.

## 3. Shape & Citations
- **Arena Component**: [`src/components/Arena.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/Arena.tsx), [`src/components/arena/ArenaLobby.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/arena/ArenaLobby.tsx), [`src/components/arena/DrillScreen.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/arena/DrillScreen.tsx), [`src/components/arena/QuestionNavigator.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/arena/QuestionNavigator.tsx), [`src/components/arena/AnswerOption.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/arena/AnswerOption.tsx), [`src/components/arena/useArenaSession.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/arena/useArenaSession.ts) *(rebuilt via `claude/project-thread-iu05lp` / `0c2b2f2`, replacing `QuestionBody.tsx`, `QuestionHeader.tsx`, `QuestionPalette.tsx`, `ReviewControls.tsx`, `TimerStrip.tsx`, and `TrainingSetup.tsx`)*
- **Unified Shell & Design Kit**: [`src/components/ui/index.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/ui/index.tsx), [`src/components/shell/Dock.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/shell/Dock.tsx), [`src/components/shell/TopBar.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/shell/TopBar.tsx), [`src/components/shell/TabBar.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/shell/TabBar.tsx), [`src/lib/routes.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/lib/routes.ts), [`src/lib/navItems.ts`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/lib/navItems.ts), [`src/styles/fonts.css`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/styles/fonts.css), and [`src/styles/exam-hall-fonts.css`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/styles/exam-hall-fonts.css) *(self-hosted fonts under `public/fonts/`; replaces `AnimatedNavIcon.tsx` and `VerticalNavRail.tsx`)*
- **Autopsy Component**: [`src/components/Autopsy.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/Autopsy.tsx)
- **App Controller**: [`src/App.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/App.tsx)

## 4. Connected To
- **Consumes**: `static_questions`, `pyq_prelims` (from `/api/questions` or `/api/training-questions`).
- **Produces**: Submissions to `/api/submit-quiz`.

## 5. If You Change This
- **Hits**: [`src/App.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/App.tsx), [`src/components/Autopsy.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/Autopsy.tsx).
- **Does not hit**: Backend database schema or cron workers.

## 6. Surfaces
- **Written by**: Candidate interaction in browser.
- **Read by**: Candidate in browser.

## 7. See
- Source: [`src/components/Arena.tsx`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/src/components/Arena.tsx)
- Doc: [`docs/architecture.md`](file:///c:/Users/bentn/OneDrive/Desktop/SKU/docs/architecture.md)
