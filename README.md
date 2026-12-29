# Lector

Mobile app to track hobbies. It tracks books, video games, anime, manga, series and movies with status, progress and rating. Books are added by scanning their barcode; the rest by searching their catalog or by hand.

- Project rules: [CLAUDE.md](CLAUDE.md)
- Roadmap: [ROADMAP.md](ROADMAP.md)
- Features by category: [every category](docs/features/general.md), [games](docs/features/games.md)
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

1. In the Add tab, choose Books and scan 5 real books, including Spanish editions: each one is saved with its cover.
2. Scan one of them again: "Already in your collection" appears and no duplicate is created.
3. Scan something that is not a book (for example, a supermarket product): "Not a book" appears.
4. Type an ISBN that is not in the APIs: "Add manually" opens the form with the ISBN already filled in.
5. With airplane mode on: the collection and covers are still visible, and scanning shows "No connection" with "Retry".
6. Switch the phone theme between light and dark: the app changes with no broken colors.
7. Export from Settings, use "Delete all data", import the file and check that the collection is the same.
8. In the Add tab, choose another category, search a title, add it and find it with the Collection filters. After visiting another tab, Add asks for the category again.
9. In its details, change status, progress, dates and notes. Mark it as completed or dropped: the dotted square to rate it appears beside the status. Choose a score, go back and open it again: everything was saved. Also try going back with the keyboard still open.
10. Add the same result again: "Already in your collection" appears. Search a game imported from Steam and add it: "You may already have this" appears.
11. In Settings > Match anime with AniList, find the matches, choose one by hand, go back with the phone's back button (the review stays open) and save.
12. In Collection, open the three droplists: each menu opens next to its field. Try the List, Covers and By category views; tap a category to see only its items, and use the phone's back button to return to the categories. Close and open the app: it keeps List or Covers.
13. In Settings > Group anime seasons, review the groups, leave one out and save. Collection shows one entry per group, and tapping it lists its seasons.
14. Add a new season of a grouped anime: the notice says which group it joined. In its details, use "Separate from group" and then "Group with its seasons".
15. In the Collection list, an item in progress shows a thin bar with its count, and a completed one shows a check.
16. In Settings > Import from Steam, check the library and import. Games show their achievements next to a trophy; compare some totals with Steam. Open a game and tap Achievements to see the full list.
17. In Collection, tap the group button next to the number of items (or hold an item), choose one game of a saga and tap Next. Check the similar titles, change the name and save. Then use Edit group to take one out, and undo the group.
18. In the Covers view, completed or dropped items show their score in the lower right corner.
19. Open a Steam game such as Monster Hunter: World: Steam is marked. Mark PlayStation, go back and open it again: both stay marked. Check the logos in the light and dark themes. Then use Settings > Import from Steam: a game that you added by hand or from IGDB gains the Steam mark and is not added twice.
20. Open an item and tap the camera button at the top right: a panel in the middle of the screen offers Take photo and Gallery. Try both, and close the panel by tapping outside and with the back button of the phone. Try it also on an item without a cover. Tap Started and Finished: the calendar opens, does not allow future dates, and its Clear button empties the date. Go back and open the item again: everything was saved.
21. Close and open the app: it opens on Home, with everything that is in progress. Tap +1 several times quickly on an anime or a series and open its details: every tap was counted. On a book, tap the pencil and type a page; the keyboard does not cover the panel. Tapping the count of any item also lets you type it.
22. Tap the check of a movie, or of a series that reached its last episode: it leaves Home. Try Undo, which brings it back, and then Rate it.
23. In Home, tap Update next to Steam after playing something: the hours match Steam, and your status, rating and notes did not change. A game played in the last two weeks that is not in progress appears under Played recently; tap Start.
24. Install the APK, with the computer off or the development server stopped. Import the collection exported from Expo Go and compare the counts of Settings. Scan a book, search in each catalog, take a cover photo and set a date. Then install a second build over it: the data is still there.
25. In Settings > Import from Steam, check the library: the games played through the Steam family appear with the text "Steam Family". A shared game that you had added by hand, such as Sekiro, is not in the list to add. Import, open it, and check its hours and achievements; its status, score and notes did not change.
26. Open a game, an anime, a book, an item without a cover and one with a photo, in the light and dark themes: the cover fades into the background, and the title and the buttons are easy to read. Change the status from its round button and rate a completed item. Scroll down: the bar becomes solid and shows the title. Go back with the arrow and with the back button of the phone.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Development server |
| `npm test` | Unit tests |
| `npm run apk:setup` | Installs the Android tools, only once |
| `npm run apk` | Builds the APK in `dist/` |
| `npm run check` | Types, lint, tests and the no-emoji check |
