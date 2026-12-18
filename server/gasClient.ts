import { isValidGasUrl } from './validation.ts';

export function isGasConfigured(): boolean {
  const url = (process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  return url.length > 0 && isValidGasUrl(url);
}

export async function forwardToGas<T>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<{ ok: boolean; data?: T; error?: string }> {
  const url = (process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  if (!url || !isValidGasUrl(url)) {
    return { ok: false, error: 'Google Apps Script URL is not configured or not an allowed script.google.com HTTPS endpoint.' };
  }

  const secret = (process.env.GAS_API_SECRET || '').trim();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action,
        secret,
        payload,
      }),
      redirect: 'follow',
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: { ok?: boolean; data?: T; error?: string } = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, error: `Unexpected response from Google Apps Script (HTTP ${response.status}).` };
    }

    if (!response.ok || parsed.ok === false) {
      return { ok: false, error: parsed.error || `Apps Script returned HTTP ${response.status}.` };
    }

    return { ok: true, data: parsed.data };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error reaching Google Apps Script.';
    return { ok: false, error: message };
  } finally {
    clearTimeout(timeout);
  }
}
