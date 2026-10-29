export async function checkEndpoint(path: string, signal: AbortSignal): Promise<void> {
  const response = await fetch(path, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const body: unknown = await response.json();
  if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok') {
    throw new Error('Phản hồi kiểm tra không hợp lệ');
  }
}
