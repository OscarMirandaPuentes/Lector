# Roadmap

Status of each iteration. When one is finished, it is marked with [x] and anything pending is noted.

## Phase 1: Books (implemented, not yet tested on the phone)
- [x] 1.0 Agent rules (CLAUDE.md) and roadmap (this file).
- [x] 1.1 Base project: Expo SDK 58 + expo-router, light/dark theme, bottom bar with Scan, Library and Settings, `npm run check` script.
- [x] 1.2 APIs checked: Open Library answered for 3 real ISBNs (2 Spanish editions). Google Books without a key answered 429 (quota exhausted).
- [x] 1.3 Core logic with tests: ISBN, API lookup, SQLite database, export format and merge (36 tests).
- [x] 1.4 Scan screen: camera, automatic save with Undo, notices for duplicate, not a book, not found and no connection; field to type the ISBN; flashlight.
- [x] 1.5 Form to add a book manually.
- [x] 1.6 Library with search (ignores accents) and book detail (condition, notes, delete).
- [x] 1.7 Settings: export and import the collection as JSON.
- [x] 1.8 Quick volumes: the manual form copies author and publisher from the last manually added book and raises the volume number ("Chainsaw Man 3" becomes "Chainsaw Man 4").
- [x] 1.9 Cover photo with the camera, in the manual form and in any book's detail screen.

### Data coverage (checked on 2026-12-09)
- Volumes from Ivrea Argentina (ISBN 978-84, registered in Spain) and Panini Mexico (978-607) are not in Open Library, Google Books, the BNE, Spain's ISBN Agency or UPCitemdb. Quick manual entry (1.8 and 1.9) is used for them.

