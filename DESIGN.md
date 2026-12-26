---
name: Tark
description: One quiet navy interface with a serif reading voice, shared by every page outside the exam hall.
colors:
  canvas: "#050b1a"
  well: "#041228"
  panel: "#071630"
  raised: "#0a2148"
  ink: "#f4ecd8"
  ink-2: "#b5c1d1"
  ink-3: "#8fa2bd"
  gold: "#e0d0ab"
  on-gold: "#071630"
  cyan: "#6cc9d8"
  teal: "#0194a8"
  iris: "#b7a8f0"
  good: "#34d399"
  bad: "#f87171"
  warn: "#fbbf24"
  line: "rgba(224, 208, 171, 0.13)"
  line-strong: "rgba(224, 208, 171, 0.28)"
  scrim: "rgb(0 0 0 / 24%)"
typography:
  hero: { fontFamily: '"Newsreader", Georgia, serif', fontSize: "72px", fontWeight: 500, lineHeight: 1.0 }
  page-title: { fontFamily: '"Newsreader", Georgia, serif', fontSize: "36px", fontWeight: 500, lineHeight: 1.25 }
  page-title-phone: { fontFamily: '"Newsreader", Georgia, serif', fontSize: "28px", fontWeight: 500, lineHeight: 1.25 }
  article-title: { fontFamily: '"Newsreader", Georgia, serif', fontSize: "clamp(28px, 3.3vw, 38px)", fontWeight: 500 }
  article-title-phone: { fontFamily: '"Newsreader", Georgia, serif', fontSize: "30px", fontWeight: 500 }
  card-title: { fontFamily: '"Newsreader", Georgia, serif', fontSize: "21px", fontWeight: 500 }
  reading: { fontFamily: '"Newsreader", Georgia, serif', fontSize: "18px", fontWeight: 400, lineHeight: 1.65 }
  section-title: { fontFamily: '"Bricolage Grotesque", system-ui, sans-serif', fontSize: "18px", fontWeight: 600 }
  body: { fontFamily: '"Bricolage Grotesque", system-ui, sans-serif', fontSize: "14px", fontWeight: 400, lineHeight: 1.6 }
  ui: { fontFamily: '"Bricolage Grotesque", system-ui, sans-serif', fontSize: "13px", fontWeight: 500, lineHeight: 1.54 }
  note: { fontFamily: '"Bricolage Grotesque", system-ui, sans-serif', fontSize: "12px", fontWeight: 400 }
rounded:
  control: "6px"
  panel: "8px"
spacing:
  gutter-phone: "16px"
  gutter: "32px"
  section: "40px"
components:
  button-primary: { backgroundColor: "{colors.gold}", textColor: "{colors.on-gold}", rounded: "{rounded.control}" }
  button-primary-hover: { backgroundColor: "{colors.ink}", textColor: "{colors.on-gold}" }
  panel: { backgroundColor: "{colors.panel}", textColor: "{colors.ink}", rounded: "{rounded.panel}" }
---

# Design System: Tark

## Overview

Tark is a study desk: dark, quiet, and set in type that is comfortable to read for hours. Every page uses the same parts in the same places, so moving between them feels like turning a page, not changing apps.

Two places keep their own look on purpose. The **exam hall** (`src/components/exam/`) copies a real paper and answer sheet. The **Earth Systems globe** is a full-screen instrument. Nothing here applies inside them, and changes to shared tokens must not reach them.

The kit lives in `src/components/ui/index.tsx`. Tokens live in `@theme` in `src/index.css`. Reach for those before writing a class string or a hex value.

## Colors

- **Gold** marks the one main action on a view, the current place, and a chosen option. If two things on a page are gold and filled, one of them is wrong.
- **Cyan** is for links and information.
- **Good, bad and warn** report results and problems. They never decorate.
- **Ink, ink-2, ink-3** run from strongest to quietest. All three pass 4.5:1 on every ground.
- Grounds go canvas, well, panel, raised, from back to front.

## Typography

- **Newsreader** is the reading voice: page titles, headlines, questions, passages.
- **Bricolage Grotesque** is everything else: controls, section titles, labels, figures.
- **There is no monospaced role.** Figures that must line up use `tabular-nums`. `scripts/tests/ui-consistency.test.ts` fails if a mono font appears outside the exam hall.
- Sentence case everywhere. No labels in capitals, no small heading above a heading.
- Nothing is smaller than 12px.

## Layout

- Pages sit in `max-w-5xl` and start with `PageHeader`: title, one sentence, at most one line of facts, and the page's action.
- Sections start with `SectionHeading`. Gaps between sections are about 40px.
- Use `Panel` for a group that belongs together. Do not put panels inside panels.
- Lists are rows divided by hairlines, not stacks of cards.

## Navigation

The dock stays on the left on a computer. It opens on hover or focus, can be pinned open, and can be moved to the top. A phone has a short header and a bar with the four most used pages and More.

Each tab inside a page has its own address, so Back and shared links work.

## Phones

Phones are designed for, not shrunk to.

- Anything you tap is at least 44px in reach. Small controls grow an invisible target (`TOUCH_AREA`, or `.tap` for text links).
- Fields use 16px text, so the browser does not zoom in.
- A page's action sits beside its title. When there are two, they share a row under it (`actionsBelow`).
- Filters wait behind a button (`SearchFilters`), so results are on the first screen.
- The main action of a task stays above the page bar, in reach of a thumb: starting a test, checking an answer, going to the next question.
- Dialogs rise from the bottom and keep their buttons in view.
- Respect `env(safe-area-inset-bottom)` on anything fixed to the bottom.

## Motion

150 to 250ms, `ease-out-quint`, and only to explain a change. Pages fade and rise a few pixels (`.page-enter`). `prefers-reduced-motion` turns it all off.

## Words

Say what a thing does, in the words a student would use. No codes, no slogans, no numbers we did not measure. If a figure is an average from past papers and not the reader's own, say so. Never show a quotation or a past question that we do not hold a source for.

## Do's and Don'ts

- **Do** keep one icon family (Lucide), and pair an icon with a label unless the meaning is universal.
- **Do** show a real loading, empty and failed state for everything that is fetched.
- **Do** keep the visible gold focus outline, and native links and form controls.
- **Don't** use gradients on text or buttons, frosted glass, glows, or coloured stripes down the side of a card.
- **Don't** add a second style of button, tab, chip or dialog. Extend the kit.
