"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Notification = {
  id: string;
  notification_type: string;
  title: string;
  message: string;
  href: string;
  read_at: string | null;
  created_at: string;
};

type Preferences = { new_followers: boolean; new_games: boolean; review_updates: boolean };

export function NotificationsPanel({ initialItems, initialPreferences }: { initialItems: Notification[]; initialPreferences: Preferences }) {
  const [items, setItems] = useState(initialItems);
  const [preferences, setPreferences] = useState(initialPreferences);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const unreadCount = items.filter((item) => !item.read_at).length;

  async function markRead(id: string) {
    const supabase = createClient();
    setBusy(true);
    const { error } = await supabase.rpc("mark_notification_read", { p_notification_id: id });
    if (error) setNotice("Could not update this notification.");
    else setItems((current) => current.map((item) => item.id === id ? { ...item, read_at: item.read_at ?? new Date().toISOString() } : item));
    setBusy(false);
  }

  async function markAllRead() {
    const supabase = createClient();
    setBusy(true);
    const { error } = await supabase.rpc("mark_all_notifications_read");
    if (error) setNotice("Could not mark notifications as read.");
    else setItems((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })));
    setBusy(false);
  }

  async function updatePreference(key: keyof Preferences, value: boolean) {
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setNotice("Sign in again to update notification settings."); return; }
    const { error } = await supabase.from("player_notification_preferences").upsert({ user_id: auth.user.id, ...next }, { onConflict: "user_id" });
    setNotice(error ? "Could not save notification preferences." : "Notification preferences saved.");
    if (error) setPreferences(preferences);
  }

  return <div className="notification-layout">
    <section className="notification-card">
      <div className="notification-card-head"><div><span className="section-kicker">YOUR INBOX</span><h2 className="section-title">Notifications <span className="notification-count">{unreadCount} unread</span></h2></div><button type="button" onClick={() => void markAllRead()} disabled={busy || unreadCount === 0}>Mark all read</button></div>
      {notice ? <p className="notification-notice" role="status">{notice}</p> : null}
      {items.length ? <div className="notification-list">{items.map((item) => <article className={`notification-item ${item.read_at ? "is-read" : "is-unread"}`} key={item.id}>
        <div className="notification-item-copy"><div className="notification-item-top"><strong>{item.title}</strong><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></div><p>{item.message}</p><div className="notification-item-actions"><Link href={item.href}>Open ↗</Link>{!item.read_at ? <button type="button" onClick={() => void markRead(item.id)} disabled={busy}>Mark read</button> : <span>Read</span>}</div></div>
      </article>)}</div> : <div className="notification-empty"><span>◎</span><h3>You’re all caught up.</h3><p>Creator follows, new game releases and review updates will appear here.</p></div>}
    </section>
    <section className="notification-card notification-preferences">
      <span className="section-kicker">PREFERENCES</span><h2 className="section-title">Choose what reaches your inbox</h2>
      <label><span><strong>New followers</strong><small>When someone follows your creator profile.</small></span><input type="checkbox" checked={preferences.new_followers} onChange={(event) => void updatePreference("new_followers", event.target.checked)}/></label>
      <label><span><strong>New games</strong><small>When a creator you follow publishes a game.</small></span><input type="checkbox" checked={preferences.new_games} onChange={(event) => void updatePreference("new_games", event.target.checked)}/></label>
      <label><span><strong>Review updates</strong><small>When your submitted review is moderated.</small></span><input type="checkbox" checked={preferences.review_updates} onChange={(event) => void updatePreference("review_updates", event.target.checked)}/></label>
      <p className="notification-footnote">These are in-app notifications only. Email and push alerts are not enabled.</p>
    </section>
  </div>;
}
