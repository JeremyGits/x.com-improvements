import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** Project-root `data/` (gitignored token file lives here). */
export const DATA_DIR = path.resolve(here, "../../data");

export const OAUTH_TOKEN_FILE = path.join(DATA_DIR, "oauth-tokens.json");
