import "dotenv/config";
import cors from "cors";
import express from "express";
import { resolveCorpus } from "./corpus.js";
import { rankTweets } from "./search.js";
import { oauthTokensProbablyPresent } from "./oauth/tokenFile.js";
import { getValidUserAccessToken } from "./oauth/tokenService.js";
import { mountXOAuth } from "./oauth/xAuthRoutes.js";
import { getMeForApi } from "./xUser.js";
const app = express();
const PORT = 3847;
const bearerConfigured = Boolean(process.env.TWITTER_BEARER_TOKEN?.trim());
const oauthClientConfigured = Boolean(process.env.TWITTER_CLIENT_ID?.trim());
function liveSearchConfiguredSync() {
    return bearerConfigured || oauthTokensProbablyPresent();
}
app.use(cors({ origin: true }));
app.use(express.json());
mountXOAuth(app);
/** API only — Vite serves the UI on port 5173 during `npm run dev`. */
app.get("/", (_req, res) => {
    res.type("html").send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><title>iFixedX API</title></head>
<body style="font-family:system-ui,sans-serif;max-width:42rem;margin:2rem;line-height:1.5;">
  <h1>iFixedX API</h1>
  <p>This server exposes JSON under <code>/api</code>. There is no app at <code>/</code>.</p>
  <p><strong>Open the demo UI:</strong> <a href="http://localhost:5173">http://localhost:5173</a>
  (start with <code>npm run dev</code> — runs Vite + this API).</p>
  <p>
    Try: <code>GET /api/health</code> · <code>GET /api/me</code><br/>
    Sign in: <a href="/api/auth/x/login"><code>GET /api/auth/x/login</code></a> (redirects to X)<br/>
    Comparison: <code>GET /api/compare?q=test&amp;source=live</code>
  </p>
</body></html>`);
});
app.get("/api/health", (_req, res) => {
    try {
        const liveReady = liveSearchConfiguredSync();
        res.json({
            ok: true,
            twitterBearerConfigured: bearerConfigured,
            twitterOAuthClientConfigured: oauthClientConfigured,
            twitterUserTokensPresent: oauthTokensProbablyPresent(),
            twitterLiveSearchReady: liveReady,
            hints: [
                liveReady
                    ? "Live search: uses your saved OAuth user token if present, otherwise the app Bearer token."
                    : "For live posts: configure TWITTER_CLIENT_ID + complete Sign in with X, and/or add TWITTER_BEARER_TOKEN.",
                "OAuth callback URI must exactly match TWITTER_REDIRECT_URI (default http://localhost:3847/api/auth/x/callback)."
            ]
        });
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : "health check failed";
        res.status(500).json({ ok: false, error: msg });
    }
});
app.get("/api/me", async (_req, res) => {
    try {
        const me = await getMeForApi(process.env);
        res.json(me);
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : "me endpoint failed";
        res.status(200).json({ connected: false, error: msg });
    }
});
function parseSource(raw) {
    const s = String(raw ?? "").toLowerCase();
    return s === "live" ? "live" : "mock";
}
function parseMode(raw) {
    const m = String(raw ?? "refined");
    return m === "platform_style" ? "platform_style" : "refined";
}
async function liveAuthLabel() {
    try {
        const u = await getValidUserAccessToken(process.env);
        if (u)
            return "user_oauth";
        if (bearerConfigured)
            return "app_bearer";
        return null;
    }
    catch {
        return bearerConfigured ? "app_bearer" : null;
    }
}
app.get("/api/compare", async (req, res) => {
    const q = String(req.query.q ?? "");
    const source = parseSource(req.query.source);
    const recencyWeight = Math.min(1, Math.max(0, Number(req.query.recencyWeight ?? 0.78)));
    const strictMatch = String(req.query.strictMatch ?? "1") === "1";
    const maxResults = Math.min(100, Math.max(10, Number(req.query.maxResults ?? 30)));
    const omitRetweets = String(req.query.omitRetweets ?? "1") === "1";
    if (!q.trim()) {
        res.status(400).json({ error: "Missing q" });
        return;
    }
    if (source === "live" && !liveSearchConfiguredSync()) {
        res.status(400).json({
            error: "Live search is not configured. Sign in with X from the app (OAuth) and/or set TWITTER_BEARER_TOKEN in .env.",
            twitterLiveSearchReady: false
        });
        return;
    }
    try {
        const corpus = await resolveCorpus({
            source,
            query: q,
            env: process.env,
            maxResults,
            omitRetweets
        });
        const liveAuth = source === "live" ? await liveAuthLabel() : null;
        if (!corpus.length) {
            res.json({
                query: q,
                source,
                corpusSize: 0,
                omitRetweets,
                twitterBearerConfigured: bearerConfigured,
                twitterUserTokensPresent: oauthTokensProbablyPresent(),
                twitterLiveSearchReady: liveSearchConfiguredSync(),
                liveAuth,
                platform_style: [],
                refined: [],
                note: source === "live"
                    ? "X API returned zero posts for this query (try broader terms)."
                    : undefined
            });
            return;
        }
        const base = {
            q,
            recencyWeight: Number.isFinite(recencyWeight) ? recencyWeight : 0.78,
            strictMatch
        };
        const platform_style = rankTweets(corpus, { ...base, mode: "platform_style" });
        const refined = rankTweets(corpus, { ...base, mode: "refined" });
        res.json({
            query: q,
            source,
            corpusSize: corpus.length,
            omitRetweets,
            twitterBearerConfigured: bearerConfigured,
            twitterUserTokensPresent: oauthTokensProbablyPresent(),
            twitterLiveSearchReady: liveSearchConfiguredSync(),
            liveAuth,
            platform_style,
            refined
        });
    }
    catch (e) {
        const message = e instanceof Error ? e.message : "Unknown error";
        res.status(502).json({ error: message, source });
    }
});
app.get("/api/search", async (req, res) => {
    const q = String(req.query.q ?? "");
    const mode = parseMode(req.query.mode);
    const source = parseSource(req.query.source);
    const recencyWeight = Math.min(1, Math.max(0, Number(req.query.recencyWeight ?? 0.78)));
    const strictMatch = String(req.query.strictMatch ?? "1") === "1";
    const maxResults = Math.min(100, Math.max(10, Number(req.query.maxResults ?? 30)));
    const omitRetweets = String(req.query.omitRetweets ?? "1") === "1";
    if (!q.trim()) {
        res.status(400).json({ error: "Missing q" });
        return;
    }
    if (source === "live" && !liveSearchConfiguredSync()) {
        res.status(400).json({
            error: "Live search not configured (OAuth session or TWITTER_BEARER_TOKEN)",
            twitterLiveSearchReady: false
        });
        return;
    }
    try {
        const corpus = await resolveCorpus({
            source,
            query: q,
            env: process.env,
            maxResults,
            omitRetweets
        });
        const normalizedMode = mode === "platform_style" ? "platform_style" : "refined";
        const liveAuth = source === "live" ? await liveAuthLabel() : null;
        const results = rankTweets(corpus, {
            q,
            mode: normalizedMode,
            recencyWeight: Number.isFinite(recencyWeight) ? recencyWeight : 0.78,
            strictMatch
        });
        res.json({
            query: q,
            mode: normalizedMode,
            source,
            corpusSize: corpus.length,
            liveAuth,
            results
        });
    }
    catch (e) {
        const message = e instanceof Error ? e.message : "Unknown error";
        res.status(502).json({ error: message, source });
    }
});
app.listen(PORT, () => {
    console.log(`API http://localhost:${PORT}  (UI: http://localhost:5173 when using npm run dev)`);
    console.log(`Live search: ${liveSearchConfiguredSync() ? "ready (bearer and/or user OAuth file)" : "needs bearer and/or OAuth sign-in"}`);
});
