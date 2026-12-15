let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export function formatTopicName(slug?: string): string {
  if (!slug || slug === 'mixed') return 'Mixed Topics';
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function formatPuzzleType(type: string): string {
  switch (type) {
    case 'pattern':
      return 'Pattern Recognition';
    case 'logic':
      return 'Logic Puzzle';
    case 'word':
      return 'Word Challenge';
    case 'matching':
      return 'Concept Matching';
    case 'sequence':
      return 'Sequence Order';
    case 'discovery':
      return 'Concept Discovery';
    default:
      return type;
  }
}

export function formatDifficulty(diff: string): string {
  return diff.charAt(0).toUpperCase() + diff.slice(1);
}
