"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Review = {
  id: string;
  rating: number;
  body: string;
  created_at: string;
  author_username: string;
  author_display_name: string;
  helpful_count: number;
};

export function CommunityInteractions({ gameId, creatorUsername }: { gameId: string; creatorUsername: string | null }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [average, setAverage] = useState<number | null>(null);
  const [reviewCount, setReviewCount] = useState(0);
  const [following, setFollowing] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const supabase = createClient();
    const [{ data: reviewData }, { data: summary }, { data: auth }] = await Promise.all([
      supabase.from("approved_game_reviews").select("id,game_id,rating,body,created_at,author_username,author_display_name,helpful_count").eq("game_id", gameId).order("created_at", { ascending: false }).limit(30),
      supabase.from("game_review_summaries").select("average_rating,review_count").eq("game_id", gameId).maybeSingle(),
      supabase.auth.getUser(),
    ]);
    setReviews((reviewData ?? []) as Review[]);
    setAverage(summary?.average_rating == null ? null : Number(summary.average_rating));
    setReviewCount(Number(summary?.review_count ?? 0));
    setSignedIn(Boolean(auth.user));
    if (auth.user) {
      const { data: ownReview } = await supabase.from("game_reviews").select("rating,body").eq("game_id", gameId).eq("author_id", auth.user.id).maybeSingle();
      if (ownReview) { setRating(ownReview.rating); setBody(ownReview.body); }
      if (creatorUsername) {
        const { data } = await supabase.rpc("is_following_creator", { p_username: creatorUsername });
        setFollowing(Boolean(data));
      }
    }
  }, [gameId, creatorUsername]);

  useEffect(() => { void load(); }, [load]);

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in to leave a rating or review.");
      const cleanBody = body.trim();
      if (cleanBody.length > 1000) throw new Error("Review must be 1,000 characters or fewer.");
      const { error: saveError } = await supabase.from("game_reviews").upsert({
        game_id: gameId, author_id: auth.user.id, rating, body: cleanBody, moderation_status: "PENDING",
      }, { onConflict: "game_id,author_id" });
      if (saveError) throw saveError;
      setMessage("Your review was submitted for moderation. It will appear publicly after approval.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not submit review."); }
    finally { setBusy(false); }
  }

  async function toggleFollow() {
    if (!creatorUsername) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in to follow creators.");
      const { error: actionError } = await supabase.rpc(following ? "unfollow_creator" : "follow_creator", { p_username: creatorUsername });
      if (actionError) throw actionError;
      setFollowing(!following);
      setMessage(following ? "Creator unfollowed." : "You are now following this creator.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update follow."); }
    finally { setBusy(false); }
  }

  async function voteHelpful(reviewId: string) {
    setError(""); setMessage("");
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sign in to vote on reviews."); return; }
    const { error: voteError } = await supabase.from("review_helpful_votes").insert({ review_id: reviewId, voter_id: auth.user.id });
    if (voteError && voteError.code !== "23505") { setError(voteError.message); return; }
    await load();
  }

  async function report(targetType: "GAME" | "REVIEW", targetId: string) {
    const reason = window.prompt("Report reason: SPAM, HARASSMENT, INAPPROPRIATE, COPYRIGHT, MISLEADING, or OTHER");
    if (!reason) return;
    const normalized = reason.trim().toUpperCase();
    if (!["SPAM","HARASSMENT","INAPPROPRIATE","COPYRIGHT","MISLEADING","OTHER"].includes(normalized)) { setError("Choose one of the listed report reasons."); return; }
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sign in to submit a report."); return; }
    const payload = { reporter_id: auth.user.id, target_type: targetType, reason: normalized, ...(targetType === "GAME" ? { target_game_id: gameId } : { target_review_id: targetId }) };
    const { error: reportError } = await supabase.from("community_reports").insert(payload as never);
    if (reportError) setError(reportError.message); else setMessage("Report submitted. Thank you for helping keep the community safe.");
  }

  return (
    <section className="community-panel">
      <div className="section-kicker">COMMUNITY</div>
      <div className="community-heading">
        <div><h2 className="section-title">Ratings & reviews</h2><p>{average === null ? "No approved ratings yet" : `${average.toFixed(1)} / 5 average`} · {reviewCount} approved reviews</p></div>
        <button type="button" className="community-report-button" onClick={() => void report("GAME", gameId)}>Report game</button>
      </div>
      {creatorUsername ? <div className="creator-follow-row"><span>Follow @{creatorUsername}</span><button type="button" onClick={() => void toggleFollow()} disabled={busy}>{following ? "Following" : "Follow creator"}</button></div> : null}
      {error ? <p className="community-feedback error" role="alert">{error}</p> : null}
      {message ? <p className="community-feedback" role="status">{message}</p> : null}
      <form className="community-review-form" onSubmit={submitReview}>
        <label>Rating
          <select value={rating} onChange={(event) => setRating(Number(event.target.value))} disabled={busy}>
            {[5,4,3,2,1].map((value) => <option value={value} key={value}>{value} / 5</option>)}
          </select>
        </label>
        <label>Your review
          <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} rows={3} placeholder="Share constructive feedback about this game..." disabled={busy}/>
          <small>{body.length}/1000 characters. Be respectful; reviews are moderated before publication.</small>
        </label>
        <button type="submit" disabled={busy}>{busy ? "Please wait..." : "Submit for review"}</button>
      </form>
      <div className="community-review-list">
        {reviews.length ? reviews.map((review) => <article className="community-review" key={review.id}>
          <div className="community-review-top"><strong>{review.author_display_name}</strong><span>{review.rating}/5 · @{review.author_username}</span></div>
          {review.body ? <p>{review.body}</p> : <p className="community-rating-only">Rating only</p>}
          <div className="community-review-actions"><button type="button" onClick={() => void voteHelpful(review.id)}>Helpful ({review.helpful_count})</button><button type="button" onClick={() => void report("REVIEW", review.id)}>Report review</button></div>
        </article>) : <p className="community-empty">No approved reviews yet. You can be the first to share constructive feedback.</p>}
      </div>
      {!signedIn ? <p className="community-signin-note">Sign in is required to follow creators, rate games, vote, or report content.</p> : null}
    </section>
  );
}
