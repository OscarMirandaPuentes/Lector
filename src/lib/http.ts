// Minimal HTTP client with a timeout. Project rule: every network call has
// an 8 s timeout and is never retried in a loop.

export const DEFAULT_TIMEOUT_MS = 8000;

// not_found: the server answered 404.
// network: no connection, or the request timed out.
// server: any other error response (includes 429, quota exceeded).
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

export type HttpOptions = {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
};

export async function fetchJson<T>(url: string, options: HttpOptions = {}): Promise<T> {
  const { method = 'GET', headers, body, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { Accept: 'application/json', ...headers },
      body,
      signal: controller.signal,
    });
  } catch (error) {
    const reason = controller.signal.aborted ? 'request timed out' : String(error);
    throw new HttpError('network', `Network error: ${reason}`);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 404) throw new HttpError('not_found', 'Not found', 404);
  if (!response.ok) throw new HttpError('server', `Server error (${response.status})`, response.status);
  return (await response.json()) as T;
}