### Pending from Phase 1
- [ ] Test on a real Android phone with Expo Go (checklist in the README).
- [x] Check on the phone that the keyboard does not cover the "Type ISBN" field. No longer applies: since 2P the ISBN is typed in the search, at the top.
- [ ] Optional: create the Google Books key and put it in .env.
- [ ] Optional: custom icon and splash screen (today they are the Expo template's).

## Phase 2: All hobbies
Video games, anime, manga, books, series and movies, with status, progress and rating. Pause after each part to test it on the phone.

- [x] 2A English: interface, code and documentation in English, with a Spanish mirror in docs/es/.
- [x] 2B Data model and interface for all types: status, progress, rating (0 to 100), anime format, dates and ownership; Add tab with a type selector; filters in the Library. Anime films are grouped with anime. Manga is tracked per series; scanned volumes are still books. A local script converts the Obsidian journals (360 items) into an import file.
- [x] 2C Catalog search: TMDB (movies and series), IGDB (games) and AniList (anime and manga), with a screen for the keys and a warning for titles that are already in the library.
- [x] 2D Imports: Steam (official API), and matching the anime imported from Obsidian with AniList.

- [x] 2E Design: Collection as the first tab, with droplists and an optional view by category; Add asks for the category first and has one layout for all; scores as colored squares from 1 to 10; simpler detail screen; LF line endings.
- [x] 2F Views and groups: Collection as a list, as covers or by category, with the three droplists in one line; anime seasons grouped in one entry, following direct prequels and sequels, and new seasons join by themselves; only completed or dropped items can be scored, from the square beside the cover. Export version 3.
- [x] 2G Progress and achievements: a thin bar for what is in progress and a check for what is completed; Steam achievements, with the total in each game and the full list on demand. Export version 4.
- [x] 2H Groups by hand: choose items in the Collection, review the ones with a similar title, and name, edit or undo the group. It works for every type, one type per group. Scores over the covers.
- [x] 2I Game platforms: logos of Steam, PlayStation and Nintendo in the detail screen, to mark where each game was bought. Export version 5. New features are now documented by category, starting with [games](docs/features/games.md).
- [x] 2J Detail screen: the cover is the button to change it, with the camera or the gallery; the dates open the calendar of the phone; "I own it" is no longer shown, and the condition is available for every book and game.
- [x] 2K Home: new first tab with everything in progress as large cover cards, with one button to add an episode, type a page or complete; quick update of hours and achievements from Steam, and suggestions of games played recently.
- [x] 2L APK built on this computer, without uploading the code: `npm run apk:setup` installs the tools and `npm run apk` builds and signs.
- [x] 2M Games shared by the Steam family: the Steam import and the update of Home include the games played without buying them, with hours and achievements. Version 1.1.0.
- [x] 2N Detail header: the cover is the faded background, with the status as a round button and the score beside it.
- [x] 2O Home with a large card and rows, a floating button for Steam, and a Stats screen, which replaces the totals of Settings. Backlog replaces "No status". The detail screen no longer shows the condition, the other platform or the source, and Achievements is a simple button.
- [x] 2P One search for every category, with a preview before adding. The camera opens from a button of the search, books can also be searched by title, and starting something from the Backlog fills in its start date. Version 1.2.0.
- [x] 2T Order and cover of a group: items with a number in the title go in ascending order, the user can change the place of each one, and the group has its own cover, from an item, the camera or the gallery. Export version 6.
- [x] 2U Volumes of a manga: each volume is an item that joins its manga by itself, and counts under Manga. A list by number says which ones the user has ("12 of 16 volumes"), and volumes can be added by range, with their covers. Export version 7. See [manga](docs/features/manga.md).
- [x] 2V Years: choose a year and tap what was completed in it. A finish date can be only a year.
- [x] 2W Episodes of anime and series: a list with number, title and check, which sets the progress.
- [x] 2X Export to the phone: the exported collection can be saved in a folder of the phone, besides sharing it. Version 1.3.0.
- [x] 2Y Collection: a mark for each status and gray covers for what is paused or dropped, a page with every filter and the order, and a selection to delete or group several items. Version 1.4.0.
- [x] 2Z Physical copies: the format of each one (paperback, disc, Blu-ray...), asked before adding and marked by itself only in scanned books. It can be filtered, and several items can be marked at once. Export version 8. Version 1.4.1.
- [x] 2AA Xbox as a platform of a game, and the physical copy below the dates in every category.
- [x] 2AB Swipe sideways in the details to go to the next item, following the search, the filters, the order and the groups.
- [x] 2AC Up to date, a status for what is waiting for more episodes or chapters, and a list of seasons in the details of series and anime, to mark and score each one. Export version 9. Version 1.5.0.
- [x] 2AD Collection: a button to erase the search and another one to clear the filters, and the order by release year in both directions.
- [x] 2AE Skipped, a status for what is in the collection and will not be played, such as gachas and free games. Export version 10.
- [x] 2AF Physical copies one by one: with a format in the filters, a manga gives way to its volumes.
- [x] 2AG Stats: the years before the chart, with the same scale.
- [x] 2AH Photos of the volumes in a row, from the moment a manga is added. Version 1.6.0.
- [x] 2AI The systems of each platform (PS5, PS4, Switch, Game Pass...), on which ones a game is physical, and badges on the covers and in the rows that tell digital from physical. Export version 11.
- [x] 2AJ "Finished in" shows each season on its own, and the seasons of a series have their own finish date. Version 1.6.1.
- [ ] 2Q Year recap (after 2V, which gives it its data).
- [ ] 2R Activity history.
- [ ] 2S Repeats: each time something is replayed, reread or rewatched.

### Pending from 2B
- [ ] Test on the phone (items 8 and 9 of the README checklist).
- [x] Import the Obsidian file on the phone.

### Pending from 2C
- [x] Test TMDB, IGDB, Google Books and Steam with real keys from the computer.
- [ ] Test on the phone (item 10 of the README checklist).
- [x] TMDB key (free for non-commercial use; requires showing its logo and notice, and does not allow caching for more than 6 months).
- [x] Twitch developer app for IGDB (free for non-commercial use, 4 requests per second).
- [ ] Read AniList's terms: https://docs.anilist.co/guide/terms-of-use (the page could not be read automatically).

### Done from 2D
- [x] Import from Steam: new games, playtime and missing covers, with a review before saving. Tested with the real library.
- [x] Match anime with AniList, with a review before saving. In a test with the 76 titles, 57 matched by title alone.
- Dropped: Playnite and PlayStation imports, because they need a plugin with the account's login cookie; console games are added by hand. Anime and movie lists, because no service is in use.

### Pending from 2D
- [ ] Match the anime on the phone (item 11 of the README checklist).

### Pending from 2E
- [ ] Test on the phone (items 8, 9 and 12 of the README checklist).

### Pending from 2F
- [ ] Test on the phone (items 9, 12, 13 and 14 of the README checklist).
- [ ] Match the anime with AniList first: only matched anime can be grouped.

### Pending from 2G
- [ ] Test on the phone with the real Steam key (items 15 and 16 of the README checklist). The computer test used a simulated account. The service that gives the totals (IPlayerService/GetAchievementsProgress) is not officially documented; if it fails, opening the list of a game still gives its total.

### Pending from 2H
- [ ] Test on the phone (items 17 and 18 of the README checklist).
- [ ] Choose how to handle OVAs, specials and film sagas (ideas given to the user).

### Pending from 2I
- [ ] Test on the phone (item 19 of the README checklist).

### Pending from 2J
- [ ] Test on the phone (item 20 of the README checklist).

### Pending from 2K
- [x] Test the Steam update and its suggestions with the real account.
- [ ] Test the rest on the phone (items 21 and 22 of the README checklist).

### Pending from 2L
- [x] Install Java and the Android tools, and build the first APK (40 MB).
- [ ] Back up the signing key (`local/android/`).
- [x] Install the APK and use it on the phone.
- [ ] Install a new version over the old one and check that the data stays (item 24 of the README checklist).
- [x] Measure the next build: version 1.3.0 took 8.8 minutes. The first two took 27.5 and 28.9; since then the `android` folder is kept and Gradle has 4 GB instead of 2.

Build times of the APK, in minutes. `npm run apk` says the time at the end; add a row for each new version.

| Version | Date | Minutes | Android folder |
|---|---|---|---|
| 1.0.0 | 2026-12-29 | 27.5 | from zero |
| 1.1.0 | 2026-12-29 | 28.9 | from zero |
| 1.2.0 | 2026-12-29 | 11.1 | kept |
| 1.3.0 | 2026-12-30 | 8.8 | kept |
| 1.4.0 | 2026-12-30 | 9.2 | kept |
| 1.4.1 | 2026-12-30 | 10.4 | kept |
| 1.5.0 | 2026-12-30 | 7.3 | kept |

### Pending from 2M
- [ ] Test on the phone (item 25 of the README checklist).

### Pending from 2N
- [ ] Test on the phone (item 26 of the README checklist).
- [x] Decide with the user which fields of the detail screen to hide or move (done in 2O).

### Pending from 2O
- [ ] Test on the phone (items 21, 23 and 27 to 29 of the README checklist).

### Pending from 2P
- [ ] Test on the phone (items 1, 4, 8, 10 and 30 to 33 of the README checklist).

### Pending from 2T
- [ ] Test on the phone (items 34 and 35 of the README checklist).

### Pending from 2U
- [ ] Test on the phone (items 36 to 38 of the README checklist).

### Pending from 2V
- [ ] Test on the phone (items 40 and 41 of the README checklist).

### Pending from 2W
- [ ] Test on the phone (item 39 of the README checklist).
- [ ] Read the terms of Kitsu (its documentation could not be read automatically).

### Pending from 2X
- [ ] Test on the phone (item 42 of the README checklist).

### Pending from 2Y
- [ ] Test on the phone (items 12, 17, 18 and 43 to 45 of the README checklist). The computer test cannot show the gray covers of Android.

### Pending from 2Z
- [ ] Test on the phone (items 46 to 48 of the README checklist).

### Pending from 2AA
- [ ] Test on the phone (items 19 and 49 of the README checklist).

### Pending from 2AB
- [ ] Test on the phone (item 50 of the README checklist). The computer cannot test the gesture.

### Pending from 2AC
- [ ] Test on the phone (items 22 and 51 to 53 of the README checklist).

### Pending from 2AD to 2AH
- [ ] Test on the phone (items 54 to 58 of the README checklist). The camera of 2AH could not be tested on the computer.

### Pending from 2AI and 2AJ
- [ ] Test on the phone (items 59 to 63 of the README checklist).
- [ ] The games marked before only say PlayStation, Nintendo or Xbox: their systems have to be chosen, several at once from the Collection.

### Episodes and volumes in the catalogs (checked on 2026-12-30)
The study behind 2U and 2W.
- Series: TMDB has everything. The details give the seasons with their number of episodes and the last and next episode; each season gives its episodes with number, title, date, duration and image. It is one request per season.
- Anime: AniList gives the total of episodes, and for something on air, the number and date of the next one. The titles come from streaming sites and are not complete: of the 50 most popular TV anime, 33 have all of them, 11 some and 6 none.
- Titles of anime: Kitsu knows the ids of AniList and has the titles of each season. Of the 50 most popular anime, it has all 50, and 49 with the same number of episodes. Some have no titles (Horimiya) or not all of them. This is the source that 2W uses, because the titles of AniList are often from another season.
- Manga: AniList gives the total of volumes and chapters, but only when the manga has ended: 49 of the 50 most popular ended ones have volumes, and none of the 50 most popular ongoing ones. Dimension W has 16 volumes and 116 chapters. There is no list of volumes.
- Books: Google Books and Open Library answer for one volume, with its number in the title ("Dimension W, Vol. 2", "DIMENSION W 10"). They do not say how many there are.
- Others: Kitsu gives the same totals as AniList for Dimension W. MangaDex gives the last volume (29 for Vinland Saga) and the AniList id, but it did not find Dimension W and does not allow using its images directly. Jikan (MyAnimeList) did not answer in two attempts.
- Covers of volumes: a search by title and author in Google Books and Open Library, keeping only the exact name. It found all 16 of Dimension W, 32 of 34 of Attack on Titan and 24 of 37 of Vagabond.

### Next
- [ ] Document the new features of the other categories, one file per category in docs/features/ (to be defined with the user).

## Phase 3: Google Drive
- Backup and sync with a visible file `Lector/collection.json` (drive.file scope).
- Merge by id using updated_at and respecting deleted_at (reuses src/lib/sync/merge.ts).
- Also upload the covers taken with the camera: today they are local files and the JSON only stores their path.
- Requires a development build of the app (free on Android): Google sign-in does not work in Expo Go.

## Phase 4: Web / Windows
- The same app exported to web as a PWA installable on Windows.
- On web, expo-sqlite needs extra configuration (wasm and COOP/COEP headers); it is feasible because all data access goes through src/lib/db/.
- The ISBN is entered with the keyboard or a USB reader (the search of the Add tab already supports it).

## Ideas
- A row in Home with what is up to date and has new episodes.
- Export to Obsidian: one Markdown note per item, with properties.
- Game barcodes with UPCitemdb (trial plan, about 100 lookups per day).
- Wish list.
- Loans.
- Market prices (PriceCharting, paid).
