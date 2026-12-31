# Lector: project rules

App to track hobbies: books, video games, anime, manga, series and movies. Everything is added from one search, by hand or, for books, by scanning the barcode; ROADMAP.md says what is implemented.
Stack: Expo SDK 58 (React Native) + TypeScript + expo-router + expo-sqlite. Test platform: Android with Expo Go, and an APK built on this computer.

## Language
The user is practicing English, so this project works in English.
- Respond to the user only in English.
- If a prompt is not in English, do not act on it: ask the user to write it again in English, and help with vocabulary if needed.
- When a prompt has a notable English mistake, end the reply with one short correction. Ignore small typos.
- Interface text, code, comments, documentation and commits are in English.
- The documentation has a Spanish mirror in docs/es/: README.md, ROADMAP.md, features/ and CLAUDE.es.md (this file). Any change to one of these documents updates its mirror in the same task. The English version is the authoritative one.
- docs/features/ has one file per category (today, games.md and manga.md), plus general.md for what every category shares, with its new features: goal, status, rules, data and pending. A change to a feature updates its file.
- AGENTS.md comes from Expo and has no mirror.

## Interface
- Never use emojis: not in the interface, text, code, comments, commits or documentation.
- Icons: only Ionicons in the "-outline" variant from @expo/vector-icons, through the src/components/ui/icon.tsx component (its type only accepts "-outline" names). Size 24 in the tab bar, 20 inside screens, 36 in the square options of a dialog and 11 in the badges of the platforms (IconSize in the theme). No decorative icons: each icon stands for an action or a state. Icon-only buttons have an accessibilityLabel. The only exception to Ionicons is the platform logos (src/components/platform-picker.tsx), SVG files of a single shape in assets/images/platforms/ that take the color of the theme.
- Simple, elegant design: system typography, neutral palette with a single accent color (plus the green, amber and red of the scores), no illustrations, minimal or no shadows. The only gradients are the fade of a cover into the background (src/components/cover-backdrop.tsx) and the shade behind the buttons over it (src/components/detail-bar.tsx). Only native navigation animations are used, except for the icon of the floating button, which turns while it works.
- All colors and spacing come from src/constants/theme.ts (light and dark theme following the system, via src/hooks/use-theme.ts). Hardcoding colors in components is forbidden.
- Main navigation: bottom tab bar (expo-router Tabs) with an icon and a short label. The order is Home, Collection, Add, Settings, and the app opens on Home. No hamburger menu. The only floating button is the one of Home that updates from Steam (FloatingButton), and it is shown only if the Steam key is saved. Stats opens from the title bar of Home. Secondary actions go inside the screen as rows or text buttons.
- Reuse the components in src/components/ui/ (AppText, TextButton, IconButton, ListRow, Banner, TextField, SavedField, Select, Chips, DateField, Dialog, ScoreBadge, ProgressLine, ColumnChart, FloatingButton) before creating others. Choices from a list always use Select, the droplist; to choose several at once, Chips. Two or three actions to choose from, such as the origin of a cover, go in a Dialog as squares with an icon (DialogOptions). Dates always use DateField, which opens the calendar of the phone (@react-native-community/datetimepicker) and does not allow future dates. The finish date uses FinishField (src/components/finish-field.tsx), which also accepts only a year. A search field always has onClear, the X that erases its text.
- Each item has one mark (ItemMark in src/components/status-badge.tsx): its score or, without one, the icon of its status in a neutral square. The Backlog has none. Only the scores have colors. The covers of what is paused, dropped or skipped are gray (isSetAside, the muted prop of ItemCover). The badges of a game (src/lib/badges.ts, src/components/platform-badges.tsx) go in the opposite corner: an outline is digital, and a solid one with a box is physical.
- The details of an item are in src/components/item-detail.tsx, one page of the sideways list of src/app/item/[id].tsx. They are only opened with openItem (src/components/open-item.ts), which takes the list to swipe through; without one there is no swipe. Only the page on the screen (isActive) uses the network or changes the status bar. The physical copy always goes right below the dates.
- Short, direct interface text. Touch areas of at least 44 px.

