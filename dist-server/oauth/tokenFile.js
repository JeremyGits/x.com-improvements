import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { DATA_DIR, OAUTH_TOKEN_FILE } from "./paths.js";
export async function readOAuthTokens() {
    try {
        const raw = await readFile(OAUTH_TOKEN_FILE, "utf8");
        const j = JSON.parse(raw);
        if (!j?.access_token)
            return null;
        return j;
    }
    catch {
        return null;
    }
}
/** Sync hint for `/api/health` (checks for a persisted user session file). */
export function oauthTokensProbablyPresent() {
    try {
        if (!existsSync(OAUTH_TOKEN_FILE))
            return false;
        const raw = readFileSync(OAUTH_TOKEN_FILE, "utf8");
        const j = JSON.parse(raw);
        return Boolean(j?.access_token);
    }
    catch {
        return false;
    }
}
export async function writeOAuthTokens(t) {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(OAUTH_TOKEN_FILE, JSON.stringify(t, null, 2), "utf8");
}
export async function deleteOAuthTokens() {
    try {
        await unlink(OAUTH_TOKEN_FILE);
    }
    catch {
        /* no file */
    }
}
/** Guard against path tricks if ever derived from input (not currently). */
export function isUnderData(file) {
    const resolved = path.resolve(file);
    return resolved.startsWith(path.resolve(DATA_DIR));
}
