import { StyleSheet, Text, type TextProps } from 'react-native';

import { FontSize, type ThemeColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Variant = 'body' | 'small' | 'label' | 'title' | 'heading';
export type TextTone = 'default' | 'muted' | 'accent' | 'danger' | 'onAccent' | 'onOverlay' | 'onScore';

const toneColor: Record<TextTone, keyof ThemeColors> = {
  default: 'text',
  muted: 'textMuted',
  accent: 'accent',
  danger: 'danger',
  onAccent: 'onAccent',
  onOverlay: 'onOverlay',
  onScore: 'onScore',
};

export type AppTextProps = TextProps & {
  variant?: Variant;
  tone?: TextTone;
};

export function AppText({ variant = 'body', tone = 'default', style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  return <Text style={[styles[variant], { color: colors[toneColor[tone]] }, style]} {...rest} />;
}

const styles = StyleSheet.create({
  body: {
    fontSize: FontSize.body,
    lineHeight: 22,
  },
  small: {
    fontSize: FontSize.small,
    lineHeight: 18,
  },
  label: {
    fontSize: FontSize.small,
    lineHeight: 18,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: FontSize.title,
    lineHeight: 24,
    fontWeight: '600',
  },
  heading: {
    fontSize: FontSize.heading,
    lineHeight: 30,
    fontWeight: '700',
  },
});