## Performance
- Few dependencies: prefer Expo modules. Justify any new library before adding it. Install with `npx expo install` (from bash, development ones with `npx expo install package -- --dev`).
- Lists use FlatList with fixed row heights (getItemLayout). The Collection has three views: list, covers and categories (src/lib/categories.ts). The chosen view and order are kept in src/lib/db/preferences.ts. The Collection reads all the items once and filters them in memory (src/lib/filters.ts); only the search reads the database again. Covers use expo-image with disk cache, as small thumbnails. Only a cover used as a background asks for its larger version (largeCoverUrl in src/lib/covers.ts).
- Home shows the last item changed as a large card with its faded cover (src/components/hero-card.tsx). Below it, rows that scroll sideways, with cards of a fixed size (src/components/cover-row.tsx): Continue (the rest in progress), Up next (planned) and Played recently. The order only changes when the screen is opened, never while the user is tapping.
- The camera is mounted only while its screen is visible: the scanner (src/app/scan.tsx), which opens with the barcode button of the search, and the photos of the volumes (src/app/volume-photos/[id].tsx). Both ask for the permission with src/components/camera-permission.tsx.
- Check the local database first and the API second. Every network call has an 8 s timeout and is never retried in a loop.

## Data and architecture (ready for sync)
- Structure: routes in src/app/, components in src/components/, logic in src/lib/. Logic does not import components; screens call src/lib/.
- SQLite is only used through src/lib/db/. No screen writes SQL.
- Every item has a UUID id (expo-crypto), created_at, updated_at (ISO 8601 in UTC) and deleted_at (soft delete). Rows are never physically deleted, and every change updates updated_at. The only exception is Settings > Delete all data (eraseAllItems), so a backup can be imported again.
- The schema changes through numbered migrations in src/lib/db/migrations.ts (PRAGMA user_version). An applied migration is never edited.
- Tracking rules (status, progress, rating, dates) are in src/lib/tracking.ts. Progress is stored in pages, chapters, episodes or, for games, minutes. Rating is stored from 0 to 100 and shown as a whole score from 1 to 10 (scoreOf). Only completed, up to date or dropped items can be scored (canScore); in any other status the score is hidden but kept. The rating to show is always ratingOf, which gives the average of the seasons to a series without its own. finishedAt is a date or only a year ("2014", isFinishDate): a day is never invented. How status and progress look in one line is decided by summarizeTracking and drawn by src/components/tracking-line.tsx. Moving something to In progress from the Backlog or from Planned fills in its start date with today, also when it is added with that status (withStatus). "up_to_date" is for what has more to come after everything that is out: only series, anime and manga offer it (statusChoices), and it is not completed. "skipped" is for what the user has and will not play: every type offers it, it cannot be scored, and it stays out of Home, of the totals of Stats and of the status of its group (withoutSkipped). An empty status is the Backlog: everything added without a status goes there. It is stored as null and never guessed. A group whose items have different statuses is "mixed" and shows none.
- Home rules (the button of each item, the order, what is up next and the games suggested) are in src/lib/home.ts. The numbers of Stats are in src/lib/stats.ts, and what the Years screen offers in src/lib/years.ts.
- Changes that a screen shows at once are saved with useItemSaver, which uses the single queue of src/lib/db/save-queue.ts. A screen that reads items right after a change waits for pendingSaves first.
- A game is one item even if it was bought on several platforms: "platforms" has its systems (PS5, Switch, Game Pass) or, while the system is unknown, the brand alone (Steam, PlayStation, Nintendo, Xbox), and "platform" is a text for the rest, typed only in the manual form. "physicalPlatforms" says on which of them the copy is physical, and the "physical" of a game follows from it: the three only change together, with the functions of src/lib/platforms.ts (docs/features/games.md). A game with a mark is always owned, except with only Game Pass.
- "physical" is the list of formats that the user has on the shelf (src/lib/physical.ts, docs/features/general.md). Only a scanned book is marked by itself ("print"); everything else is asked and never guessed, and imports never mark it. A format also sets "owned". A manga has none of its own: its volumes do.
- "owned" is stored and exported, but the interface does not show it since iteration 2J. It is kept for a possible wish list. The same happens with "condition" since iteration 2O.
- Anime films are anime items with the "movie" format. Manga is tracked per series.
- The volumes of a manga are books in its group, with their number in "volume" (src/lib/volumes.ts, docs/features/manga.md). They appear and count under Manga: in the Collection, filterItems shows them when their manga passes the filters, and with a physical format chosen (showsCopies) each one takes the place of its manga and listEntries groups nothing; the search of Add finds them with followSeries; and splitVolumes takes them out of the counts. "volume" is only filled in inside a group. The total of the manga is volumesTotal. Everything new is saved with saveInSeries, which finds the group and fills in a volume that was marked by hand.
- Episodes (src/lib/episodes.ts) are only a number and a title. What was watched is the progress of the item, never a mark per episode. The list is a copy of the catalog in the column "episodes": it is not exported and does not touch updated_at.
- Seasons (src/lib/seasons.ts, src/components/season-list.tsx): one list for two kinds of data, which are never converted into each other. A series is one item, with its seasons in the column "seasons" (a copy of TMDB with the rules of "episodes") and their ratings and finish dates in "seasonRatings" and "seasonFinishes", which are exported. The seasons of an anime are the items of its group. Marking a season of a series only moves its progress, never its status or its date. With a year in "Finished in", the Collection groups nothing (splitsGroups) and each season finished in it is an entry (ListedItem): it shares the id of its series, so a list uses the key of the entry.
- The Collection has one selection for every action on several items (src/components/selection-bar.tsx, src/lib/selection.ts). Deleting several items always asks first and offers Undo (softDeleteItems, restoreItems).
- Two active items never share a barcode or, except for books, the same type, source and source id.
- The export JSON (src/lib/sync/format.ts) is the sync format and carries schemaVersion. If it changes, the version goes up and older versions are still accepted. Collection merging is in src/lib/sync/merge.ts.
- Catalog search is in src/lib/catalog.ts, with one parser per source in src/lib/lookup/: TMDB (movies, series), IGDB (games), AniList (anime, manga) and, for books, Google Books or Open Library. Kitsu only gives the titles of anime episodes, from the AniList id. It only searches when the user submits or changes the category, never on each key press.
- The Add tab has one search for every category (src/lib/search-all.ts, src/components/catalog-search.tsx). It shows the collection first and then one section per category, with one request per catalog. A catalog that fails does not hide the rest.
- A search result is never saved with one tap: it opens a preview (src/components/add-preview.tsx) where the user chooses the status and adds it. A scanned book is saved at once with Undo, because an ISBN is exact.
- Imports from stores are in src/lib/import/. planImport decides the changes and the user confirms them before they are saved. They only add playtime, Steam achievements, the Steam app id, the Steam mark and missing covers to known items, and never touch status, rating or notes.
- Games played through Steam Families without buying them also come from Steam (include_family_licenses in src/lib/import/steam.ts). They get no Steam mark, because the marks say where a game was bought: "platform" says "Steam Family". Steam rejects them in the quick achievement totals, so fetchSharedCounts asks for them one by one.
- Titles are only matched when they are equal without symbols, capitals and accents (titleKey), never by similarity: "Hades" is not "Hades II".
- The only import without a review is the Steam update of Home (src/lib/import/steam-refresh.ts). It only changes the hours and achievements of games already linked to Steam. Games played recently are suggested, and their status only changes when the user taps Start.
- Steam achievements (src/lib/import/steam-achievements.ts): the totals are stored in the item and come with the Steam import. The list of one game is requested when it is opened and is not stored; it also updates the total. steamAppId links a game from another source to Steam.
- src/lib/import/anilist-match.ts links anime without a source to AniList. It only fills in empty fields and waits between searches to respect the limit.
- Anime seasons stay as separate items that share groupId and groupTitle (src/lib/groups.ts). The group id is the AniList id of the first entry, found by following the prequels (src/lib/import/anime-groups.ts). An anime, a manga or a book the user separates gets its own group id (leavePatch), and nothing groups it again by itself. Seasons and volumes that were already saved are grouped from Settings with a review (src/lib/import/group-proposal.ts, src/components/group-review.tsx).
- The user can also group items of one type by hand, or a manga with books (canShareGroup, src/lib/manual-groups.ts). Similar titles are only suggested, never grouped without the user. If an AniList group is among them, its id is kept, so new seasons still join it, and a group keeps the name the user gave it.
- Order of a group (sortMembers in src/lib/groups.ts): first the places that the user chose (groupOrder), and what joins later goes last. Otherwise, a manga goes before its volumes, which follow their number. In the rest, the number in the title (titleNumbers in src/lib/text.ts), and if the numbers do not order all the titles, the release year. The rule is chosen for the whole group, never for each pair.
- groupCoverUrl is the cover that the user chose for a group. Like groupTitle, every member stores it. A photo used for a group is always a copy, because an item deletes its own file when its cover changes.
- Service keys (TMDB, Twitch, Steam) are entered in the app, by hand or from a text file (src/lib/keys-file.ts), and stored with expo-secure-store (src/lib/credentials.ts). They never go in EXPO_PUBLIC_ variables, which are readable in the bundle, in exports or in logs.
- The Google Books key goes in .env with the EXPO_PUBLIC_ prefix and is read in src/lib/config.ts. The .env file is not committed to git; .env.example documents the variables.
- Mobile-specific code (camera, calendar, vibration) stays inside the screen components, so a future web version can replace it.

