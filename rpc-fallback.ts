/** Mainnet only. Never devnet/testnet, and error text never contains full URLs (they can embed API keys). */
const FORBIDDEN = /devnet|testnet|localhost|127\.0\.0\.1/i;
export const PUBLIC_MAINNET_FALLBACKS = ["https://api.mainnet-beta.solana.com"] as const;

export function redactEndpoint(url: string): string {
  try { return new URL(url).host; } catch { return "invalid-endpoint"; }
}

export function endpointList(configured: string | null | undefined, fallbacks: readonly string[] = PUBLIC_MAINNET_FALLBACKS): string[] {
  const all = [configured ?? "", ...fallbacks].map((u) => u.trim()).filter(Boolean);
  const seen = new Set<string>();
  return all.filter((u) => { if (FORBIDDEN.test(u) || !/^https:\/\//.test(u) || seen.has(u)) return false; seen.add(u); return true; });
}

export type FallbackResult<T> = { ok: true; value: T; endpoint: string; failed: { endpoint: string; error: string }[] } | { ok: false; failed: { endpoint: string; error: string }[] };

/** Tries the configured endpoint first, then public mainnet fallbacks, reporting which served and why others failed. */
export async function tryEndpoints<T>(endpoints: string[], call: (url: string) => Promise<T>): Promise<FallbackResult<T>> {
  const failed: { endpoint: string; error: string }[] = [];
  for (const url of endpoints) {
    try { return { ok: true, value: await call(url), endpoint: redactEndpoint(url), failed }; }
    catch (e) { failed.push({ endpoint: redactEndpoint(url), error: (e instanceof Error ? e.message : "error").replace(/https?:\/\/\S+/g, "[url]").slice(0, 200) }); }
  }
  return { ok: false, failed };
}
