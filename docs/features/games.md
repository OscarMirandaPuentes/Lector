# Games: features

New features for video games: what each one is for, its rules and what is pending. [ROADMAP.md](../../ROADMAP.md) says in which iteration each one was made. Spanish mirror: [docs/es/features/games.md](../es/features/games.md).

Each feature has: goal, status, rules, data and pending. A feature is only built after the user approves it.

## 1. Platforms

**Goal.** Know on which platforms the user has a game, and where the copy is physical. For example, Resident Evil 4 in digital on Steam and on a disc for PS5.

**Status.** Implemented (iteration 2I, Xbox in 2AA, and the systems, the physical copies and the badges in 2AI), not yet tested on the phone.

**Rules**
- There are four brands: Steam, PlayStation, Nintendo and Xbox. The detail screen, the preview and the manual form show their logos, two per line. Tapping one marks it, and tapping it again takes out everything that the game has on that brand.
- Below the logos, each marked brand shows its systems, and several can be chosen. Steam has none.
  - PlayStation: PS5, PS4, PS3, PS2, PS1, PS Vita and PSP.
  - Nintendo: Switch 2, Switch, 3DS, DS, GBA, Game Boy, Wii U, Wii, GameCube, N64, SNES and NES.
  - Xbox: Series X|S, Xbox One, Xbox 360, Original Xbox and Game Pass.
- The brand alone means that the system is not known, like the games marked before iteration 2AI. Choosing a system takes its place, with its physical copy if it had one. The app never guesses the system. "Console without its model", under Missing data in the filters, finds these games.
- Game Pass is a subscription: it has no physical copy and, alone, does not mark the game as owned.
- "Physical copy", right below the dates, offers the platforms of the game. The ones that are not chosen are digital. The disc or the cartridge follows from the system.
- A game that was already on a disc or a cartridge keeps it. If it had only one console, the copy is there. Otherwise the app asks: "You have it on a disc. Choose on which platform."
- The badges say where the user has the game: a digital copy is an outline, and a physical one is solid and has a box. They are in the lower left corner of the covers of the Collection and Home, and before the details of each row. There are up to three; with more, the last one says how many are left. A group shows only the ones that all its games have.
- To mark many games at once, choose them in the Collection and tap Platforms. Only what the user changes is saved: a platform that only some of them have stays.
- In the filters, a brand finds the games of all its systems, and only the systems that exist in the collection are offered. Together with a physical format, the copy has to be on the chosen platform: PS5 and Disc does not find a game that is digital on PS5 and on a disc for PS4.
- A game is one item, with one status, one score and one hours field, even if it was bought twice.
- Marking a platform, except Game Pass, also marks the game as owned. Removing the last mark leaves the game as owned. The interface does not show whether a game is owned since iteration 2J.
- "Other platform" is a text for what has no logo, such as Epic Games or GOG. It is typed in the manual form; since iteration 2O the detail screen does not show it, but it is kept and exported. It has a badge too, and "Steam Family" says "Family".
- IGDB marks the system if the game came out on only one, and the brand if all its systems are of the same one. With several brands, the user decides.
- The Steam import marks Steam. If the game was already in the collection from another source, it gains the mark instead of being added again, and its hours only go up.

**Data**
- `platforms`: list of systems (`ps5`, `switch`, `game_pass`...) or brands without a system (`playstation`), always in the same order. `platform`: the text of "Other platform".
- `physicalPlatforms`: the ones of `platforms` where the copy is physical (migration 11, export version 11). `physical` keeps the formats, disc or cartridge, and follows from it.
- The rules are in `src/lib/platforms.ts`, the pickers in `src/components/platform-picker.tsx` and `src/components/game-copy-picker.tsx`, and the badges in `src/lib/badges.ts` and `src/components/platform-badges.tsx`.
- Migration 11 and the import of files up to version 10 put the disc or the cartridge of a game in its console, if it has only one besides Steam.
- Migration 5 and the import of files up to version 4 turn the old text into marks: "PS4" becomes PlayStation, and "PC" becomes Steam in the Steam games. Only in owned games; any other text stays. Migration 10 and the import of files up to version 8 do the same with Xbox.
- The logos come from Material Design Icons (Apache 2.0) and are in `assets/images/platforms/`. The trademarks belong to their owners.

**Pending**
- [ ] Test on the phone (items 19, 49 and 59 to 62 of the README checklist).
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
- Logos for Epic Games and GOG.
- Hours for each platform.
