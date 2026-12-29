# Games: features

New features for video games: what each one is for, its rules and what is pending. [ROADMAP.md](../../ROADMAP.md) says in which iteration each one was made. Spanish mirror: [docs/es/features/games.md](../es/features/games.md).

Each feature has: goal, status, rules, data and pending. A feature is only built after the user approves it.

## 1. Platforms

**Goal.** Know on which platforms a game was bought. For example, Monster Hunter: World on Steam and on PlayStation.

**Status.** Implemented (iteration 2I), not yet tested on the phone.

**Rules**
- There is one mark per brand: Steam, PlayStation and Nintendo. PS4 and PS5 are the same mark.
- The detail screen and the manual form show the three logos. Tapping one marks or unmarks it.
- A game is one item, with one status, one score and one hours field, even if it was bought twice.
- Marking a platform also marks the game as owned. Removing the last mark leaves the game as owned. The interface does not show whether a game is owned since iteration 2J.
- "Other platform" is a text for what has no logo, such as Xbox or Epic Games.
- IGDB only marks a platform if the game came out on a single brand. With several, the user decides.
- The Steam import marks Steam. If the game was already in the collection from another source, it gains the mark instead of being added again, and its hours only go up.

**Data**
- `platforms`: list with `steam`, `playstation` and `nintendo`, always in that order. `platform`: the text of "Other platform".
- The rules are in `src/lib/platforms.ts` and the logos in `src/components/platform-picker.tsx`.
- Migration 5 and the import of files up to version 4 turn the old text into marks: "PS4" becomes PlayStation, and "PC" becomes Steam in the Steam games. Only in owned games; any other text stays.
- The logos come from Material Design Icons (Apache 2.0) and are in `assets/images/platforms/`. The trademarks belong to their owners.

**Pending**
- [ ] Test on the phone (item 19 of the README checklist).
- If a game is already saved twice, once per platform, nothing joins the two items: mark both platforms in one and delete the other.

## 2. Quick update from Steam

**Goal.** Bring the last game sessions up to date from Home, without opening the full Steam import.

**Status.** Implemented (iteration 2K), not yet tested on the phone.

**Rules**
- The Update button of Home asks Steam for the whole library, so it also finds sessions older than two weeks.
- It is saved without a review, because it only changes the hours and achievements of games already linked to Steam. Hours only go up. It never adds games or changes status, marks, rating or notes.
- "Played recently" lists the games of the last two weeks that are not in progress. Start sets them in progress. Completed and dropped games are not listed.
- A game played recently that is not linked to any item is only mentioned, with a button to Import from Steam. A game that the user deleted is not mentioned.
- In Home, a game linked to Steam has no button to add hours. They can still be typed in its details.

**Data**
- The time of the last update and the ids of the games played recently are kept on the phone (`src/lib/db/preferences.ts`) and are not exported.
- The update is in `src/lib/import/steam-refresh.ts` and the rules of Home in `src/lib/home.ts`.

**Pending**
- [ ] Test on the phone with the real Steam key (item 23 of the README checklist).

## Ideas, not approved
- Filter the Collection by platform.
- Small platform logos in the rows of the Collection list.
- Logos for Xbox, Epic Games and GOG.
- Digital or physical copy, for each platform.
- Hours for each platform.
