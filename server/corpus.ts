import { fetchRecentPostsAsTweets } from "./xApiV2.js";
import { getValidUserAccessToken } from "./oauth/tokenService.js";
import { loadTweets, type Tweet } from "./search.js";

export type CorpusSource = "mock" | "live";

export async function getAccessTokenForLiveSearch(env: NodeJS.ProcessEnv): Promise<string> {
  const userTok = await getValidUserAccessToken(env);
  const appBearer = env.TWITTER_BEARER_TOKEN?.trim();
  const token = userTok ?? appBearer ?? null;
  if (!token) {
    throw new Error(
      "Live search needs tokens: use “Sign in with X” in the app, or set TWITTER_BEARER_TOKEN in the server .env (see .env.example)."
    );
  }
  return token;
}

export async function resolveCorpus(options: {
  source: CorpusSource;
  /** Used when source === live */
  query: string;
  env: NodeJS.ProcessEnv;
  maxResults: number;
  omitRetweets: boolean;
}): Promise<Tweet[]> {
  if (options.source === "mock") return loadTweets();

  const token = await getAccessTokenForLiveSearch(options.env);
  return fetchRecentPostsAsTweets(token, options.query, options.maxResults, options.omitRetweets);
}
