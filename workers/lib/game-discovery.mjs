const SORTS = new Set(["newest", "popular", "title"]);
const MAX_PAGE_SIZE = 50;
const MAX_OFFSET = 100000;

function cleanString(value, field, maxLength) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new TypeError(`${field} must be a string`);
  const normalized = value.trim();
  if (normalized.length > maxLength) throw new RangeError(`${field} is too long`);
  return normalized;
}

export function normalizeGameDiscoveryQuery(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("discovery query must be an object");
  const search = cleanString(input.search, "search", 100);
  const category = cleanString(input.category, "category", 40).toLowerCase();
  const sort = input.sort ?? "newest";
  if (!SORTS.has(sort)) throw new TypeError("unsupported game sort");
  const rawLimit = input.limit ?? 20;
  const rawOffset = input.offset ?? 0;
  if (!Number.isSafeInteger(rawLimit) || rawLimit < 1) throw new TypeError("limit must be a positive integer");
  if (!Number.isSafeInteger(rawOffset) || rawOffset < 0) throw new TypeError("offset must be a non-negative integer");
  return { search: search.toLocaleLowerCase("en"), category, sort, limit: Math.min(rawLimit, MAX_PAGE_SIZE), offset: Math.min(rawOffset, MAX_OFFSET) };
}

export function toPublicGameCard(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  if (typeof row.id !== "string" || typeof row.title !== "string") return null;
  if (row.status !== "PUBLISHED" || row.visibility === "PRIVATE") return null;
  return {
    id: row.id,
    title: row.title,
    description: typeof row.description === "string" ? row.description : "",
    category: typeof row.category === "string" ? row.category : "other",
    thumbnail_url: typeof row.thumbnail_url === "string" ? row.thumbnail_url : null,
    creator: row.creator && typeof row.creator.username === "string"
      ? { username: row.creator.username, display_name: typeof row.creator.display_name === "string" ? row.creator.display_name : null }
      : null,
    published_at: typeof row.published_at === "string" ? row.published_at : null,
    play_count: Number.isSafeInteger(row.play_count) && row.play_count >= 0 ? row.play_count : 0,
  };
}

function compareText(a, b) { return a.localeCompare(b, "en", { sensitivity: "base" }); }

export function discoverPublicGames(rows, queryInput = {}) {
  if (!Array.isArray(rows)) throw new TypeError("games must be an array");
  const query = normalizeGameDiscoveryQuery(queryInput);
  const cards = rows.map(toPublicGameCard).filter(Boolean).filter((game) => {
    const matchesSearch = !query.search || [game.title, game.description, game.creator?.username ?? ""]
      .some((value) => value.toLocaleLowerCase("en").includes(query.search));
    return matchesSearch && (!query.category || game.category.toLowerCase() === query.category);
  });
  cards.sort((a, b) => {
    if (query.sort === "popular") return b.play_count - a.play_count || compareText(a.title, b.title) || a.id.localeCompare(b.id);
    if (query.sort === "title") return compareText(a.title, b.title) || a.id.localeCompare(b.id);
    return (Date.parse(b.published_at ?? "") || 0) - (Date.parse(a.published_at ?? "") || 0) || a.id.localeCompare(b.id);
  });
  const total = cards.length;
  const items = cards.slice(query.offset, query.offset + query.limit);
  return { items, page: { limit: query.limit, offset: query.offset, total, has_more: query.offset + items.length < total } };
}
