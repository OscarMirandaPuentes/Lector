import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { IconSize } from '@/constants/theme';

// Only Ionicons in the "-outline" variant are allowed (CLAUDE.md).
export type IconName = Extract<ComponentProps<typeof Ionicons>['name'], `${string}-outline`>;

type IconProps = {
  name: IconName;
  // ColorValue, to also accept the color provided by the tab bar.
  color: ColorValue;
  size?: number;
};

export function Icon({ name, color, size = IconSize.inline }: IconProps) {
  return <Ionicons name={name} size={size} color={typeof color === 'string' ? color : undefined} />;
}
