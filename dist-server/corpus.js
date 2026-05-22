import { fetchRecentPostsAsTweets } from "./xApiV2.js";
import { getValidUserAccessToken } from "./oauth/tokenService.js";
import { loadTweets } from "./search.js";
export async function getAccessTokenForLiveSearch(env) {
    const userTok = await getValidUserAccessToken(env);
    const appBearer = env.TWITTER_BEARER_TOKEN?.trim();
    const token = userTok ?? appBearer ?? null;
    if (!token) {
        throw new Error("Live search needs tokens: use “Sign in with X” in the app, or set TWITTER_BEARER_TOKEN in the server .env (see .env.example).");
    }
    return token;
}
export async function resolveCorpus(options) {
    if (options.source === "mock")
        return loadTweets();
    const token = await getAccessTokenForLiveSearch(options.env);
    return fetchRecentPostsAsTweets(token, options.query, options.maxResults, options.omitRetweets);
}
