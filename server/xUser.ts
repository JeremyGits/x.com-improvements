import { getValidUserAccessToken } from "./oauth/tokenService.js";

const USERS_ME = "https://api.twitter.com/2/users/me";

type MePayload = {
  data?: {
    id: string;
    name: string;
    username: string;
    profile_image_url?: string;
  };
  errors?: { detail?: string }[];
};

export async function fetchSignedInProfile(accessToken: string): Promise<{
  id: string;
  name: string;
  username: string;
  profile_image_url?: string;
} | null> {
  const u = new URL(USERS_ME);
  u.searchParams.set("user.fields", "name,username,profile_image_url");

  try {
    const res = await fetch(u.toString(), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "iFixedX/1.0"
      }
    });

    const text = await res.text();
    let body: MePayload;
    try {
      body = JSON.parse(text) as MePayload;
    } catch {
      return null;
    }
    if (!res.ok || !body.data) return null;
    return body.data;
  } catch {
    return null;
  }
}

export async function getMeForApi(env: NodeJS.ProcessEnv) {
  const token = await getValidUserAccessToken(env);
  if (!token) return { connected: false as const };

  const profile = await fetchSignedInProfile(token);
  if (!profile) {
    return { connected: true as const, tokenPresent: true as const };
  }

  return {
    connected: true as const,
    tokenPresent: true as const,
    id: profile.id,
    name: profile.name,
    username: profile.username,
    profile_image_url: profile.profile_image_url,
    profileUrl: `https://x.com/${encodeURIComponent(profile.username)}`
  };
}
