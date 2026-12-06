export function resolveApiUrl(
  path: string,
  baseUrl: string | undefined = import.meta.env?.VITE_API_BASE_URL
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const trimmedBase = baseUrl?.trim().replace(/\/+$/, '');
  return trimmedBase ? `${trimmedBase}${normalizedPath}` : normalizedPath;
}

export async function postAiJson<TResponse>(
  path: string,
  payload: unknown
): Promise<TResponse> {
  const url = resolveApiUrl(path);
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (resp.status === 404 || resp.status === 405) {
      throw new Error(
        'AI endpoints require the Node.js backend server. Deploy via a Node.js host or set VITE_API_BASE_URL to your live EduVault API server.'
      );
    }
    throw new Error(`Unexpected server response (${resp.status}).`);
  }

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status}).`);
  }
  return data as TResponse;
}
