const RECENT_SEARCH = "https://api.twitter.com/2/tweets/search/recent";
/** Build Recent Search query; keeps user text; trims length for API limits. */
export function buildRecentSearchQuery(userQuery, opts) {
    const trimmed = userQuery.trim().slice(0, 400);
    const base = trimmed.length ? trimmed : "\"\"";
    const q = opts.omitRetweets ? `${base} -is:retweet` : base;
    return q.length > 512 ? q.slice(0, 512) : q;
}
function inferTags(text) {
    const tags = [];
    const hashtags = text.match(/#[\w\u00c0-\u024f]+/gi) ?? [];
    if (hashtags.length >= 4)
        tags.push("hashtag-heavy");
    if (/\b(follow|giveaway|free|click\s*here|trial)\b/i.test(text))
        tags.push("promo-shaped");
    return tags;
}
/**
 * Recent Search (POST / tweets from last ~7 days, app Bearer token).
 * @see https://developer.x.com/en/docs/twitter-api/tweets/search/quick-start/recent-search
 */
export async function fetchRecentPostsAsTweets(bearerToken, userQuery, maxResults, omitRetweets) {
    const query = buildRecentSearchQuery(userQuery, { omitRetweets });
    const max = Math.min(100, Math.max(10, Math.floor(maxResults)));
    const u = new URL(RECENT_SEARCH);
    u.searchParams.set("query", query);
    u.searchParams.set("max_results", String(max));
    u.searchParams.set("tweet.fields", "created_at,public_metrics,author_id,attachments,conversation_id");
    u.searchParams.set("expansions", "author_id");
    const res = await fetch(u.toString(), {
        headers: {
            Authorization: `Bearer ${bearerToken}`,
            "User-Agent": "iFixedX/1.0 (ranking prototype)"
        }
    });
    const body = (await res.json());
    if (!res.ok || body.errors?.length) {
        const msg = body.errors?.map((e) => e.detail || e.title).filter(Boolean).join(" • ") ||
            `X API error (${res.status})`;
        throw new Error(msg);
    }
    const users = new Map();
    for (const user of body.includes?.users ?? []) {
        users.set(user.id, user);
    }
    const tweets = [];
    for (const tw of body.data ?? []) {
        const uinfo = users.get(tw.author_id);
        const metrics = tw.public_metrics;
        const hasMedia = Boolean(tw.attachments?.media_keys?.length);
        tweets.push({
            id: tw.id,
            text: tw.text,
            author: uinfo?.name ?? "Unknown",
            handle: uinfo?.username ?? tw.author_id,
            createdAt: tw.created_at ?? new Date().toISOString(),
            likes: metrics?.like_count ?? 0,
            retweets: metrics?.retweet_count ?? 0,
            hasMedia,
            tags: inferTags(tw.text)
        });
    }
    return tweets;
}
