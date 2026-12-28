// Cliente HTTP mínimo con timeout. Regla del proyecto: toda llamada de red lleva
// un timeout de 8 s y nunca se reintenta en bucle.

export const DEFAULT_TIMEOUT_MS = 8000;

// not_found: el servidor respondió 404.
// network: sin conexión o se agotó el tiempo de espera.
// server: cualquier otra respuesta de error (incluye 429, cuota agotada).
export type HttpErrorKind = 'not_found' | 'network' | 'server';

export class HttpError extends Error {
  readonly kind: HttpErrorKind;
  readonly status: number | null;

  constructor(kind: HttpErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = 'HttpError';
    this.kind = kind;
    this.status = status;
  }
}

export async function fetchJson<T>(url: string, timeoutMs: number = DEFAULT_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
  } catch (error) {
    const reason = controller.signal.aborted ? 'tiempo de espera agotado' : String(error);
    throw new HttpError('network', `Error de red: ${reason}`);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 404) throw new HttpError('not_found', 'No encontrado', 404);
  if (!response.ok) throw new HttpError('server', `Error del servidor (${response.status})`, response.status);
  return (await response.json()) as T;
}
