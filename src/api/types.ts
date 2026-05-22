export type TweetResult = {
  id: string;
  text: string;
  author: string;
  handle: string;
  createdAt: string;
  likes: number;
  retweets: number;
  hasMedia: boolean;
  tags: string[];
  score: number;
  breakdown: Record<string, number>;
};

export type ComparePayload = {
  query: string;
  source: "mock" | "live";
  corpusSize: number;
  omitRetweets?: boolean;
  twitterBearerConfigured?: boolean;
  twitterUserTokensPresent?: boolean;
  twitterLiveSearchReady?: boolean;
  liveAuth?: "user_oauth" | "app_bearer" | null;
  platform_style: TweetResult[];
  refined: TweetResult[];
  note?: string;
  error?: string;
};

export type MeResponse =
  | { connected: false; error?: string }
  | {
      connected: true;
      tokenPresent: true;
      id?: string;
      name?: string;
      username?: string;
      profile_image_url?: string;
      profileUrl?: string;
    };
