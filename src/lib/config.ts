// Configuration read from .env (see .env.example).
// Expo only inlines EXPO_PUBLIC_* variables that are accessed literally (process.env.NAME).

export const GOOGLE_BOOKS_API_KEY: string | undefined =
  process.env.EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY?.trim() || undefined;
