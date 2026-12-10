export interface ApiErrorShape {
  error?: string;
  code?: string;
  messageEn?: string;
  messageMl?: string;
  details?: unknown;
}

export class ApiError extends Error {
  status: number;
  code: string;
  messageEn: string;
  messageMl: string;
  details?: unknown;

  constructor(status: number, payload: ApiErrorShape | null) {
    super(payload?.messageEn || `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload?.code || payload?.error || 'request_failed';
    this.messageEn = payload?.messageEn || 'Something went wrong. Please try again.';
    this.messageMl = payload?.messageMl || 'എന്തോ കുഴപ്പം സംഭവിച്ചു. വീണ്ടും ശ്രമിക്കുക.';
    this.details = payload?.details;
  }
}

export function readCookie(name: string): string {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

const CSRF_COOKIE = 'mj_csrf';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  signal?: AbortSignal;
  formData?: FormData;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method || (options.body !== undefined || options.formData ? 'POST' : 'GET');
  const headers: Record<string, string> = {};
  if (method !== 'GET') headers['x-csrf-token'] = readCookie(CSRF_COOKIE);
  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body,
    signal: options.signal,
    credentials: 'same-origin',
  });

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') || '';
  const payload: unknown = contentType.includes('application/json') ? await response.json().catch(() => null) : await response.text();

  if (!response.ok) {
    throw new ApiError(response.status, (payload && typeof payload === 'object' ? payload : null) as ApiErrorShape | null);
  }

  return payload as T;
}

export function errorText(error: unknown, mode: 'en' | 'ml' | 'both'): string {
  const pick = (en: string, ml: string) => (mode === 'en' ? en : mode === 'ml' ? ml : `${en} / ${ml}`);
  if (error instanceof ApiError) return pick(error.messageEn, error.messageMl);
  if (error instanceof Error) return error.message;
  return pick('Unexpected error. Please retry.', 'അപ്രതീക്ഷിത പിശക്. വീണ്ടും ശ്രമിക്കുക.');
}

/* ------------------------------- chat stream ------------------------------ */

export interface ChatStreamEvent {
  type: 'meta' | 'delta' | 'done' | 'error' | 'guardrail' | 'status';
  text?: string;
  messageId?: number | string | null;
  model?: string;
  demo?: boolean;
  status?: string;
  tokens?: number;
  code?: string;
  messageEn?: string;
  messageMl?: string;
  [key: string]: unknown;
}

export interface ChatStreamHandlers {
  onEvent: (event: ChatStreamEvent) => void;
  onError: (error: ApiError) => void;
  onFinish: () => void;
}

export async function streamChat(
  body: Record<string, unknown>,
  handlers: ChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-csrf-token': readCookie(CSRF_COOKIE) },
      body: JSON.stringify(body),
      credentials: 'same-origin',
      signal,
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') {
      handlers.onFinish();
      return;
    }
    handlers.onError(new ApiError(0, { messageEn: 'Network error — could not reach the server.', messageMl: 'നെറ്റ്‌വർക്ക് പിശക് — സെർവറിലേക്ക് എത്താനായില്ല.' }));
    return;
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    handlers.onError(new ApiError(response.status, payload as ApiErrorShape | null));
    return;
  }

  if (!response.body) {
    handlers.onError(new ApiError(500, { messageEn: 'Streaming is not supported by this browser.', messageMl: 'ഈ ബ്രൗസറിൽ സ്ട്രീമിംഗ് പിന്തുണയ്ക്കുന്നില്ല.' }));
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const flush = (chunk: string) => {
    for (const block of chunk.split('\n\n')) {
      const line = block.split('\n').find((entry) => entry.startsWith('data:'));
      if (!line) continue;
      const raw = line.slice(5).trim();
      if (!raw) continue;
      try {
        handlers.onEvent(JSON.parse(raw) as ChatStreamEvent);
      } catch {
        /* ignore malformed frame */
      }
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const boundary = buffer.lastIndexOf('\n\n');
      if (boundary === -1) continue;
      const ready = buffer.slice(0, boundary + 2);
      buffer = buffer.slice(boundary + 2);
      flush(ready);
    }
    if (buffer.trim()) flush(buffer);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') {
      handlers.onError(new ApiError(0, { messageEn: 'The response stream was interrupted.', messageMl: 'പ്രതികരണ സ്ട്രീം തടസ്സപ്പെട്ടു.' }));
    }
  } finally {
    handlers.onFinish();
  }
}

/* -------------------------------- utilities ------------------------------- */

export function formatDate(value: string | number | null | undefined, locale: string): string {
  if (!value) return '—';
  const date = typeof value === 'number' ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(locale === 'ml' ? 'ml-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(value: string | number | null | undefined, locale: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(locale === 'ml' ? 'ml-IN' : 'en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
