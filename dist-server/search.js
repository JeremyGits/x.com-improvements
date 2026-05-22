import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
let cache = null;
export async function loadTweets() {
    if (cache)
        return cache;
    const raw = await readFile(path.join(__dirname, "seed-tweets.json"), "utf8");
    cache = JSON.parse(raw);
    return cache;
}
function tokenize(s) {
    return s
        .toLowerCase()
        .replace(/https?:\/\/\S+/g, " ")
        .replace(/[@#]/g, " ")
        .split(/[^a-z0-9]+/g)
        .filter((t) => t.length > 1);
}
function termFrequency(tokens) {
    const m = new Map();
    for (const t of tokens)
        m.set(t, (m.get(t) ?? 0) + 1);
    return m;
}
function phraseBonus(textLower, query) {
    const q = query.trim().toLowerCase();
    if (q.length < 2)
        return 0;
    return textLower.includes(q) ? 2.4 : 0;
}
function spamPenalty(text, strict, tags, mode) {
    if (!strict)
        return 0;
    const hashtagCount = (text.match(/#/g) ?? []).length;
    const promo = /\b(free|click here|giveaway|trial|seo|follow me|bots)\b/i.test(text) ? 1.2 : 0;
    let bait = 0;
    if (mode === "refined" &&
        tags.some((t) => /engagement|marketing|spam|promo-shaped|hashtag-heavy/i.test(t))) {
        bait = 1.35;
    }
    return Math.min(4, hashtagCount * 0.35 + promo + bait);
}
function engagementBoost(likes, retweets, mode) {
    const raw = Math.log10(10 + likes) * 0.35 + Math.log10(10 + retweets) * 0.25;
    return mode === "platform_style" ? raw * 1.65 : raw * 0.45;
}
function recencyScore(createdAt, now, weight) {
    if (weight <= 0)
        return 0;
    const ageHours = Math.max(1, (now.getTime() - new Date(createdAt).getTime()) / 36e5);
    const halfLife = 24 * 14;
    const decay = Math.exp(-Math.log(2) * (ageHours / halfLife));
    return decay * 3.2 * weight;
}
function tokenOverlapScore(queryTokens, docTokens) {
    if (!queryTokens.length)
        return 0;
    const docTf = termFrequency(docTokens);
    let s = 0;
    for (const qt of queryTokens) {
        const c = docTf.get(qt) ?? 0;
        if (c > 0)
            s += 1 + Math.log1p(c);
    }
    return s;
}
export function scoreTweet(tweet, query, params, now) {
    const q = query.trim();
    const textLower = tweet.text.toLowerCase();
    const queryTokens = tokenize(q);
    const docTokens = tokenize(tweet.text);
    const overlap = tokenOverlapScore(queryTokens, docTokens);
    const phrase = phraseBonus(textLower, q);
    const spam = spamPenalty(tweet.text, params.strictMatch, tweet.tags, params.mode);
    const engagement = engagementBoost(tweet.likes, tweet.retweets, params.mode);
    const recency = recencyScore(tweet.createdAt, now, params.recencyWeight);
    let score = overlap + phrase + recency + engagement - spam;
    if (params.mode === "refined") {
        if (overlap + phrase < 0.8)
            score *= 0.35;
    }
    const breakdown = {
        overlap,
        phrase,
        recency,
        engagement,
        spam: -spam
    };
    return { score, breakdown };
}
export function rankTweets(corpus, params) {
    const now = new Date();
    const scored = corpus.map((t) => {
        const { score, breakdown } = scoreTweet(t, params.q, params, now);
        return { ...t, score, breakdown };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored;
}
export async function searchTweets(params) {
    const tweets = await loadTweets();
    return rankTweets(tweets, params);
}
