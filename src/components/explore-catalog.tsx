"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type CatalogGame = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  genre: string | null;
  published_at: string | null;
  play_count: number | null;
  creator_username: string | null;
  creator_display_name: string | null;
};

type SortMode = "recent" | "popular" | "az" | "saved";

const SAVED_KEY = "gamespace.saved-games.v1";

export function ExploreCatalog({ games, initialGenre }: { games: CatalogGame[]; initialGenre?: string }) {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState(() => {
    const requested = initialGenre?.trim().toLocaleLowerCase();
    if (!requested) return "All games";
    return games.find((game) => game.genre?.trim().toLocaleLowerCase() === requested)?.genre?.trim() ?? "All games";
  });
  const [sort, setSort] = useState<SortMode>("recent");
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setSavedIds(parsed.filter((value): value is string => typeof value === "string"));
    } catch {
      setSavedIds([]);
    }
  }, []);

  const genres = useMemo(() => {
    const values = Array.from(new Set(games.map((game) => game.genre?.trim()).filter((value): value is string => Boolean(value))));
    return ["All games", ...values.sort((a, b) => a.localeCompare(b))];
  }, [games]);

  const filteredGames = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const result = games.filter((game) => {
      const matchesGenre = genre === "All games" || game.genre === genre;
      const matchesQuery = !normalizedQuery || [game.title, game.description ?? "", game.genre ?? "", game.creator_display_name ?? "", game.creator_username ?? ""]
        .some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
      const matchesSaved = !savedOnly || savedIds.includes(game.id);
      return matchesGenre && matchesQuery && matchesSaved;
    });

    return result.sort((a, b) => {
      if (sort === "popular") return (b.play_count ?? 0) - (a.play_count ?? 0);
      if (sort === "az") return a.title.localeCompare(b.title);
      if (sort === "saved") return Number(savedIds.includes(b.id)) - Number(savedIds.includes(a.id));
      return new Date(b.published_at ?? 0).getTime() - new Date(a.published_at ?? 0).getTime();
    });
  }, [games, genre, query, savedIds, savedOnly, sort]);

  function toggleSaved(gameId: string) {
    setSavedIds((current) => {
      const next = current.includes(gameId) ? current.filter((id) => id !== gameId) : [...current, gameId];
      try {
        window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        // Saving is a convenience; the catalog remains usable when storage is unavailable.
      }
      return next;
    });
  }

  return (
    <>
      <section className="catalog-tools" aria-label="Game discovery tools">
        <label className="catalog-search">
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search games, genres, worlds..." aria-label="Search games" />
          {query ? <button type="button" onClick={() => setQuery("")} aria-label="Clear search">×</button> : null}
        </label>
        <label className="catalog-genre">
          <span className="sr-only">Filter by genre</span>
          <select value={genre} onChange={(event) => setGenre(event.target.value)}>
            {genres.map((item) => <option value={item} key={item}>{item}</option>)}
          </select>
        </label>
      </section>

      <div className="catalog-toolbar">
        <div className="catalog-tabs" aria-label="Sort games">
          <button type="button" className={sort === "recent" && !savedOnly ? "active" : ""} aria-pressed={sort === "recent" && !savedOnly} onClick={() => { setSort("recent"); setSavedOnly(false); }}>Recently added</button>
          <button type="button" className={sort === "popular" && !savedOnly ? "active" : ""} aria-pressed={sort === "popular" && !savedOnly} onClick={() => { setSort("popular"); setSavedOnly(false); }}>Popular</button>
          <button type="button" className={sort === "az" && !savedOnly ? "active" : ""} aria-pressed={sort === "az" && !savedOnly} onClick={() => { setSort("az"); setSavedOnly(false); }}>A–Z</button>
        </div>
        <button type="button" className={savedOnly ? "saved-filter active" : "saved-filter"} aria-pressed={savedOnly} onClick={() => { setSavedOnly((value) => !value); setSort("saved"); }}>
          <span aria-hidden="true">♡</span> Saved ({savedIds.length})
        </button>
      </div>

      <div className="catalog-result-line" aria-live="polite" aria-atomic="true">
        <span>{filteredGames.length} {filteredGames.length === 1 ? "game" : "games"} found</span>
        {query || genre !== "All games" || savedOnly ? <button type="button" onClick={() => { setQuery(""); setGenre("All games"); setSavedOnly(false); setSort("recent"); }}>Clear filters</button> : <span>Discover community creations</span>}
      </div>

      {filteredGames.length > 0 ? (
        <div className="game-grid explore-grid">
          {filteredGames.map((game, index) => {
            const saved = savedIds.includes(game.id);
            const tone = ["neon", "ocean", "kingdom", "ember"][index % 4];
            return (
              <article className="game-card published-game-card" key={game.id}>
                <Link href={`/games/${game.slug}`} className={`game-art ${tone} catalog-game-art`}>
                  <span className="game-tag">{(game.play_count ?? 0) > 0 ? "COMMUNITY FAVOURITE" : "NEW RELEASE"}</span>
                  <span className="game-symbol">▶</span>
                  <span className="game-art-word">{game.genre || "BROWSER GAME"}</span>
                </Link>
                <div className="game-info">
                  <div className="catalog-game-copy">
                    <Link href={`/games/${game.slug}`}><h3>{game.title}</h3></Link>
                    <span>{(game.genre || "GAME").toUpperCase()} · {(game.play_count ?? 0).toLocaleString("en-IN")} LAUNCHES</span>
                    <p className="catalog-game-description">{game.description || "A community-created game. Open the game page to learn more and play when its runtime is ready."}</p>
                    {game.creator_username ? <Link className="catalog-creator-link" href={`/creators/${game.creator_username}`} onClick={(event) => event.stopPropagation()}>by {game.creator_display_name || game.creator_username}</Link> : null}
                  </div>
                  <button type="button" className={saved ? "save-game saved" : "save-game"} onClick={() => toggleSaved(game.id)} aria-label={saved ? `Remove ${game.title} from saved games` : `Save ${game.title}`} aria-pressed={saved}>{saved ? "♥" : "♡"}</button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="catalog-empty catalog-no-results">
          <span className="section-kicker">NO MATCHES</span>
          <h2>{savedOnly ? "No saved games yet." : "No games found."}</h2>
          <p>{savedOnly ? "Save games with the heart icon and they will appear here on this device." : "Try another search or clear a filter to explore more community games."}</p>
          <button type="button" onClick={() => { setQuery(""); setGenre("All games"); setSavedOnly(false); setSort("recent"); }}>Show all games</button>
        </section>
      )}
    </>
  );
}