## Code and quality
- Text files use LF line endings (.gitattributes).
- Strict TypeScript. File names in kebab-case (Expo template convention).
- Expo APIs change in every SDK: read AGENTS.md and check the versioned documentation (https://docs.expo.dev/versions/v58.0.0/) instead of trusting memory.
- Pure functions (ISBN, API normalizers, tracking, merge, export format) have unit tests with jest-expo (*.test.ts files next to the code). src/lib/db/items.test.ts runs the real migrations and queries on Node's SQLite.
- Before calling a task done, run `npm run check` (tsc, lint, tests and the no-emoji check).
- Do not commit or push unless the user asks. Give the commands instead (see Git commands).

## Git commands
When a task leaves changes in the working tree, end the reply with the commits ready to copy. The user runs them.
- Look at the real state first, not at the memory of the session: `git status --porcelain -uall` and `git diff --stat`, plus `git diff` of anything the session did not touch.
- One numbered section per logical change, even if there is only one. Order them so that each commit compiles on its own: shared code before the code that uses it, and migrations before the code that needs them.
- Format of each section, with every command as inline code:
  1. Change: scores are shown as colored squares.
     - `git add "src/components/ui/score-badge.tsx" "src/app/item/[id].tsx"`
     - `git commit -m "Show scores as colored squares from 1 to 10" -m "Co-Authored-By: ..."`
- Paths are explicit and in double quotes, because (tabs) and [id] need them in PowerShell and bash. Never `git add .` or `git add -A`. Deleted files are listed too.
- A file goes in one section only. If it mixes two changes, it goes with the main one, and the reply says so.
- Messages are in English and say what changes. The Co-Authored-By line of the session goes in a second -m.
- Changes that were there before the session go in their own section, marked as such.
- End with "Left out" and the reason if a file should not be committed.

## Technical notes
- TMDB requires its logo and notice in Settings (do not remove or recolor them) and refreshing its data before 6 months: refreshStaleItems does it at startup using fetched_at.
- Request limits: AniList 30 per minute (each search inside a grouped request counts), IGDB 4 per second.
- Google Books without a key returns 429 (public quota exhausted). Without a key, the app queries Open Library first.
- @expo/vector-icons is announced as a future deprecation, but it is what works in Expo Go. When moving to a development build (Phase 3), migrate to @react-native-vector-icons/ionicons.
- NativeTabs is not used: its vector icons require a development build.
- Ivrea Argentina (ISBN 978-84) and Panini Mexico (978-607) are not in any open source checked; see ROADMAP.md. Do not propose scraping manga catalogs (no public API).
- Cover photos: taken with the camera or chosen from the gallery in src/components/cover-photo.ts (expo-image-picker + expo-image-manipulator, 600 px), with files in Paths.document/covers via src/lib/covers.ts. In the detail screen, the cover is the background and the round button at the top right changes it (src/components/cover-button.tsx). They do not travel inside the export JSON. The photos of several volumes in a row are cut to the frame of the screen (frameCrop), which needs the preview and the picture to have the same ratio (4:3).

- APK: `npm run apk` (scripts/build-apk.mjs) prepares android/ from app.json, so that folder is never edited by hand, and signs with the key in local/android/. The folder is kept between builds, because Gradle stores there what is already compiled. scripts/android-project.mjs generates it from zero only when the configuration in app.json, the images it uses or package-lock.json change; a new version does not count. Never delete or replace that key, and never change android.package: the installed app could not be updated and would lose its data. For each new APK, raise version and android.versionCode in app.json. The build runs only on this computer; the code is not uploaded to build services. scripts/long-paths.gradle makes every library use CMake 3.31.6, because the default one fails with the long paths of Windows. The task of the JS bundle always runs again (--rerun), because Gradle does not see changes in images or .env.
- When importing a collection, cover photos that are not on the phone are left empty (withoutMissingCovers in src/lib/covers.ts).
- The export is saved in a folder that the user chooses (src/lib/export-file.ts, Directory.pickDirectoryAsync). In a chosen folder, files are created with createFile, because File.create fails there. The APK renames the Java classes, so the error codes of Expo that come from a class name (ERR_PICKER_CANCELLED) are only right in Expo Go: compare the message.
- local/ is ignored by git: personal data, the signing key and one-off scripts. local/obsidian-import.mjs turns the user's Obsidian journals into a file for Import collection.

## Roadmap
- ROADMAP.md has the phases. When an iteration is finished, mark it and note what is pending.
- Do not implement future phases without the user asking. Phase 2 is approved, with a pause after each part so the user can test it on the phone.
- Google Drive idea: visible file Lector/collection.json (drive.file scope). Merge by id using updated_at and respecting deleted_at. Barcode duplicates are resolved when syncing.
- Web/Windows idea: the same Expo code exported to web as a PWA installable on Windows. The ISBN is entered with the keyboard or a USB reader.
