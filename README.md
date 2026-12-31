# Lector

Mobile app to track hobbies. It tracks books, video games, anime, manga, series and movies with status, progress and rating. Everything is added from one search, by hand or, for books, by scanning the barcode.

- Project rules: [CLAUDE.md](CLAUDE.md)
- Roadmap: [ROADMAP.md](ROADMAP.md)
- Features by category: [every category](docs/features/general.md), [games](docs/features/games.md), [manga](docs/features/manga.md)
- Spanish version of the documentation: [docs/es](docs/es/README.md)

## Getting started

1. Install dependencies: `npm install`
2. Optional: copy `.env.example` as `.env` and add the Google Books key.
3. Start the development server: `npx expo start`
4. On the Android phone, open Expo Go and scan the QR code shown in the terminal.

## Service keys

Anime and manga need no key. For the rest, create the free keys and enter them in Settings > Service keys; "Test catalogs" checks the catalogs. "Load from file" reads them from a text file with the format described in `src/lib/keys-file.ts`; delete that file from the phone afterwards.

- Movies and series: in [TMDB](https://www.themoviedb.org/settings/api), request an API key for personal use. The short API key is the easiest to type.
- Games: in the [Twitch developer console](https://dev.twitch.tv/console/apps), register an application with `http://localhost` as the redirect URL and "Confidential" as the client type. Copy the client ID and create a client secret. Twitch asks for two-factor authentication on the account.
- Steam library: create a [Steam Web API key](https://steamcommunity.com/dev/apikey) and set Game details to Public in the profile's privacy settings. Then use Settings > Import from Steam.

## Building the APK

The APK is the app on its own, without Expo Go or the computer. It is built on this computer and the code is not sent to any service; the build only downloads tools and libraries.

Only the first time, in your own terminal:

1. Install Java: `winget install Microsoft.OpenJDK.17`. Windows asks for permission.
2. Install the Android tools: `npm run apk:setup`. It asks you to accept the terms of Google and downloads about 1.1 GB.

Every time:

1. Raise `version` and `android.versionCode` in `app.json`, and build: `npm run apk`. The result is in `dist/`, with the version in its name, for 64-bit phones. A build from zero takes almost 30 minutes. The next ones reuse the `android` folder, unless the configuration of the app, its icons or the libraries change. If a build fails without a clear reason, delete that folder and build again. Do not edit the code meanwhile, and keep the `android` folder closed in other programs and terminals.
2. Copy the file to the phone, open it and allow the installation from that app.

Take care of two things:

- The first build creates a signing key in `local/android/`. Make a backup of that folder. Without the key, a new version cannot replace the installed one: the app must be uninstalled, which deletes its data.
- Do not share the APK: the Google Books key of `.env` can be read inside it.

To move the collection from Expo Go, use Settings > Export collection there and Settings > Import collection in the installed app. They are separate apps, so Expo Go keeps its data. Service keys do not travel in that file: enter them again or use "Load from file". Covers taken with the camera do not travel either.

## Testing on the phone

1. In the Add tab, tap the barcode button and scan 5 real books, including Spanish editions: each one is saved with its cover.
2. Scan one of them again: "Already in your collection" appears and no duplicate is created.
3. Scan something that is not a book (for example, a supermarket product): "Not a book" appears.
4. In the search of Add, type an ISBN that is not in the APIs: "Add manually" opens the form with the ISBN already filled in.
5. With airplane mode on: the collection and covers are still visible, and scanning shows "No connection" with "Retry".
6. Switch the phone theme between light and dark: the app changes with no broken colors.
7. Export from Settings, use "Delete all data", import the file and check that the collection is the same.
8. In the Add tab, choose a category, search a title, add it and find it with the Collection filters. After visiting another tab, Add starts again with an empty search in all categories.
9. In its details, change status, progress, dates and notes. Mark it as completed, up to date or dropped: the dotted square to rate it appears beside the status. Choose a score, go back and open it again: everything was saved. Also try going back with the keyboard still open.
10. Search the same title again: the result has a check, and tapping it opens its details. Search a game imported from Steam and tap its result: the preview says "You may already have this" and the button says "Add anyway".
11. In Settings > Match anime with AniList, find the matches, choose one by hand, go back with the phone's back button (the review stays open) and save.
12. In Collection, open the three droplists: each menu opens next to its field. Try the List, Covers and By category views; tap a category to see only its items, and use the phone's back button to return to the categories. Close and open the app: it keeps List or Covers.
13. In Settings > Group anime seasons, review the groups, leave one out and save. Collection shows one entry per group, and tapping it lists its seasons.
14. Add a new season of a grouped anime: the notice says which group it joined. In its details, use "Separate from group" and then "Group with its seasons".
15. In the Collection list, an item in progress shows a thin bar with its count, and a completed one shows a check.
16. In Settings > Import from Steam, check the library and import. Games show their achievements next to a trophy; compare some totals with Steam. Open a game and tap Achievements to see the full list.
17. In Collection, tap the check button next to the number of items (or hold an item), choose one game of a saga and tap Group. Check the similar titles, change the name and save. Then use Edit group to take one out, and undo the group.
18. In the Covers view, completed or dropped items show their score in the lower right corner. Without a score, they show the icon of their status.
19. Open a Steam game such as Monster Hunter: World: Steam is marked. Mark PlayStation, go back and open it again: both stay marked. Check the logos in the light and dark themes. Then use Settings > Import from Steam: a game that you added by hand or from IGDB gains the Steam mark and is not added twice.
20. Open an item and tap the camera button at the top right: a panel in the middle of the screen offers Take photo and Gallery. Try both, and close the panel by tapping outside and with the back button of the phone. Try it also on an item without a cover. Tap Started: the calendar opens, does not allow future dates, and its Clear button empties the date. Go back and open the item again: everything was saved.
21. Close and open the app: it opens on Home, with the last item you changed as a large card and the rest in progress under Continue. Tap +1 several times quickly on an anime or a series and open its details: every tap was counted. On a book, tap the pencil (or Update page in the large card) and type a page; the keyboard does not cover the panel. Tapping the count of any item also lets you type it.
22. Tap the check of a movie: it leaves Home. Try Undo, which brings it back, and then Rate it. Do the same with a series that reached its last episode: first it asks if it is Completed or Up to date.
23. In Home, tap the round button in the lower right corner after playing something: its icon turns, and the hours match Steam, and your status, rating and notes did not change. A game played in the last two weeks that is not in progress appears under Played recently; tap Start.
24. Install the APK, with the computer off or the development server stopped. Import the collection exported from Expo Go and compare the numbers of Stats. Scan a book, search in each catalog, take a cover photo and set a date. Then install a second build over it: the data is still there.
25. In Settings > Import from Steam, check the library: the games played through the Steam family appear with the text "Steam Family". A shared game that you had added by hand, such as Sekiro, is not in the list to add. Import, open it, and check its hours and achievements; its status, score and notes did not change.
26. Open a game, an anime, a book, an item without a cover and one with a photo, in the light and dark themes: the cover fades into the background, and the title and the buttons are easy to read. Change the status from its round button and rate a completed item. Scroll down: the bar becomes solid and shows the title. Go back with the arrow and with the back button of the phone.
27. In Home, slide each row sideways. Tap Start on something in Up next: it becomes the large card. Complete the large card: the next one takes its place, and Undo brings it back. Without a Steam key, the round button is not shown.
28. Tap the chart button in the title bar of Home: Stats shows the totals of each category, what you completed each year and your scores. Settings no longer shows the totals.
29. Add something without choosing a status: its status is Backlog, and the Backlog option of the Status filter in Collection finds it. A group whose items have different statuses does not say Backlog.
30. In Add, search a title that exists in several categories, such as "Dune" or "The Witcher": first appears what you already have, and then one section per category. Tap "Show all" in one of them. Change the category: it searches again only there.
31. Tap a result: the preview shows its cover, year, creators and description, and nothing is saved yet. Open the Status list inside the panel: the menu opens next to its field. Close the panel and check that the item is not in Collection. Open it again, choose a status (and the platforms of a game), tap Add and try Undo.
32. Move something from the Backlog to In progress: its Started date is today. Add something new as In progress: the same happens.
33. With airplane mode on, search a title: what is in the collection still appears, and each catalog says that there is no connection.
34. In Collection, group a saga with numbers, such as Dark Souls: its items are in ascending order, and the groups you already had are too. Open the group, tap Change order, tap the number of an item and choose another place: it moves at once. Go back and open the group again: the order was saved. Then use Change order > Sort automatically.
35. In a group, tap Change cover and try the three options. From an item shows the covers of the group. The Collection shows the new cover in the List and Covers views. With a cover chosen, "Use the automatic cover" goes back to the first one. If you use the photo of an item and then change the cover of that item, the group keeps its own.
36. In Settings > Group volumes, review the groups and save. In Collection, Dimension W is one entry in Manga with its number of volumes, and Books no longer shows them. Open it: the manga goes first and its volumes follow in order.
37. Open the details of a manga and tap "Volumes I have". Add a range, such as 1 to 16: the volumes appear with a check, and then their covers. Take the check out of one: it is removed, and its group says that it is missing. Correct the total if your edition has another one.
38. Scan a volume that you marked by hand: the notice says that its data was added, and it is not repeated. Try Undo, and scan it again. Then scan a volume that you had not marked: it joins its manga by itself.
39. Open an anime and a series and tap Episodes: each one has its number, title and check, and a series is divided by season. Tap an episode: it and the ones before it are marked, and the details show the same progress. Tap it again: it is no longer marked. With airplane mode on, a list that you already opened still has its titles.
40. In Stats, tap Assign years, go to 2014, tap several covers and tap "Set 2014". Try Undo, and save them again. What came out after 2014 is not in the list. Change the category, and hold a cover to open its details. Back in Stats, there are fewer items without a finish date.
41. In the details of something completed, tap Finished and choose only the year; then try the exact date and Clear. In Add, choose the status Completed in the preview of an old movie: you can choose its year before adding it.
42. In Settings > Export collection, tap "Save to phone", choose Documents (or create a folder there) and check that Settings says where the file is. Find it with the files app of the phone, and open it with Import collection. Export again and close the folder picker: nothing happens. Then try Share.
43. In Collection, look at the List and Covers views in the light and dark themes: each item shows its score or the icon of its status, and the Backlog shows nothing. Pause a series: its cover turns gray and its mark is an hourglass, also in its details. Scroll fast through the covers: the gray ones do not slow it down.
44. Tap the button beside the search and choose Games, Paused and Dropped: the button at the bottom says how many there are. Tap it: the list shows only those, the button shows a 2, and the status droplist says "2 statuses". Try each filter and each order, and Clear. Go back without tapping Show: nothing changes. Close and open the app: the filters are gone and the order stays.
45. Tap the check button of the title bar, tap All and then Delete: the question says how many items there are and names some of them. Delete them and tap Undo: everything is back. Choose something, change the filter so it is hidden, and tap Delete: the question warns about it; cancel it. Choose a game and a movie: Group is not available.
46. Scan a book: its details say Printed under "Physical copy". Tap Paperback: it replaces Printed. In Add, search for a movie: the preview asks for its physical copy with nothing chosen. Add it as Blu-ray: the list says "Movie · Blu-ray". In the preview of a game, the Add button is always visible.
47. In Collection, choose several movies and tap Physical: choose DVD and Save, and then try Undo. Choose a manga with its volumes: the formats are the ones of its volumes. Then, in "Volumes I have", check that "New volumes are" proposes the format of the last volume, and add one.
48. In the page of filters, choose a format under "Physical copy", and then Not physical. Update from an older version: the books with an ISBN are Printed, and nothing else is marked. Export the collection and import it: the formats are still there.
49. Open a game: the platforms are four logos, two per line, with the systems of the marked ones below. Mark Xbox, go back and open it again. A game that said Xbox in its text now has the mark. Open a book, a movie, an anime and a manga: "Physical copy" is always right below the dates, and the manga has there the button of its volumes.
50. In Collection, filter by Anime and open the item before a group. Swipe sideways: it goes through each season and then to the next entry, and never leaves the filter. Swipe while the keyboard is open on the notes, go back and check that they were saved. Scroll up and down inside a page: it does not change the item. In Home, open a card and swipe: it follows that row.
51. Open House of the Dragon and choose the status Up to date: its progress is the last episode that is out, and Finished stays empty. Under Seasons, score the three of them: the score of the series is their average. Choose another score for the series, and then "Average" to go back. In Collection, the Status filter has Up to date.
52. Open a series in progress and tap the circle of a season: the progress moves to its last episode, and the status does not change. Tap the name of a season: Episodes opens there. With airplane mode on, the list is still there.
53. Open an anime with several seasons: the list shows all of them, with the open one in the accent color. Tap the circle of another one: only that one is completed, and then it can be scored. Tap its name: its details open, and swiping goes through the seasons.
54. In Collection, type in the search and tap the X inside the field: the text is gone and everything is back. Do the same in Add. Choose two filters: the button beside the search has a second half with an X, which removes the filters and keeps the order. In Filters, sort by "Release year, oldest first" and then newest first: what has no year is always last.
55. In Filters, choose Any format under "Physical copy": Dimension W is now its 16 volumes, one by one and in order, and the title counts them. Choose also Manga and Completed: they are still there, because the manga is completed. Search for one of them, open it and swipe. Clear the filters: the manga is one entry again.
56. Open a game that you will not play, such as a gacha, and choose the status Skipped: its cover turns gray and its mark is a skip icon. It is not offered in Home after playing it, and Stats takes it out of the total and says how many are skipped. The Status filter of Collection has Skipped.
57. In Stats, below the last eight years there is "Before" with the older ones, in rows of eight years. A column of 2 is half of a column of 4 in any row.
58. In Add, search for Dorohedoro and tap "Add with my volumes": the manga is saved and its volumes open, with 1 to 23 already typed. Choose Paperback and tap "Take photos". Fit the first cover in the frame and take the photo: it goes to the next volume by itself. Try Skip and Repeat, and a photo with the phone on its side, which is not saved. Go back in the middle and tap "Take photos" again: it goes on with the volumes without a photo.
59. Update from version 1.6.0 and open Collection: the games with a PlayStation or Nintendo mark have a badge with the brand, and the ones that were on a disc or a cartridge have a solid badge with a box. In Filters, choose "Console without its model", tap Show, choose several games of the same console and tap Platforms: choose PlayStation and PS4, and Save. The badges say PS4. Try Undo.
60. Open Resident Evil 4, mark Steam, PlayStation and PS5, and under "Physical copy" choose only PS5. In List and Covers, Steam is an outline and PS5 is solid with a box, in the light and dark themes. Look at Home too. Tap the PlayStation logo again: PS5 and its copy are gone.
61. Mark Game Pass in a game: it is not offered under "Physical copy". In Add, search for a game and choose its system in the preview: the Add button is always visible, and the choices scroll.
62. In Filters, choose PS5 and Disc: a game that is digital on PS5 is not there. PlayStation finds the games of all its systems. Export the collection and import it: the systems and the copies are still there.
63. Open House of the Dragon and tap the calendar of season 3: choose 2026. The row says "finished 2026". In Filters, choose 2026 under "Finished in": season 3 is an entry of its own, with S3 on its cover and its own score, and the title counts it. The seasons of an anime are also one by one. Clear the filters: everything is grouped again.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Development server |
| `npm test` | Unit tests |
| `npm run apk:setup` | Installs the Android tools, only once |
| `npm run apk` | Builds the APK in `dist/` |
| `npm run check` | Types, lint, tests and the no-emoji check |
