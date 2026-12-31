import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { PHYSICAL_LABEL } from '@/lib/physical';
import { canBePhysical, isUnassigned, platformLabel, togglePhysicalPlatform, type GameCopies } from '@/lib/platforms';

import { AppText } from './ui/app-text';
import { Chips } from './ui/chips';

type GameCopyPickerProps = {
  value: GameCopies;
  onChange: (copies: GameCopies) => void;
};

// On which of its platforms the game is on a disc or a cartridge. The others are digital.
export function GameCopyPicker({ value, onChange }: GameCopyPickerProps) {
  const platforms = value.platforms.filter(canBePhysical);
  return (
    <View style={styles.wrapper}>
      {platforms.length > 0 ? (
        <Chips
          label="Physical copy"
          options={platforms.map((platform) => ({ value: platform, label: platformLabel(platform) }))}
          value={value.physicalPlatforms}
          onToggle={(platform) => onChange(togglePhysicalPlatform(value, platform))}
        />
      ) : (
        <AppText variant="small" tone="muted">
          Physical copy
        </AppText>
      )}
      <AppText variant="small" tone="muted">
        {describeCopies(value, platforms.length > 0)}
      </AppText>
    </View>
  );
}

function describeCopies(copies: GameCopies, hasPlatforms: boolean): string {
  if (isUnassigned(copies)) {
    const formats = copies.physical.map((format) => PHYSICAL_LABEL[format].toLowerCase()).join(' and a ');
    return `You have it on a ${formats}. Choose ${hasPlatforms ? 'on which platform' : 'its platform first'}.`;
  }
  return hasPlatforms ? 'The platforms that you do not choose are digital.' : 'Choose its platform first.';
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
  },
});
