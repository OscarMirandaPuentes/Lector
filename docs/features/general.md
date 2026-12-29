# Every category: features

New features that work the same for every category: what each one is for, its rules and what is pending. The ones of a single category have their own file, such as [games](games.md). [ROADMAP.md](../../ROADMAP.md) says in which iteration each one was made. Spanish mirror: [docs/es/features/general.md](../es/features/general.md).

Each feature has: goal, status, rules, data and pending. A feature is only built after the user approves it.

## 1. Header of the detail screen

**Goal.** Recognize an item at a glance, with its status and its score always in the same place.

**Status.** Implemented (iteration 2N), not yet tested on the phone.

**Rules**
- The cover is the background of the top of the screen and fades into the color of the theme. Without a cover, that space is shorter and plain.
- Below it, centered: title, original title, authors, facts and ISBN.
- The status is a round button with an icon per status. Tapping it opens the menu to change it.
- The score square is beside the status, only for completed or dropped items. Without a score, it is a dotted square.
- The round button at the top right changes the cover, with the camera or the gallery.
- When the title goes under the bar, the bar becomes solid and shows the title.

**Data**
- Nothing new is stored. `largeCoverUrl` in `src/lib/covers.ts` asks each catalog for the larger version of the cover. If it cannot be loaded, the stored cover stays.
- The background is in `src/components/cover-backdrop.tsx`, the bar in `src/components/detail-bar.tsx` and the status in `src/components/status-pill.tsx`.

**Pending**
- [ ] Test on the phone (item 26 of the README checklist).
- [ ] Decide with the user which fields to hide or move to simplify the rest of the screen.
