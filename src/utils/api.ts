export async function readJsonResponse<T = Record<string, unknown>>(res: Response): Promise<T> {
  const rawText = await res.text();
  if (!rawText) {
    if (!res.ok) {
      throw new Error(`Request failed (HTTP ${res.status}).`);
    }
    return {} as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    const trimmed = rawText.trim();
    const looksLikeRoutingError =
      res.status === 404 ||
      trimmed.startsWith('<') ||
      trimmed.toLowerCase().includes('page could not be found');

    if (looksLikeRoutingError) {
      throw new Error(
        `API endpoint is unreachable (HTTP ${res.status}). Verify the backend server and /api routing are deployed.`
      );
    }

    throw new Error(
      `Unexpected server response (HTTP ${res.status}). Please try again.`
    );
  }
}
