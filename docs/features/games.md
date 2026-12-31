# Games: features

New features for video games: what each one is for, its rules and what is pending. [ROADMAP.md](../../ROADMAP.md) says in which iteration each one was made. Spanish mirror: [docs/es/features/games.md](../es/features/games.md).

Each feature has: goal, status, rules, data and pending. A feature is only built after the user approves it.

## 1. Platforms

**Goal.** Know on which platforms a game was bought. For example, Monster Hunter: World on Steam and on PlayStation.

**Status.** Implemented (iteration 2I, and Xbox in 2AA), not yet tested on the phone.

**Rules**
- There is one mark per brand: Steam, PlayStation, Nintendo and Xbox. PS4 and PS5 are the same mark, and so are Xbox One and Xbox Series.
- The detail screen, the preview and the manual form show the four logos, two per line. Tapping one marks or unmarks it.
- A game is one item, with one status, one score and one hours field, even if it was bought twice.
- Marking a platform also marks the game as owned. Removing the last mark leaves the game as owned. The interface does not show whether a game is owned since iteration 2J.
- "Other platform" is a text for what has no logo, such as Epic Games or GOG. It is typed in the manual form; since iteration 2O the detail screen does not show it, but it is kept and exported.
- IGDB only marks a platform if the game came out on a single brand. With several, the user decides.
- The Steam import marks Steam. If the game was already in the collection from another source, it gains the mark instead of being added again, and its hours only go up.

**Data**
- `platforms`: list with `steam`, `playstation`, `nintendo` and `xbox`, always in that order. `platform`: the text of "Other platform".
- The rules are in `src/lib/platforms.ts` and the logos in `src/components/platform-picker.tsx`.
- Migration 5 and the import of files up to version 4 turn the old text into marks: "PS4" becomes PlayStation, and "PC" becomes Steam in the Steam games. Only in owned games; any other text stays. Migration 10 and the import of files up to version 8 do the same with Xbox.
- The logos come from Material Design Icons (Apache 2.0) and are in `assets/images/platforms/`. The trademarks belong to their owners.

**Pending**
- [ ] Test on the phone (items 19 and 49 of the README checklist).
- If a game is already saved twice, once per platform, nothing joins the two items: mark both platforms in one and delete the other.

## 2. Quick update from Steam

**Goal.** Bring the last game sessions up to date from Home, without opening the full Steam import.

**Status.** Implemented (iteration 2K) and tested on the phone with the real account.

**Rules**
- The round button of Home asks Steam for the whole library, so it also finds sessions older than two weeks.
- It is saved without a review, because it only changes the hours and achievements of games already linked to Steam. Hours only go up. It never adds games or changes status, marks, rating or notes.
- "Played recently" lists the games of the last two weeks that are not in progress. Start sets them in progress. Completed, dropped and skipped games are not listed.
- A game played recently that is not linked to any item is only mentioned, with a button to Import from Steam. A game that the user deleted is not mentioned.
- In Home, a game linked to Steam has no button to add hours. They can still be typed in its details.

**Data**
- The time of the last update and the ids of the games played recently are kept on the phone (`src/lib/db/preferences.ts`) and are not exported.
- The update is in `src/lib/import/steam-refresh.ts` and the rules of Home in `src/lib/home.ts`.

## 3. Games shared by the Steam family

**Goal.** Include the games played through Steam Families that the user did not buy, such as Sekiro.

**Status.** Implemented (iteration 2M). The request was tested with the real account: 18 shared games, with their hours. The app is not yet tested on the phone.

**Rules**
- They are included by default in Import from Steam, which shows them for review with the text "Steam Family", and in the update of Home once they are linked.
- They get no Steam mark, because the user did not buy them. The text of "Other platform" is "Steam Family". If the user buys the game later, the next import replaces that text with the Steam mark.
- A game added by hand or from IGDB is linked if its title is the same without symbols and capitals. It gains hours, achievements and a missing cover, and keeps its status, score and notes. The text is only added if the game had no platform.
- A similar title is not enough: "Hades" is not "Hades II".
- Only games that the user played come from Steam, not the whole library of the family.

**Data**
- `include_family_licenses` and `family_shared` are in the messages of Steam, but not in its public documentation. If Steam removes them, the import still brings the games that the user owns.
- The quick service of achievement totals rejects these games, so they are asked one by one (`fetchSharedCounts`).

**Pending**
- [ ] Test on the phone (item 25 of the README checklist).

## Ideas, not approved
- Small platform logos in the rows of the Collection list.
- Logos for Epic Games and GOG.
- The platform of each physical copy. Today a game only says that it is on a disc or a cartridge ([physical copies](general.md#13-physical-copies)).
- Hours for each platform.
