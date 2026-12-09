import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { IconSize } from '@/constants/theme';

// Solo se permiten iconos Ionicons en variante "-outline" (CLAUDE.md).
export type IconName = Extract<ComponentProps<typeof Ionicons>['name'], `${string}-outline`>;

type IconProps = {
  name: IconName;
  // ColorValue para aceptar también el color que entrega la barra de pestañas.
  color: ColorValue;
  size?: number;
};

export function Icon({ name, color, size = IconSize.inline }: IconProps) {
  return <Ionicons name={name} size={size} color={typeof color === 'string' ? color : undefined} />;
}
