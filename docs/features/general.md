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

## 2. Home

**Goal.** Continue with one tap, and see what could be next.

**Status.** Implemented (iteration 2O), not yet tested on the phone.

**Rules**
- The last item changed is a large card with its faded cover, its progress and one button in words: "+1 episode", "Update page" or "Complete".
- Below it there are three rows that scroll sideways. Continue: the rest in progress. Up next: up to 15 planned items, the newest first. Played recently: games of the last two weeks that are not in progress. An empty row is not shown.
- Start puts an item in progress and makes it the large card. A game that is in Played recently is not repeated in Up next.
- The order only changes when the screen is opened, or when the user taps Start or Complete.
- The round button in the lower right corner updates the games from Steam (see [games](games.md)). It is shown only if the Steam key and profile are saved.

**Data**
- Nothing new is stored. The rules are in `src/lib/home.ts`.

**Pending**
- [ ] Test on the phone (items 21, 23 and 27 of the README checklist).

## 3. Stats

**Goal.** See the numbers of the collection in one place. They were in Settings before.

**Status.** Implemented (iteration 2O), not yet tested on the phone.

**Rules**
- It opens from the chart button in the title bar of Home.
- Each category shows how many items are completed and how much was played, watched or read. A completed item without progress counts as finished.
- The items completed each year cover the last 8 years. The ones without a finish date cannot be counted, and the screen says how many they are.
- The scores are the ones that the app shows: only completed or dropped items.

**Data**
- Nothing new is stored. The calculations are in `src/lib/stats.ts`.

**Pending**
- [ ] Test on the phone (item 28 of the README checklist).

## 4. Backlog

**Goal.** Give a name to what is in the collection without a decision yet.

**Status.** Implemented (iteration 2O), not yet tested on the phone.

**Rules**
- It replaces "No status". Everything added without choosing a status goes to the Backlog, also from Steam or from a barcode.
- Planned is different: it is what the user wants to start soon, and it appears in Up next.
- Moving something from the Backlog to In progress fills in its start date with today, the same as from Planned (since iteration 2P). Moving it to Completed fills in no date, because it may have happened long ago.
- A group whose items have different statuses shows none.

**Data**
- It is stored as an empty status, so what had no status before is already in the Backlog and the export does not change.

**Pending**
- [ ] Test on the phone (items 29 and 32 of the README checklist).

## 5. One search for every category

**Goal.** Find anything from one field, and never add the wrong thing by accident.

**Status.** Implemented (iteration 2P), not yet tested on the phone.

**Rules**
- The Add tab starts in All categories. It searches when the user submits, or when they change the category after a search.
- What is already in the collection goes first. Then there is one section per category with three results, and "Show all" opens the rest.
- All the catalogs are asked at the same time. If one fails, its message appears at the end and the rest are still shown.
- Books are searched by title in Google Books if there is a key, and otherwise in Open Library. An ISBN only looks for that book, and if it is already in the collection nothing is requested.
- In All categories, the Japanese animation of TMDB is hidden when AniList found anime, because it would be the same title twice. It still appears when the category is Series or Movies.
- Tapping a result opens a preview, and nothing is saved until the user taps Add. The status starts in the Backlog. A game also asks for its platforms.
- A result that is already in the collection has a check, and tapping it opens its details. If only the title is the same, such as a game imported from Steam, the preview warns about it and the button says "Add anyway".
- The barcode button opens the camera. A scanned book is saved at once, with Undo.

**Data**
- Nothing new is stored. The search is in `src/lib/search-all.ts`, and what happens when a result is added is in `src/lib/catalog.ts`.

**Pending**
- [ ] Test on the phone (items 1, 4, 8, 10, 30, 31 and 33 of the README checklist).
- [ ] Open Library answers with works, not editions: a book added from there by title has no ISBN, and scanning it later adds it again.

## 6. Order and cover of a group

**Goal.** See a saga or a collection in the right order, with the cover that represents it.

**Status.** Implemented (iteration 2T), not yet tested on the phone.

**Rules**
- Items with a number in the title go in ascending order: "Vol. 2" before "Vol. 10", and "Rocky II" before "Rocky III". One title without a number counts as the first one.
- If two items have the same number, or more than one has none, the order is by release year and then by title, as before.
- A film saga also follows its numbers: Star Wars Episode IV goes after Episode III.
- Change order shows the place of each item, and tapping it opens the list of places. The change is saved at once.
- After the user changes the order, an item that joins the group goes last. Sort automatically goes back to the automatic order.
- Change cover offers the camera, the gallery or the cover of an item of the group. Without a choice, the cover is the one of the first item that has one.
- An item that leaves the group forgets its place and the cover of the group.

**Data**
- `groupOrder` and `groupCoverUrl`, stored in every item of the group (migration 6, export version 6). The rules are in `src/lib/groups.ts`, and the numbers of the titles in `src/lib/text.ts`.
- Cover photos do not travel inside the export, like the ones of the items.

**Pending**
- [ ] Test on the phone (items 34 and 35 of the README checklist).
