const PROFILE_FIELDS = new Set(["display_name", "bio", "avatar_url", "website_url"]);

function boundedText(value, field, maxLength) {
  if (value === null) return null;
  if (typeof value !== "string") throw new TypeError(`${field} must be a string or null`);
  const normalized = value.trim();
  if (normalized.length > maxLength) throw new RangeError(`${field} is too long`);
  return normalized || null;
}

function safeHttpsUrl(value, field) {
  const normalized = boundedText(value, field, 2048);
  if (normalized === null) return null;
  let url;
  try { url = new URL(normalized); } catch { throw new TypeError(`${field} must be a valid HTTPS URL`); }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new TypeError(`${field} must be a credential-free HTTPS URL`);
  }
  return url.toString();
}

/**
 * Accepts only the editable public-profile fields. Authentication identifiers,
 * moderation flags, counters, and private metadata are intentionally excluded.
 */
export function normalizeCreatorProfilePatch(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("creator profile patch must be an object");
  }
  const keys = Object.keys(input);
  if (keys.length === 0) throw new TypeError("creator profile patch is empty");
  for (const key of keys) {
    if (!PROFILE_FIELDS.has(key)) throw new TypeError(`creator profile field is not editable: ${key}`);
  }
  const patch = {};
  if (Object.hasOwn(input, "display_name")) patch.display_name = boundedText(input.display_name, "display_name", 60);
  if (Object.hasOwn(input, "bio")) patch.bio = boundedText(input.bio, "bio", 500);
  if (Object.hasOwn(input, "avatar_url")) patch.avatar_url = safeHttpsUrl(input.avatar_url, "avatar_url");
  if (Object.hasOwn(input, "website_url")) patch.website_url = safeHttpsUrl(input.website_url, "website_url");
  return patch;
}

/** Return only explicitly public profile fields; never spread a database row. */
export function toPublicCreatorProfile(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  if (typeof row.id !== "string" || typeof row.username !== "string") return null;
  return {
    id: row.id,
    username: row.username,
    display_name: typeof row.display_name === "string" ? row.display_name : null,
    bio: typeof row.bio === "string" ? row.bio : null,
    avatar_url: typeof row.avatar_url === "string" ? row.avatar_url : null,
    website_url: typeof row.website_url === "string" ? row.website_url : null,
  };
}

export function assertGameOwner(game, userId) {
  if (!game || typeof game !== "object" || typeof userId !== "string" || !userId) {
    throw new TypeError("game and authenticated user are required");
  }
  if (typeof game.creator_id !== "string" || game.creator_id !== userId) {
    const error = new Error("game is not owned by the authenticated creator");
    error.code = "GAME_NOT_OWNED";
    throw error;
  }
  return game;
}

export function normalizePublicationTransition({ currentStatus, action, buildSha256 }) {
  if (action === "publish") {
    if (currentStatus !== "VALIDATED") {
      throw new Error("only a validated game build can be published");
    }
    if (typeof buildSha256 !== "string" || !/^[a-f0-9]{64}$/i.test(buildSha256)) {
      throw new TypeError("publishing requires a valid SHA-256 build hash");
    }
    return { status: "PUBLISHED", build_sha256: buildSha256.toLowerCase() };
  }
  if (action === "unpublish") {
    if (currentStatus !== "PUBLISHED") {
      throw new Error("only a published game can be unpublished");
    }
    return { status: "VALIDATED" };
  }
  throw new TypeError("publication action must be publish or unpublish");
}
