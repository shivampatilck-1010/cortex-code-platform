/**
 * Client-side helper to read the user's optional BYOK Gemini API key
 * stored in localStorage without exposing errors in SSR/private contexts.
 */
export function getClientGeminiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem('cortex_gemini_api_key')?.trim() || '';
  } catch {
    return '';
  }
}
