# Manga: features

New features for manga: what each one is for, its rules and what is pending. The ones that every category shares are in [general](general.md). [ROADMAP.md](../../ROADMAP.md) says in which iteration each one was made. Spanish mirror: [docs/es/features/manga.md](../es/features/manga.md).

Each feature has: goal, status, rules, data and pending. A feature is only built after the user approves it.

## 1. Volumes

**Goal.** Know which volumes of a manga the user has on the shelf. For example, the 16 volumes of Dimension W, without counting them as 16 books.

**Status.** Implemented (iteration 2U), not yet tested on the phone.

**Rules**
- A manga is one item, with its status, chapters and score. Each volume is a book in the group of the manga, with its own cover, ISBN, status and notes.
- Collection shows one entry in Manga, with the data of the manga and the number of volumes: "12 of 16 volumes". With a physical format in the filters it shows the volumes one by one instead ([physical copies](general.md#13-physical-copies)). Books only shows real books. If the manga is deleted, its volumes go back to Books.
- Stats counts one manga and says how many volumes there are. Home still shows a volume that is in progress.
- A volume joins its manga by itself when it is scanned or added, and a manga finds the volumes that were there before. The names have to be equal, without the number: "Dimension W, Vol. 2" and "DIMENSION W 01" are Dimension W, and "Attack on Titan: Before the Fall 6" is not Attack on Titan. The original title and the English one are both used.
- Two or more numbered books with the same name also form a group without a manga, and the manga joins it if it is added later.
- A translated name, such as "Ataque a los titanes", does not match. The user groups the first volume by hand, and the next ones join by themselves.
- Settings > Group volumes does the same for what was already saved, with a review.
- What the user takes out of a group is not grouped again by itself.
- "Volumes I have", in the details of a manga, below the dates as its physical copy, and in its group, has one row per number with a check. The check means that the user has the volume. Whether it was read is the status in the details of the volume.
- A range, such as 1 to 16, is added at once. A volume without an ISBN takes the author of the manga and the publisher of the last volume.
- "New volumes are" says the format of the volumes that are added there, and proposes the one of the last volume. See [physical copies](general.md#13-physical-copies).
- Scanning a volume that was marked by hand fills in its empty data instead of adding it again, and Undo leaves it as it was.
- Removing the check deletes the volume. It asks first if the volume has a status, a note, an ISBN or a photo.
- The total comes from AniList, which only knows it when the manga has ended. The user can correct it, because an edition may have another total. Without a total, there is one more row after the last volume.
- Covers are searched by name and number in Google Books and Open Library when volumes are added. The ones that are not found can be a photo.

**Data**
- `volume` in the book and `volumesTotal` in the manga (migration 7, export version 7). `volume` is only filled in inside a group, so "Fahrenheit 451" is never volume 451.
- The rules are in `src/lib/volumes.ts`, the numbers of the titles in `parseVolume` (`src/lib/series.ts`) and the screen in `src/app/volumes/[id].tsx`.

**Pending**
- [ ] Test on the phone (items 36 to 38 of the README checklist).
- A book with two volumes ("17-18") has to be numbered by hand, and counts as one.
- Some covers are missing in both catalogs: in a test, all 16 of Dimension W were found, 32 of 34 of Attack on Titan and 24 of 37 of Vagabond.

## 2. Photos in a row

**Goal.** Add a manga and all its physical volumes in one go, with photos of the user's own edition. The editions of Panini Mexico, for example, are not in any catalog, so their ISBN and their covers cannot be found.

**Status.** Implemented (iteration 2AH). The steps were tested on the computer with a simulated camera; the real one is not yet tested on the phone.

**Rules**
- The preview of a manga says how many volumes it has and offers "Add with my volumes", which saves it and opens "Volumes I have". The range starts as 1 to the total, and the user corrects it if their edition has another one, such as a double volume.
- "Take photos" adds the volumes of the range that are missing and opens the camera. The name, the number and the author come from the manga, and the publisher from the last volume.
- The app asks what the new volumes are (paperback, hardcover...) before adding them, because a format is never guessed.
- Each photo is saved at once and the camera goes to the next number. Skip leaves a volume without a photo, and Repeat takes the last one again.
- Only the volumes without a photo of the user are asked for, so leaving in the middle loses nothing: "Take photos" goes on where it stopped. A cover found on the internet is replaced.
- What is inside the frame is what is saved. A picture taken with the phone on its side is not saved, because the cover would be lying down.
- The covers are not searched on the internet for these volumes. "Find missing covers" can do it later for the ones that were skipped.

**Data**
- Nothing new is stored: the photos are covers like the others, and do not travel inside the export.
- The screen is `src/app/volume-photos/[id].tsx`, the volumes to photograph are in `volumesToPhoto` (`src/lib/volumes.ts`) and the crop in `frameCrop` (`src/lib/covers.ts`).

**Pending**
- [ ] Test on the phone (item 58 of the README checklist).
