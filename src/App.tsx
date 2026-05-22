import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchCompare } from "./api/compare";
import { apiOrigin, apiUrlAbsolute } from "./api/base";
import type { TweetResult, ComparePayload, MeResponse } from "./api/types";
import {
  IconBell,
  IconBookmark,
  IconChat,
  IconDots,
  IconHome,
  IconLogoX,
  IconSearch,
  IconSparkles,
  IconUser
} from "./icons";
import { ENTERED_KEY, XAuthLanding } from "./XAuthLanding";

type MainTab = "top" | "latest" | "people" | "media" | "lists";

function formatShort(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const h = Math.floor(diffMs / 36e5);
    if (h < 24 && h >= 0) return `${Math.max(1, h)}h`;
    const days = Math.floor(h / 24);
    if (days < 7) return `${days}d`;
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(d);
  } catch {
    return iso;
  }
}

function initials(name: string, handle: string): string {
  const a = name.trim().slice(0, 1);
  const b = handle.trim().slice(0, 1);
  return (a + b).slice(0, 2).toUpperCase();
}

function sortLatest(posts: TweetResult[]): TweetResult[] {
  return [...posts].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function uniquePeople(posts: TweetResult[]): { author: string; handle: string }[] {
  const m = new Map<string, { author: string; handle: string }>();
  for (const p of posts) {
    const k = p.handle.toLowerCase();
    if (!m.has(k)) m.set(k, { author: p.author, handle: p.handle });
  }
  return [...m.values()];
}

function xProfileUrl(handle: string): string {
  return `https://x.com/${encodeURIComponent(handle.replace(/^@/, ""))}`;
}

function xStatusUrl(handle: string, id: string): string {
  return `${xProfileUrl(handle)}/status/${encodeURIComponent(id)}`;
}

function TweetCard({ tweet, showScore }: { tweet: TweetResult; showScore: boolean }) {
  const profileUrl = xProfileUrl(tweet.handle);
  const postUrl = xStatusUrl(tweet.handle, tweet.id);

  return (
    <article className="ix-post">
      <a
        href={profileUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="ix-avatar ix-avatar-link"
        aria-label={`Open @${tweet.handle} on X`}
        title={tweet.author}
        onClick={(e) => e.stopPropagation()}
      >
        {initials(tweet.author, tweet.handle)}
      </a>
      <div className="ix-post-body">
        <header className="ix-post-head">
          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ix-name ix-link-plain"
            onClick={(e) => e.stopPropagation()}
          >
            {tweet.author}
          </a>
          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ix-handle ix-link-plain"
            onClick={(e) => e.stopPropagation()}
          >
            @{tweet.handle}
          </a>
          <span className="ix-dot">·</span>
          <a
            href={postUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ix-time ix-link-plain"
            onClick={(e) => e.stopPropagation()}
          >
            <time dateTime={tweet.createdAt}>{formatShort(tweet.createdAt)}</time>
          </a>
          {showScore ? (
            <span className="ix-scorepill" title="iFixed ranker score">
              {tweet.score.toFixed(2)}
            </span>
          ) : null}
        </header>
        <a href={postUrl} target="_blank" rel="noopener noreferrer" className="ix-post-mainlink">
          <p className="ix-post-text">{tweet.text}</p>
        </a>
        <footer className="ix-post-meta">
          <a href={postUrl} target="_blank" rel="noopener noreferrer" className="ix-meta-link">
            ⇄ {tweet.retweets.toLocaleString()}
          </a>
          <a href={postUrl} target="_blank" rel="noopener noreferrer" className="ix-meta-link">
            ♡ {tweet.likes.toLocaleString()}
          </a>
          {tweet.hasMedia ? (
            <a href={postUrl} target="_blank" rel="noopener noreferrer" className="ix-media-badge ix-meta-link">
              Media
            </a>
          ) : null}
        </footer>
      </div>
    </article>
  );
}

const NAV = [
  { id: "home", label: "Home", Icon: IconHome, active: false },
  { id: "search", label: "Explore", Icon: IconSearch, active: true },
  { id: "notifications", label: "Notifications", Icon: IconBell, active: false },
  { id: "chat", label: "Messages", Icon: IconChat, active: false },
  { id: "grok", label: "Grok", Icon: IconSparkles, active: false },
  { id: "premium", label: "Premium", Icon: IconSparkles, active: false },
  { id: "bookmarks", label: "Bookmarks", Icon: IconBookmark, active: false },
  { id: "profile", label: "Profile", Icon: IconUser, active: false }
] as const;

export function App() {
  const defaultQuery =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("q")?.trim() || ""
      : "";

  const [q, setQ] = useState(defaultQuery || "test");
  const [recencyWeight, setRecencyWeight] = useState(0.78);
  const [strictMatch, setStrictMatch] = useState(true);
  const [source, setSource] = useState<"mock" | "live">("mock");
  const [maxResults, setMaxResults] = useState(35);
  const [omitRetweets, setOmitRetweets] = useState(true);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [platform, setPlatform] = useState<TweetResult[] | null>(null);
  const [refined, setRefined] = useState<TweetResult[] | null>(null);
  const [meta, setMeta] = useState<
    | (Pick<ComparePayload, "corpusSize" | "source" | "note" | "omitRetweets"> & {
        liveAuth?: ComparePayload["liveAuth"];
      })
    | null
  >(null);
  const [bearerConfigured, setBearerConfigured] = useState<boolean | null>(null);
  const [liveSearchReady, setLiveSearchReady] = useState<boolean | null>(null);
  const [oauthClientConfigured, setOauthClientConfigured] = useState<boolean | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  /** null = still checking */
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);

  /** Session-persisted: user passed X-style landing or OAuth */
  const [enteredApp, setEnteredApp] = useState(
    () => typeof window !== "undefined" && sessionStorage.getItem(ENTERED_KEY) === "1"
  );

  const [mainTab, setMainTab] = useState<MainTab>("top");
  const [topRank, setTopRank] = useState<"platform" | "refined">("platform");

  const loadApiStatus = useCallback(async () => {
    try {
      const h = await fetch(apiUrlAbsolute("/api/health"));
      if (!h.ok) throw new Error(`health_http_${h.status}`);
      const ht = await h.text();
      let hj: {
        ok?: boolean;
        error?: string;
        twitterBearerConfigured?: boolean;
        twitterLiveSearchReady?: boolean;
        twitterOAuthClientConfigured?: boolean;
      };
      try {
        hj = JSON.parse(ht) as typeof hj;
      } catch {
        throw new Error("health_not_json");
      }
      if (hj?.ok === false) throw new Error(hj.error || "health_failed");

      setApiReachable(true);
      setBearerConfigured(Boolean(hj.twitterBearerConfigured));
      setLiveSearchReady(Boolean(hj.twitterLiveSearchReady));
      setOauthClientConfigured(Boolean(hj.twitterOAuthClientConfigured));

      const mr = await fetch(apiUrlAbsolute("/api/me"));
      if (!mr.ok) throw new Error(`me_http_${mr.status}`);
      const mt = await mr.text();
      try {
        setMe(mt ? (JSON.parse(mt) as MeResponse) : null);
      } catch {
        setMe({ connected: false });
      }
    } catch {
      setApiReachable(false);
      setMe(null);
      setBearerConfigured(null);
      setLiveSearchReady(null);
      setOauthClientConfigured(null);
    }
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    let strip = false;
    if (sp.has("x_connected")) {
      strip = true;
      sp.delete("x_connected");
      sessionStorage.setItem(ENTERED_KEY, "1");
      setEnteredApp(true);
    }
    if (sp.has("x_auth_error")) {
      const m = sp.get("x_auth_error");
      if (m) setErr(decodeURIComponent(m));
      else setErr("Sign-in failed");
      sp.delete("x_auth_error");
      strip = true;
    }
    if (strip) {
      const qs = sp.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    }
    void loadApiStatus();
  }, [loadApiStatus]);

  useEffect(() => {
    if (me?.connected === true) {
      sessionStorage.setItem(ENTERED_KEY, "1");
      setEnteredApp(true);
    }
  }, [me]);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const qs = sp.get("source");
    if (qs === "live" || qs === "mock") setSource(qs);
    const qt = sp.get("q")?.trim();
    if (qt) setQ(qt);
    const mt = sp.get("tab") as MainTab | null;
    if (mt && ["top", "latest", "people", "media", "lists"].includes(mt)) setMainTab(mt);
  }, []);

  const corpusForDerivatives = platform ?? refined ?? [];

  const feedPosts = useMemo(() => {
    if (!platform || !refined) return [];
    switch (mainTab) {
      case "top":
        return topRank === "platform" ? platform : refined;
      case "latest":
        return sortLatest(platform);
      case "media":
        return sortLatest(platform).filter((t) => t.hasMedia);
      default:
        return [];
    }
  }, [platform, refined, mainTab, topRank]);

  const subtitle = useMemo(
    () =>
      "Stronger textual + phrase match + recency versus engagement-heavy ordering—same corpus, transparent scores.",
    []
  );

  async function run() {
    const query = q.trim();
    if (!query) return;

    setLoading(true);
    setErr(null);

    try {
      const payload = await fetchCompare({
        q: query,
        source,
        recencyWeight,
        strictMatch,
        maxResults,
        omitRetweets
      });
      setPlatform(payload.platform_style ?? []);
      setRefined(payload.refined ?? []);
      setMeta({
        corpusSize: payload.corpusSize,
        source: payload.source,
        note: payload.note,
        omitRetweets: payload.omitRetweets,
        liveAuth: payload.liveAuth
      });
      const nu = new URL(window.location.href);
      nu.searchParams.set("q", query);
      nu.searchParams.set("source", source);
      nu.searchParams.set("tab", mainTab);
      window.history.replaceState({}, "", nu.toString());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  function updateUrlTab(tab: MainTab) {
    setMainTab(tab);
    const nu = new URL(window.location.href);
    if (q.trim()) nu.searchParams.set("q", q.trim());
    nu.searchParams.set("tab", tab);
    window.history.replaceState({}, "", nu.toString());
  }

  const TAB_LABELS: { key: MainTab; label: string }[] = [
    { key: "top", label: "Top" },
    { key: "latest", label: "Latest" },
    { key: "people", label: "People" },
    { key: "media", label: "Media" },
    { key: "lists", label: "Lists" }
  ];

  const peopleRows = corpusForDerivatives.length ? uniquePeople(corpusForDerivatives) : [];

  return (
    <>
      {apiReachable === false ? (
        <div className="ix-api-banner" role="alert">
          <strong className="ix-api-banner-title">API server not reachable.</strong>
          <span className="ix-api-banner-body">
            {apiOrigin() ? (
              <>
                The UI is calling <code>{apiUrlAbsolute("/api/health")}</code> but got no response. Confirm your API
                host is up and CORS is allowed for <code>{typeof window !== "undefined" ? window.location.origin : ""}</code>
                .
              </>
            ) : (
              <>
                This app proxies <code>/api</code> to <code>http://localhost:3847</code>. From the project root run{" "}
                <code>npm run dev</code> (starts Vite + API). If you only started the frontend, run{" "}
                <code>npm run dev:server</code> in another terminal.
              </>
            )}
          </span>
        </div>
      ) : null}
      {!enteredApp ? (
        <XAuthLanding
          apiReachable={apiReachable}
          oauthClientConfigured={oauthClientConfigured}
          authError={err}
          onDismissAuthError={() => setErr(null)}
          onContinue={() => {
            sessionStorage.setItem(ENTERED_KEY, "1");
            setEnteredApp(true);
          }}
        />
      ) : (
        <div className="ix-app">
      <aside className="ix-rail ix-rail--left">
        <div className="ix-brand">
          <span className="ix-logo-mark" title="iFixedX">
            <IconLogoX />
          </span>
          <span className="ix-wordmark">iFixedX</span>
        </div>
        <nav className="ix-nav" aria-label="Primary">
          {NAV.map(({ id, label, Icon, active }) => (
            <a
              key={id}
              href="#"
              className={`ix-nav-link ${active ? "ix-nav-link--active" : ""}`}
              onClick={(e) => e.preventDefault()}
            >
              <span className="ix-nav-icon">
                <Icon />
              </span>
              <span className="ix-nav-label">{label}</span>
            </a>
          ))}
          <button type="button" className="ix-more ix-nav-link" onClick={() => {}}>
            <span className="ix-nav-icon">
              <IconDots />
            </span>
            <span className="ix-nav-label">More</span>
          </button>
        </nav>
        <button type="button" className="ix-post-big">
          Post
        </button>
        <div
          className={`ix-me${me?.connected === true ? "" : " ix-me--guest"}`}
          role={me?.connected === true ? undefined : "button"}
          tabIndex={me?.connected === true ? -1 : 0}
          onClick={() => {
            if (me?.connected === true) return;
            window.location.href = apiUrlAbsolute("/api/auth/x/login");
          }}
          onKeyDown={(e) => {
            if (me?.connected === true) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              window.location.href = apiUrlAbsolute("/api/auth/x/login");
            }
          }}
        >
          {me?.connected === true ? (
            <>
              <div className="ix-avatar ix-avatar--sm">
                {"username" in me && me.username ? initials(me.name ?? "", me.username) : "✓"}
              </div>
              <div className="ix-me-text">
                <div className="ix-name">
                  {"username" in me && me.username ? me.name || me.username : "Signed in"}
                </div>
                <div className="ix-handle">
                  {"username" in me && me.username ? (
                    <>
                      @{me.username}
                      {me.profileUrl ? (
                        <>
                          {" "}
                          ·{" "}
                          <a
                            href={me.profileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ix-link-mini"
                            onClick={(ev) => ev.stopPropagation()}
                          >
                            open
                          </a>
                        </>
                      ) : null}
                    </>
                  ) : (
                    "OAuth tokens on this machine"
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="ix-avatar ix-avatar--sm">+</div>
              <div className="ix-me-text">
                <div className="ix-name">Guest</div>
                <div className="ix-handle">Sign in with X</div>
              </div>
            </>
          )}
          <IconDots />
        </div>
      </aside>

      <main className="ix-main">
        <header className="ix-main-head">
          <div className="ix-search-shell">
            <IconSearch />
            <input
              className="ix-search-input"
              type="text"
              value={q}
              placeholder="Search"
              aria-label="Search query"
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void run();
              }}
            />
            <button
              type="button"
              className="ix-search-go"
              disabled={loading || !q.trim()}
              onClick={() => void run()}
            >
              {loading ? "…" : "Search"}
            </button>
          </div>
          {meta ? (
            <p className="ix-corpus-hint">
              {meta.source === "live" ? "Live API" : "Mock"} · {meta.corpusSize} posts
              {meta.source === "live" && meta.liveAuth === "user_oauth"
                ? " · token: your X session"
                : meta.source === "live" && meta.liveAuth === "app_bearer"
                  ? " · token: app bearer"
                  : null}
              {meta.omitRetweets ? " · −RT" : ""}
              {meta.note ? <> · {meta.note}</> : null}
            </p>
          ) : null}
        </header>

        <nav className="ix-tabs" role="tablist" aria-label="Search filters">
          {TAB_LABELS.map(({ key, label }) => (
            <button
              key={key}
              role="tab"
              type="button"
              className={`ix-tab ${mainTab === key ? "ix-tab--on" : ""}`}
              aria-selected={mainTab === key}
              onClick={() => updateUrlTab(key)}
            >
              {label}
            </button>
          ))}
        </nav>

        {mainTab === "top" ? (
          <div className="ix-rank-strip">
            <span className="ix-rank-strip-label">Ranking for Top:</span>
            <button
              type="button"
              className={topRank === "platform" ? "ix-chip ix-chip--on" : "ix-chip"}
              onClick={() => setTopRank("platform")}
            >
              Default (engagement-style)
            </button>
            <button
              type="button"
              className={topRank === "refined" ? "ix-chip ix-chip--ifix" : "ix-chip"}
              onClick={() => setTopRank("refined")}
            >
              iFixedX rank
            </button>
          </div>
        ) : null}

        <div className="ix-feed">
          {err ? (
            <div className="ix-empty ix-error">{err}</div>
          ) : !platform?.length ? (
            <div className="ix-empty">
              <h2 className="ix-empty-title">Search X (reimagined)</h2>
              <p className="ix-empty-body">
                Enter a query and press Search — we pull a corpus (mock or X API v2 Recent Search),
                then re-rank with iFixedX. Use Top → iFixed rank to compare ordering.
              </p>
            </div>
          ) : mainTab === "people" ? (
            peopleRows.length === 0 ? (
              <div className="ix-empty">No people in this corpus.</div>
            ) : (
              <ul className="ix-people">
                {peopleRows.map((p) => {
                  const href = xProfileUrl(p.handle);
                  return (
                  <li key={p.handle} className="ix-people-row">
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ix-avatar ix-avatar-link"
                      aria-hidden
                    >
                      {initials(p.author, p.handle)}
                    </a>
                    <div>
                      <a href={href} target="_blank" rel="noopener noreferrer" className="ix-name ix-link-plain">
                        {p.author}
                      </a>
                      <div>
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ix-handle ix-link-plain"
                        >
                          @{p.handle}
                        </a>
                      </div>
                    </div>
                    <a className="ix-follow" href={href} target="_blank" rel="noopener noreferrer">
                      Profile
                    </a>
                  </li>
                  );
                })}
              </ul>
            )
          ) : mainTab === "lists" ? (
            <div className="ix-placeholder">
              <strong>Lists</strong>
              <p> parity later — wired for layout only.</p>
            </div>
          ) : mainTab === "media" && !feedPosts.length ? (
            <div className="ix-empty">No posts with media in this result set.</div>
          ) : (
            <>
              {feedPosts.map((t) => (
                <TweetCard key={`${mainTab}-${t.id}`} tweet={t} showScore={mainTab === "top"} />
              ))}
            </>
          )}
        </div>

        {mainTab === "top" && platform?.length && refined?.length ? (
          <aside className="ix-compare-mini" aria-label="Legend">
            <span className="ix-legend-muted">{subtitle}</span>
          </aside>
        ) : null}
      </main>

      <aside className="ix-rail ix-rail--right">
        <div className="ix-widget">
          <h3 className="ix-widget-title">X account</h3>
          {apiReachable === false ? (
            <p className="ix-muted" style={{ marginTop: 0 }}>
              Start the API (<code>npm run dev</code>) to enable sign-in and live search checks.
            </p>
          ) : me?.connected === true ? (
            <>
              <p className="ix-muted" style={{ marginTop: 0 }}>
                Signed in{" "}
                {"username" in me && me.username ? (
                  <>
                    as <strong style={{ color: "var(--ix-text)" }}>@{me.username}</strong>
                  </>
                ) : (
                  <span> — OAuth tokens on this machine</span>
                )}
              </p>
              <button
                type="button"
                className="ix-chip"
                style={{ width: "100%", marginTop: 8 }}
                onClick={() =>
                  void fetch(apiUrlAbsolute("/api/auth/x/logout"), { method: "POST" }).then(() => void loadApiStatus())
                }
              >
                Disconnect
              </button>
            </>
          ) : (
            <>
              <p className="ix-muted" style={{ marginTop: 0 }}>
                Sign in with OAuth so live search can use <strong>your</strong> user access token (with{" "}
                <code>tweet.read</code> / <code>users.read</code> / <code>offline.access</code>).
              </p>
              <button
                type="button"
                className="ix-widget-cta"
                style={{ background: "var(--ix-accent)", color: "#fff" }}
                disabled={oauthClientConfigured === false}
                onClick={() => {
                  window.location.href = apiUrlAbsolute("/api/auth/x/login");
                }}
              >
                Sign in with X
              </button>
              {oauthClientConfigured === false ? (
                <p className="ix-warn" style={{ marginBottom: 0 }}>
                  Add <code>TWITTER_CLIENT_ID</code> (and callback URL in the developer portal) — see{" "}
                  <code>.env.example</code>. This notice is unrelated to API port errors.
                </p>
              ) : null}
            </>
          )}
        </div>

        <div className="ix-widget">
          <h3 className="ix-widget-title">Ranking lab</h3>
          <label className="ix-field">
            <span>Corpus</span>
            <select value={source} onChange={(e) => setSource(e.target.value === "live" ? "live" : "mock")}>
              <option value="mock">Mock (offline)</option>
              <option value="live">X API Recent Search</option>
            </select>
          </label>
          {source === "live" && liveSearchReady === false ? (
            <p className="ix-warn">
              Live search unavailable: Sign in with X <strong>or</strong> set <code>TWITTER_BEARER_TOKEN</code> in
              server <code>.env</code>.
            </p>
          ) : null}
          <label className="ix-field ix-field-inline">
            <span>Posts</span>
            <input
              type="number"
              min={10}
              max={100}
              value={maxResults}
              onChange={(e) => setMaxResults(Number(e.target.value))}
            />
          </label>
          <label className="ix-check">
            <input
              type="checkbox"
              checked={omitRetweets}
              onChange={(e) => setOmitRetweets(e.target.checked)}
            />
            <span>Omit retweets</span>
          </label>
          <label className="ix-field">
            <span>Recency {recencyWeight.toFixed(2)}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={recencyWeight}
              onChange={(e) => setRecencyWeight(Number(e.target.value))}
            />
          </label>
          <label className="ix-check">
            <input
              type="checkbox"
              checked={strictMatch}
              onChange={(e) => setStrictMatch(e.target.checked)}
            />
            <span>Strict anti-spam</span>
          </label>
          <button type="button" className="ix-widget-cta" disabled={loading} onClick={() => void run()}>
            Refresh ranking
          </button>
        </div>

        <div className="ix-widget ix-widget-soft">
          <h3 className="ix-widget-title">Search filters</h3>
          <p className="ix-muted">People: Anyone</p>
          <p className="ix-muted">Location: Anywhere</p>
          <a className="ix-link" href="https://developer.x.com/" target="_blank" rel="noreferrer">
            X API docs
          </a>
        </div>

        <div className="ix-widget ix-widget-soft">
          <h3 className="ix-widget-title">What’s fixing</h3>
          <p className="ix-muted">
            Typed search mixes tabs and graphs; Earlybird OSS covers index ideas, not this UI. Here we fetch a
            corpus and own the rank — starting point for tighter relevance.
          </p>
        </div>
      </aside>
    </div>
      )}
    </>
  );
}
