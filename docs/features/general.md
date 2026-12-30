# Every category: features

New features that work the same for every category: what each one is for, its rules and what is pending. The ones of a single category have their own file, such as [games](games.md) and [manga](manga.md). [ROADMAP.md](../../ROADMAP.md) says in which iteration each one was made. Spanish mirror: [docs/es/features/general.md](../es/features/general.md).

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
- The items completed each year cover the last 8 years. The ones without a finish date cannot be counted. The screen says how many they are, and Assign years gives them one (see section 7).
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

## 7. Years

**Goal.** Say in which year something was finished, even long ago and without remembering the day, and for many items at once.

**Status.** Implemented (iteration 2V), not yet tested on the phone.

**Rules**
- A finish date can be only a year, such as 2014. The app never invents a day.
- Stats > Assign years: the user chooses a year, taps the covers of what they finished in it, and saves them together. Undo is there until the next choice.
- It shows the completed items without a finish date. The ones released closest to that year go first, and the ones without a release year go last. What was released or started after that year is hidden, and the screen says how many they are.
- What already has that year appears at the top. Tapping one opens its details, and so does holding any cover.
- In the details, Finished asks for only the year or the exact date.
- When something is added as Completed, the preview offers its year.
- The year is the first time. Repeats will have their own iteration.
- The volumes of a manga are left out: the manga has the year.

**Data**
- Nothing new is stored: `finishedAt` also accepts four digits (export version 7). The rules are in `src/lib/years.ts`.

**Pending**
- [ ] Test on the phone (items 40 and 41 of the README checklist).

## 8. Episodes

**Goal.** Know exactly which was the last episode watched, in an anime or a series.

**Status.** Implemented (iteration 2W), not yet tested on the phone.

**Rules**
- Episodes, in the details of an anime or a series, is a list with only the number, the title and a check. There are no covers or other data.
- The check is the progress of the item. Tapping episode 5 marks 1 to 5, and tapping a marked one leaves it and the next ones without a check. That is why single episodes cannot be skipped.
- It does not change the status: completing something is still a decision of the user.
- Series are divided by season, without the specials. The list opens at the first episode that is not watched.
- Without titles, the list has only the numbers, up to the total of the item. Without a total, the user types it in the details.
- The list is saved on the phone, so it also works without a connection. A complete anime is not requested again. The rest is requested when its list is opened, after 1 day for an anime and 7 for a series.

**Data**
- `episodes`: the saved list (migration 8). It comes from the catalogs, so it is not exported and does not count as a change of the item. It is deleted when the data of the catalog is refreshed.
- The titles of a series come from TMDB, and the ones of an anime from Kitsu, which knows the ids of AniList. Only that id is sent. The rules are in `src/lib/episodes.ts`.

**Pending**
- [ ] Test on the phone (item 39 of the README checklist).
- [ ] Read the terms of Kitsu: its documentation could not be read automatically.
- Some anime have no titles, or not all of them.

## 9. Export to the phone

**Goal.** Keep a backup of the collection in the phone, without going through another app.

**Status.** Implemented (iteration 2X), not yet tested on the phone.

**Rules**
- Settings > Export collection asks what to do with the file: Save to phone or Share.
- Save to phone opens the folder picker of Android, starting in Documents. The user chooses the folder each time, and the screen says where the file was saved.
- Android does not let an app use the main Downloads folder or the top of the storage. Any other folder works, also a new one created from the picker.
- Nothing is replaced: if there is already a file with the same name, Android adds a number to the new one.
- Closing the picker does nothing. If the file cannot be written, it is deleted, so an incomplete file never looks like a backup.
- Import collection reads the file from the same folder.

**Data**
- The same JSON for both options, with the date of the phone in its name. Cover photos do not travel in it. The code is in `src/lib/export-file.ts`.

**Pending**
- [ ] Test on the phone (item 42 of the README checklist).

## 10. Status marks

**Goal.** See the status of anything at a glance in the Collection, above all in the Covers view, where there is no text.

**Status.** Implemented (iteration 2Y), not yet tested on the phone.

**Rules**
- Each item has one mark, always in the same place: its score or, without one, the icon of its status in a neutral square. The colors stay only for the scores.
- In progress is a play icon, planned a bookmark, paused an hourglass, dropped a cross, and completed without a score a check. The status button of the details uses the same icons.
- The covers of what is paused or dropped are gray, also with a score.
- The Backlog has no mark: most of the games are there, and a mark in all of them would say nothing. A group whose items have different statuses has none either.
- In a list row, the check of something completed appears only once: in the square or, if the score takes that place, beside the progress.
- Assign years shows no marks, because everything there is completed.

