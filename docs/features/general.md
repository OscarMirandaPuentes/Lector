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
- The score square is beside the status, only for completed, up to date or dropped items. Without a score, it is a dotted square.
- The round button at the top right changes the cover, with the camera or the gallery.
- When the title goes under the bar, the bar becomes solid and shows the title.
- The fields go in the same order in every category: progress, seasons, platforms, dates, physical copy and notes. Each one appears only where it makes sense.

**Data**
- Nothing new is stored. `largeCoverUrl` in `src/lib/covers.ts` asks each catalog for the larger version of the cover. If it cannot be loaded, the stored cover stays.
- The background is in `src/components/cover-backdrop.tsx`, the bar in `src/components/detail-bar.tsx` and the status in `src/components/status-pill.tsx`. The details are in `src/components/item-detail.tsx`, and the screen that shows them in `src/app/item/[id].tsx` (section 14).

**Pending**
- [ ] Test on the phone (item 26 of the README checklist).

## 2. Home

**Goal.** Continue with one tap, and see what could be next.

**Status.** Implemented (iteration 2O), not yet tested on the phone.

**Rules**
- The last item changed is a large card with its faded cover, its progress and one button in words: "+1 episode", "Update page" or "Complete".
- Below it there are three rows that scroll sideways. Continue: the rest in progress. Up next: up to 15 planned items, the newest first. Played recently: games of the last two weeks that are not in progress. An empty row is not shown.
- When a series reaches its last episode, its button asks if it is Completed or Up to date (section 15), because the app does not know if there will be another season.
- A skipped game (section 17) is never offered, even if it was played recently.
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
- The items completed each year cover the last 8 years. What was completed before is right below, in rows of 8 years with the same scale (since iteration 2AG). A row without items is not shown. The ones without a finish date cannot be counted. The screen says how many they are, and Assign years gives them one (see section 7).
- What is up to date is not counted as completed, because it has not ended.
- What is skipped is not in the totals, so it does not lower what is completed. The first line says how many there are. The hours played still count.
- The scores are the ones that the app shows: only completed, up to date or dropped items. A series can show the average of its seasons (section 16).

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
- The preview of a manga also has "Add with my volumes" (see [manga](manga.md)).
- The X inside the field erases the text. The results stay until the next search.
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
- Series are divided by season, without the specials. The list opens at the first episode that is not watched or, from the list of seasons (section 16), at the season that was tapped.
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
- In progress is a play icon, up to date a clock, planned a bookmark, paused an hourglass, dropped a cross, skipped a skip icon, and completed without a score a check. The status button of the details uses the same icons.
- The covers of what is paused, dropped or skipped are gray, also with a score.
- The Backlog has no mark: most of the games are there, and a mark in all of them would say nothing. A group whose items have different statuses has none either.
- In a list row, the check of something completed appears only once: in the square or, if the score takes that place, beside the progress.
- The games also have badges with their platforms, in the opposite corner ([games](games.md#1-platforms)).
- Assign years shows no marks and no badges, because everything there is completed.

**Data**
- Nothing new is stored. The marks are in `src/components/status-badge.tsx`, and `isSetAside` in `src/lib/tracking.ts` says which covers are gray.

**Pending**
- [ ] Test on the phone (item 43 of the README checklist).

## 11. Filters and order of the Collection

**Goal.** Find any part of the collection, such as the paused games of Steam or what was finished in 2014.

**Status.** Implemented (iteration 2Y), not yet tested on the phone.

**Rules**
- The button beside the search opens the page of filters. It takes the place of the add button, which repeated the Add tab. With filters in use, it has the accent color and says how many kinds there are. Its second half, an X, removes them all without opening the page.
- The X inside the search erases its text (both since iteration 2AD).
- The page has: order, category, status, score, platform of the games, physical copy, decade of release, year it was finished and missing data. It only offers the categories, formats, decades and years that exist in the collection.
- Several options of the same filter add up: Paused and Dropped shows both. Different filters narrow the list: Games and Paused shows only paused games.
- The button at the bottom says how many items there will be. Going back without tapping it changes nothing. Clear removes the filters and keeps the order.
- The three droplists of the Collection are still there for one category or one status. With several, they say how many: "2 statuses".
- Not rated is what is completed, up to date or dropped without a score. Completed without a date is what Assign years also offers.
- With a year in "Finished in", nothing is grouped (since iteration 2AJ): each season, film or volume finished in that year is one entry, and the title counts them. A series gives way to its seasons that have a date in that year, with "S3" on the cover, the score of the season and Completed as their status. If only the series has a date, it is one entry. Dates are set in the list of seasons (section 16).
- With a year and a physical format, the rules of the shelf decide which volumes are shown (section 13).
- Without games among the categories, the platforms are hidden and their filter is removed. The same happens with the formats that the chosen categories cannot have.
- The volumes of a manga appear when their manga passes the filters, and with a physical format they take its place (section 13). The other groups show only the items that pass.
- A group is ordered by its own title, its average score and its latest dates. What has no score or no year goes last. The release year can go from the newest or from the oldest: a group uses its last year in the first case, and its first year in the second.
- The filters last while the app is open. The order is remembered.

**Data**
- Nothing new is stored in the items. The rules are in `src/lib/filters.ts`, the page in `src/app/filters.tsx`, and the order is kept on the phone (`src/lib/db/preferences.ts`).

**Pending**
- [ ] Test on the phone (items 44, 62 and 63 of the README checklist).
- Stats still counts items in its chart of each year, so a series is one there, in the year of its own finish date.

## 12. Select and delete several items

**Goal.** Delete many items at once, and group them or mark their physical copies from the same place.

**Status.** Implemented (iteration 2Y), not yet tested on the phone.

**Rules**
- The check button in the title bar, or holding an item, starts the selection. The title says how many are chosen.
- All chooses everything on the screen, so it follows the search and the filters. Tapping it again leaves it out.
- What was chosen stays chosen when the search or the filters change. The question before deleting says how many of them are not on the screen.
- Choosing a group chooses the items that it shows. With a filter, the hidden ones are not touched.
- Group works as before, and it is only available for items of the same category, or a manga with books.
- Physical marks the format of all of them (section 13). If all of them are games, the button is Platforms ([games](games.md#1-platforms)). Games cannot be marked together with other categories.
- Choosing a season that is listed on its own chooses its whole series, and the question before deleting says so.
- Undo, after deleting or marking, is there until the next selection or until the user leaves the tab. If one of the deleted items was added again meanwhile, nothing is restored.

**Data**
- Nothing new is stored: items are deleted like before, with `deletedAt`. `softDeleteItems` and `restoreItems` are in `src/lib/db/items.ts`, and the text of the question in `src/lib/selection.ts`.

**Pending**
- [ ] Test on the phone (item 45 of the README checklist).

## 13. Physical copies

**Goal.** Know what is on the shelf and in which format, such as the movies on Blu-ray or the games on a cartridge.

**Status.** Implemented (iteration 2Z), not yet tested on the phone.

**Rules**
- Each category has its formats. Books and volumes: Printed, Paperback and Hardcover. Games: Disc and Cartridge, which follow from the platforms where the copy is physical ([games](games.md#1-platforms)). Movies, series and anime: DVD, Blu-ray and 4K.
- An item can have several. Without any, it is not physical.
- Printed is a book whose kind of cover is unknown. Choosing Paperback or Hardcover replaces it.
- Only a scanned book is marked by itself, as Printed, because the barcode does not say more. If no catalog has the scanned book, its form opens with Printed chosen.
- For everything else the app asks: in the preview before adding and in the manual form, with nothing chosen. Books found by title or by typing their ISBN are asked too. The imports from Steam never mark a copy.
- Something with a physical copy is owned. Removing its last format leaves it as owned, because it can be digital.
- A manga has no format of its own: it is physical if one of its volumes is. "Volumes I have" asks what the new volumes are, and proposes the format of the last one.
- The format is changed in the details, always right below the dates (since iteration 2AA). In a manga, that place has the button of its volumes. In the list it goes with the other facts ("Movie · Blu-ray · 1979"), and the covers do not show it, except in the badges of the games.
- In a selection, Physical offers the formats that all the chosen items can have. Only what the user changes is saved: a format that only some of them have stays. Printed never replaces a cover that is already known.
- The page of filters has Any format, each format of the collection and Not physical.
- With a format chosen, the Collection shows the shelf: each copy is one entry, and nothing is grouped (since iteration 2AF). A manga gives way to the volumes that have that format, one by one and in order. They count as manga, and the status, score, year and other filters look at their manga, because it has that data. The format, the missing cover and, if it has one, the finish date are the ones of each volume.
- Searching for the manga finds all its copies, and searching for one volume finds only that one. Choosing one in a selection never touches the manga.

**Data**
- `physical`: a list, always in the same order (migration 9, export version 8). The rules are in `src/lib/physical.ts`.
- Migration 9 and the import of files up to version 7 mark the owned books with an ISBN as Printed. The app never stored how a book was added, so a book added by title from Google Books, which also has an ISBN, is marked too.

**Pending**
- [ ] Test on the phone (items 46 to 49 of the README checklist).

## 14. Swipe between items

**Goal.** Go from one item to the next without returning to the list.

**Status.** Implemented (iteration 2AB), not yet tested on the phone.

**Rules**
- In the details, swiping sideways goes to the next or the previous item of the list that it was opened from.
- From Collection, the list is what was on the screen, with its search, filters and order. It goes through each item of a group, in the order of the group, and then continues with the next entry. The volumes of a manga are skipped: only the manga appears. With a physical format in the filters it is the opposite: each volume is there, without the manga.
- From a group, it goes through all its items, also the volumes. From "Volumes I have", through the volumes of that manga.
- From Home, it goes through the row that was tapped. The large card goes with Continue.
- Add, the scanner and Assign years open one item, without a swipe.
- The list does not change while the details are open: something that leaves a filter because of a change is still there when the user swipes back.
- Swiping closes the keyboard, and that saves what was being typed.

**Data**
- Nothing is stored: `openItem` (`src/components/open-item.ts`) keeps the list in memory. If Android closes the app in the background, only the open item comes back. The order comes from `sequenceOf` in `src/lib/groups.ts`.
- Only the page on the screen and the ones beside it are drawn. Only the one on the screen asks the catalogs.

**Pending**
- [ ] Test on the phone (item 50 of the README checklist).

## 15. Up to date

**Goal.** Say that the user has seen everything that is out and more is coming, such as House of the Dragon before its fourth season. It is not Planned, Paused or Completed.

**Status.** Implemented (iteration 2AC), not yet tested on the phone.

**Rules**
- It is a status for series, anime and manga. Books, games and movies are finished once they are released, so they do not have it.
- It can be scored, its cover is not gray, and it is not in Home. Stats does not count it as completed.
- Choosing it in a series sets the progress to the last episode that is out. In an anime or a manga the progress stays, because their total can include what is not out yet.
- It fills in no dates.
- In the list it says "Up to date" and the number of episodes. When the catalog adds a season, the total grows and the progress bar comes back, which shows that there is something new. The status does not change by itself.
- A group whose items are completed or up to date is up to date. If one of the others is planned, it is in progress.

**Data**
- The status `up_to_date` (export version 9). The rules are in `src/lib/tracking.ts`, and the question of Home in `src/components/finish-dialog.tsx`.
- The total of a series is updated every 5 months, or when the user corrects it, so the bar can take that long to come back. The list of seasons is newer, because it is requested again after 7 days, and marking a new season there also updates the total.

**Pending**
- [ ] Test on the phone (items 51 and 52 of the README checklist).

## 16. Seasons

**Goal.** Mark the progress by season and score each one, with the same list for series and anime.

**Status.** Implemented (iteration 2AC), not yet tested on the phone.

**Rules**
- The list is in the details, below the progress. Each row has the name of the season, its year, its episodes and its buttons.
- A finished season also has a calendar, to choose when: only the year or an exact date (since iteration 2AJ). The row then says "finished 2026". In a series the date belongs to the season, and in an anime it is the one of its item. The app never fills in the date of a season of a series, because marking it does not say when it was watched.
- A season that is not finished has a circle to mark it as watched. A finished one has its score, or a dotted square to choose it. A season that is not out has no button.
- A series is one item, and its list comes from TMDB, without the specials. Marking a season also marks the ones before it, like in Episodes. Tapping its name opens Episodes at that season.
- In an anime, each season is an item of its group, so marking one completes only that one, and the score is its own. Tapping its name opens its details. The open season has the accent color. The list also has the films and specials of the group.
- Marking the seasons of a series never changes its status: only the user knows if it has ended.
- The score of a series is the average of its seasons, unless the user chooses one. In its menu, "Average" goes back to the average.
- The seasons of a dropped series can be scored if they were started.
- While a season is on air, marking it goes only until the last episode that is out.
- With more than six rows, the list shows five of them and "Show all".
- A series added by hand, or without the TMDB key, has no list.

**Data**
- `seasonRatings`: the ratings of the seasons of a series, from 0 to 100 (migration 10, export version 9).
- `seasonFinishes`: when each season of a series was finished, as a date or only a year (migration 11, export version 11). The date of the whole series is still `finishedAt`.
- `seasons`: a copy of the seasons of TMDB. Like the episodes, it is not exported, does not count as a change of the item, is requested again after 7 days and is deleted when the data of the catalog is refreshed.
- The rules are in `src/lib/seasons.ts` and the list in `src/components/season-list.tsx`.

**Pending**
- [ ] Test on the phone (items 51 to 53 and 63 of the README checklist).
- TMDB does not list the fourth season of House of the Dragon yet (checked on 2026-12-30), so the app cannot show it.

## 17. Skipped

**Goal.** Keep in the collection what the user has and will not play, such as gachas, games as a service or free games of Steam, without mixing it with the Backlog.

**Status.** Implemented (iteration 2AE), not yet tested on the phone.

**Rules**
- It is a status for every category. It is not Dropped, which is something that was started and left.
- It has no score, and it fills in no dates. The hours and achievements stay, and Steam still updates them.
- It stays in the Collection, with a gray cover, and the Status filter finds it. Home never offers it, and Stats leaves it out of the totals.
- A skipped item inside a group does not count for the status or the progress of the group, unless everything in it is skipped.
- The app never marks anything as Skipped by itself.

**Data**
- The status `skipped` (export version 10). The rules are in `src/lib/tracking.ts` and `src/lib/groups.ts`.

**Pending**
- [ ] Test on the phone (item 56 of the README checklist).
- The status is changed one item at a time: the selection of the Collection cannot do it yet.
