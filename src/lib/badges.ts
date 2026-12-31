// Small marks over a cover and in the rows: where the user has a game and, when a season is listed on its own, which one
// it is. Pure functions, tested in badges.test.ts.

import type { ListedItem } from '@/lib/groups';
import { PHYSICAL_LABEL } from '@/lib/physical';
import { isUnassigned, platformLabel, shortPlatformLabel, STEAM_FAMILY } from '@/lib/platforms';

export type Badge = {
  label: string;
  // The same in words, for the screen reader.
  spoken: string;
  isPhysical: boolean;
};

export function badgesOf(item: ListedItem): Badge[] {
  if (item.season !== undefined) return [{ label: `S${item.season}`, spoken: `Season ${item.season}`, isPhysical: false }];
  if (item.type !== 'game') return [];
  const platforms = item.platforms.map((platform) => {
    const isPhysical = item.physicalPlatforms.includes(platform);
    return {
      label: shortPlatformLabel(platform),
      spoken: `${platformLabel(platform)}, ${isPhysical ? 'physical' : 'digital'}`,
      isPhysical,
    };
  });
  // Epic Games, GOG...
  const other = item.platform
    ? [{ label: item.platform === STEAM_FAMILY ? 'Family' : item.platform, spoken: item.platform, isPhysical: false }]
    : [];
  // A disc whose platform the user has not said.
  const unassigned = isUnassigned(item)
    ? item.physical.map((format) => ({ label: PHYSICAL_LABEL[format], spoken: PHYSICAL_LABEL[format], isPhysical: true }))
    : [];
  return [...platforms, ...other, ...unassigned];
}

// The ones that all the items of a group have. Like a mixed status, what is different is not shown.
export function sharedBadges(items: ListedItem[]): Badge[] {
  const [first, ...rest] = items.map(badgesOf);
  return (first ?? []).filter((badge) =>
    rest.every((badges) => badges.some((other) => other.label === badge.label && other.isPhysical === badge.isPhysical)),
  );
}
