// Configuración leída de .env (ver .env.example).
// Expo solo incrusta variables EXPO_PUBLIC_* accedidas de forma literal (process.env.NOMBRE).

export const GOOGLE_BOOKS_API_KEY: string | undefined =
  process.env.EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY?.trim() || undefined;
