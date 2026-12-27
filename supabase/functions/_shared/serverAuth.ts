/** Resolves server-side admin keys (new sb_secret_* key preferred, legacy service_role JWT fallback). */
export function getServerKeys(): { adminKey: string; acceptedKeys: string[] } {
  const keys = new Set<string>();
  const secretKeys: string[] = [];

  const rawSecretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (rawSecretKeys) {
    try {
      const parsed = JSON.parse(rawSecretKeys);
      if (typeof parsed === "string") {
        secretKeys.push(parsed);
      } else if (parsed && typeof parsed === "object") {
        for (const value of Object.values(parsed)) {
          if (typeof value === "string" && value) secretKeys.push(value);
        }
      }
    } catch {
      // Ignore malformed SUPABASE_SECRET_KEYS; legacy key still works.
    }
  }

  const legacyKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (legacyKey) keys.add(legacyKey);
  for (const key of secretKeys) keys.add(key);

  // New projects require sb_secret_* for RLS bypass; legacy JWT is fallback.
  const adminKey = secretKeys[0] ?? legacyKey;
  return { adminKey, acceptedKeys: [...keys] };
}

/** Serializes unknown thrown values (including plain PostgREST error objects). */
export function formatError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object") {
    const obj = err as Record<string, unknown>;
    if (typeof obj.message === "string") return obj.message;
    try { return JSON.stringify(obj); } catch { return String(err); }
  }
  return String(err);
}

/** True when the request presents a server/admin key or the dedicated cron token. */
export function isServerRequest(req: Request, acceptedKeys: string[]): boolean {
  const auth = req.headers.get("Authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const apikey = req.headers.get("apikey") ?? "";
  const cronToken = req.headers.get("x-codebuddy-cron-token") ?? "";
  const expectedCronToken = Deno.env.get("CODEBUDDY_CRON_TOKEN") ?? "";
  return acceptedKeys.includes(bearer) || acceptedKeys.includes(apikey) ||
    (Boolean(expectedCronToken) && cronToken === expectedCronToken);
}
