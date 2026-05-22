import { getValidUserAccessToken } from "./oauth/tokenService.js";
const USERS_ME = "https://api.twitter.com/2/users/me";
export async function fetchSignedInProfile(accessToken) {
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
        let body;
        try {
            body = JSON.parse(text);
        }
        catch {
            return null;
        }
        if (!res.ok || !body.data)
            return null;
        return body.data;
    }
    catch {
        return null;
    }
}
export async function getMeForApi(env) {
    const token = await getValidUserAccessToken(env);
    if (!token)
        return { connected: false };
    const profile = await fetchSignedInProfile(token);
    if (!profile) {
        return { connected: true, tokenPresent: true };
    }
    return {
        connected: true,
        tokenPresent: true,
        id: profile.id,
        name: profile.name,
        username: profile.username,
        profile_image_url: profile.profile_image_url,
        profileUrl: `https://x.com/${encodeURIComponent(profile.username)}`
    };
}