**Data**
- Nothing new is stored. The marks are in `src/components/status-badge.tsx`, and `isSetAside` in `src/lib/tracking.ts` says which covers are gray.

**Pending**
- [ ] Test on the phone (item 43 of the README checklist).

## 11. Filters and order of the Collection

**Goal.** Find any part of the collection, such as the paused games of Steam or what was finished in 2014.

**Status.** Implemented (iteration 2Y), not yet tested on the phone.

**Rules**
- The button beside the search opens the page of filters. It takes the place of the add button, which repeated the Add tab. With filters in use, it has the accent color and says how many kinds there are.
- The page has: order, category, status, score, platform of the games, physical copy, decade of release, year it was finished and missing data. It only offers the categories, formats, decades and years that exist in the collection.
- Several options of the same filter add up: Paused and Dropped shows both. Different filters narrow the list: Games and Paused shows only paused games.
- The button at the bottom says how many items there will be. Going back without tapping it changes nothing. Clear removes the filters and keeps the order.
- The three droplists of the Collection are still there for one category or one status. With several, they say how many: "2 statuses".
- Not rated is what is completed or dropped without a score. Completed without a date is what Assign years also offers.
- Without games among the categories, the platforms are hidden and their filter is removed. The same happens with the formats that the chosen categories cannot have.
- The volumes of a manga appear when their manga passes the filters. The other groups show only the items that pass.
- A group is ordered by its own title, its average score and its latest dates. What has no score or no year goes last.
- The filters last while the app is open. The order is remembered.

**Data**
- Nothing new is stored in the items. The rules are in `src/lib/filters.ts`, the page in `src/app/filters.tsx`, and the order is kept on the phone (`src/lib/db/preferences.ts`).

**Pending**
- [ ] Test on the phone (item 44 of the README checklist).

## 12. Select and delete several items

**Goal.** Delete many items at once, and group them or mark their physical copies from the same place.

**Status.** Implemented (iteration 2Y), not yet tested on the phone.

**Rules**
- The check button in the title bar, or holding an item, starts the selection. The title says how many are chosen.
- All chooses everything on the screen, so it follows the search and the filters. Tapping it again leaves it out.
- What was chosen stays chosen when the search or the filters change. The question before deleting says how many of them are not on the screen.
- Choosing a group chooses the items that it shows. With a filter, the hidden ones are not touched.
- Group works as before, and it is only available for items of the same category, or a manga with books.
- Physical marks the format of all of them (section 13).
- Undo, after deleting or marking, is there until the next selection or until the user leaves the tab. If one of the deleted items was added again meanwhile, nothing is restored.

**Data**
- Nothing new is stored: items are deleted like before, with `deletedAt`. `softDeleteItems` and `restoreItems` are in `src/lib/db/items.ts`, and the text of the question in `src/lib/selection.ts`.

**Pending**
- [ ] Test on the phone (item 45 of the README checklist).

## 13. Physical copies

**Goal.** Know what is on the shelf and in which format, such as the movies on Blu-ray or the games on a cartridge.

**Status.** Implemented (iteration 2Z), not yet tested on the phone.

**Rules**
- Each category has its formats. Books and volumes: Printed, Paperback and Hardcover. Games: Disc and Cartridge. Movies, series and anime: DVD, Blu-ray and 4K.
- An item can have several. Without any, it is not physical.
- Printed is a book whose kind of cover is unknown. Choosing Paperback or Hardcover replaces it.
- Only a scanned book is marked by itself, as Printed, because the barcode does not say more. If no catalog has the scanned book, its form opens with Printed chosen.
- For everything else the app asks: in the preview before adding and in the manual form, with nothing chosen. Books found by title or by typing their ISBN are asked too. The imports from Steam never mark a copy.
- Something with a physical copy is owned. Removing its last format leaves it as owned, because it can be digital.
- A manga has no format of its own: it is physical if one of its volumes is. "Volumes I have" asks what the new volumes are, and proposes the format of the last one.
- The format is changed in the details. In the list it goes with the other facts ("Movie · Blu-ray · 1979"), and the covers do not show it.
- In a selection, Physical offers the formats that all the chosen items can have. Only what the user changes is saved: a format that only some of them have stays. Printed never replaces a cover that is already known.
- The page of filters has Any format, each format of the collection and Not physical.

**Data**
- `physical`: a list, always in the same order (migration 9, export version 8). The rules are in `src/lib/physical.ts`.
- Migration 9 and the import of files up to version 7 mark the owned books with an ISBN as Printed. The app never stored how a book was added, so a book added by title from Google Books, which also has an ISBN, is marked too.

**Pending**
- [ ] Test on the phone (items 46 to 48 of the README checklist).
