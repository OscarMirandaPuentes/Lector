// App theme: neutral palette with a single accent color. The score colors are only for score-badge.tsx.
// Rule: no component hardcodes colors; everything comes from here.

export const Colors = {
  light: {
    background: '#F7F7F5',
    // The same color without opacity: where the fade of a cover starts.
    backgroundClear: 'rgba(247, 247, 245, 0)',
    surface: '#FFFFFF',
    surfaceMuted: '#EFEFEC',
    text: '#1C1C1E',
    textMuted: '#6B6B70',
    border: '#E2E2DF',
    accent: '#1F6F66',
    onAccent: '#FFFFFF',
    danger: '#B42318',
    overlay: 'rgba(0, 0, 0, 0.45)',
    overlayClear: 'rgba(0, 0, 0, 0)',
    coverOverlay: 'rgba(0, 0, 0, 0.6)',
    onOverlay: '#FFFFFF',
    // A physical copy over a cover: solid, unlike the digital ones, which use coverOverlay.
    coverSolid: '#FFFFFF',
    onCoverSolid: '#1C1C1E',
    scoreHigh: '#00CE7A',
    scoreMid: '#FFBD3F',
    scoreLow: '#FF6874',
    onScore: '#1C1C1E',
  },
  dark: {
    background: '#121212',
    backgroundClear: 'rgba(18, 18, 18, 0)',
    surface: '#1C1C1E',
    surfaceMuted: '#2A2A2D',
    text: '#F2F2F2',
    textMuted: '#A0A0A5',
    border: '#2E2E31',
    accent: '#6CC2B6',
    onAccent: '#0B1F1C',
    danger: '#F97066',
    overlay: 'rgba(0, 0, 0, 0.55)',
    overlayClear: 'rgba(0, 0, 0, 0)',
    coverOverlay: 'rgba(0, 0, 0, 0.6)',
    onOverlay: '#FFFFFF',
    coverSolid: '#FFFFFF',
    onCoverSolid: '#1C1C1E',
    scoreHigh: '#1FBF7C',
    scoreMid: '#E8AE3E',
    scoreLow: '#EE6A74',
    onScore: '#121212',
  },
} as const;

export type ColorScheme = keyof typeof Colors;
export type ThemeColors = { [K in keyof typeof Colors.light]: string };

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 14,
} as const;

export const FontSize = {
  // Only for the badges of the platforms.
  badge: 10,
  small: 13,
  body: 16,
  title: 18,
  heading: 24,
} as const;

// Minimum touch area (CLAUDE.md: at least 44 px).
export const TouchSize = 44;

// Side of the score square: over a cover, in the list rows, beside the status of an item and in a group.
export const ScoreSize = {
  cover: 28,
  row: 40,
  status: TouchSize,
  detail: 56,
} as const;

// Icon sizes (CLAUDE.md: 24 in the tab bar, 20 inside screens, 36 in the square options of a dialog,
// 11 beside the text of a platform badge).
export const IconSize = {
  badge: 11,
  tab: 24,
  inline: 20,
  option: 36,
} as const;

// Diameter of the button that floats over Home.
export const FloatingButtonSize = 56;

// Side of the platform logos in the detail screen of a game.
export const PlatformLogoSize = 24;

// Height of the badges that say where the user has a game. It fits in a line of small text.
export const BadgeHeight = 16;

// Height of the options that can be chosen several at once. Their touch area reaches TouchSize.
export const ChipHeight = 36;

// Diameter of the number over the button of the filters.
export const CountBadgeSize = 18;
