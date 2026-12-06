/**
 * Cloudflare Pages Function: GET /data/codex-resets.json
 *
 * Serves the Codex reset feed at the fixed path the tracker page fetches. The
 * hourly refresh job writes the same JSON into the KV namespace bound as
 * CODEX_RESET_KV under the key "feed", so updates go live with no redeploy.
 *
 * When KV holds no value — the namespace is empty, the binding is absent (e.g.
 * plain `vite dev` / `vite preview`), or a read fails — the request falls
 * through to the committed static seed at the same path, so the page always has
 * data. The feed contract itself is unchanged (src/pages/codex-reset/resets.ts).
 */

// Typed locally: no @cloudflare/workers-types dependency. Only the KV subset
// this function uses is declared here.
interface CodexResetKV {
  get(key: string): Promise<string | null>;
}

interface FunctionContext {
  env: { CODEX_RESET_KV?: CodexResetKV };
  next(): Promise<Response>;
}

// KV key holding the whole feed document (must match the refresh job's default).
const FEED_KEY = 'feed';
// The feed changes at most once an hour; let the edge keep a copy for a few
// minutes so page views do not each hit KV, while still picking up a fresh
// generation quickly.
const EDGE_CACHE_SECONDS = 300;

export async function onRequest(context: FunctionContext): Promise<Response> {
  const body = await readFeed(context.env);
  if (body !== null) {
    return new Response(body, {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': `public, max-age=0, s-maxage=${EDGE_CACHE_SECONDS}, must-revalidate`,
      },
    });
  }

  // No KV value yet (or no binding): serve the committed static seed instead.
  return context.next();
}

/** Read the feed from KV; treat any failure as a miss so the page never breaks. */
async function readFeed(env: FunctionContext['env']): Promise<string | null> {
  const kv = env.CODEX_RESET_KV;
  if (!kv) return null;
  try {
    const value = await kv.get(FEED_KEY);
    return typeof value === 'string' && value.trim() !== '' ? value : null;
  } catch {
    return null;
  }
}
