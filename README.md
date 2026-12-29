# Lector

Mobile app to track hobbies. It tracks books, video games, anime, manga, series and movies with status, progress and rating. Books are added by scanning their barcode; the rest by searching their catalog or by hand.

- Project rules: [CLAUDE.md](CLAUDE.md)
- Roadmap: [ROADMAP.md](ROADMAP.md)
- Features by category: [games](docs/features/games.md)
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

## Testing on the phone

1. In the Add tab, choose Books and scan 5 real books, including Spanish editions: each one is saved with its cover.
2. Scan one of them again: "Already in your collection" appears and no duplicate is created.
3. Scan something that is not a book (for example, a supermarket product): "Not a book" appears.
4. Type an ISBN that is not in the APIs: "Add manually" opens the form with the ISBN already filled in.
5. With airplane mode on: the collection and covers are still visible, and scanning shows "No connection" with "Retry".
6. Switch the phone theme between light and dark: the app changes with no broken colors.
7. Export from Settings, use "Delete all data", import the file and check that the collection is the same.
8. In the Add tab, choose another category, search a title, add it and find it with the Collection filters. After visiting another tab, Add asks for the category again.
9. In its details, change status, progress, dates and notes. Mark it as completed or dropped: the dotted square to rate it appears beside the cover. Choose a score, go back and open it again: everything was saved. Also try going back with the keyboard still open.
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
20. Open an item and tap its cover: a panel in the middle of the screen offers Take photo and Gallery. Try both, and close the panel by tapping outside and with the back button of the phone. Try it also on an item without a cover, which shows a dotted box. Tap Started and Finished: the calendar opens, does not allow future dates, and its Clear button empties the date. Go back and open the item again: everything was saved.
21. Close and open the app: it opens on Home, with everything that is in progress. Tap +1 several times quickly on an anime or a series and open its details: every tap was counted. On a book, tap the pencil and type a page; the keyboard does not cover the panel. Tapping the count of any item also lets you type it.
22. Tap the check of a movie, or of a series that reached its last episode: it leaves Home. Try Undo, which brings it back, and then Rate it.
23. In Home, tap Update next to Steam after playing something: the hours match Steam, and your status, rating and notes did not change. A game played in the last two weeks that is not in progress appears under Played recently; tap Start.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Development server |
| `npm test` | Unit tests |
| `npm run check` | Types, lint, tests and the no-emoji check |
