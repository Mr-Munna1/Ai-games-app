"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const allowedGenres = new Set(["Adventure", "Arcade", "Puzzle", "Racing", "Strategy", "Action", "Other"]);

async function getSignedInClient() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return supabase;
}

export async function updateGameMetadata(formData: FormData) {
  const supabase = await getSignedInClient();
  const id = String(formData.get("gameId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const genre = String(formData.get("genre") ?? "");

  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/creator/games?error=invalid-game");
  if (title.length < 2 || title.length > 60 || description.length > 500 || !allowedGenres.has(genre)) {
    redirect("/creator/games?error=invalid-details");
  }

  const { error } = await supabase.from("games")
    .update({ title, description, genre })
    .eq("id", id);

  if (error) redirect("/creator/games?error=save-failed");
  revalidatePath("/creator/games");
  revalidatePath("/explore");
  redirect("/creator/games?saved=1");
}

export async function publishGame(formData: FormData) {
  const supabase = await getSignedInClient();
  const id = String(formData.get("gameId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/creator/games?error=invalid-game");

  const { error } = await supabase.rpc("publish_game", { p_game_id: id });
  if (error) redirect("/creator/games?error=publish-failed");

  revalidatePath("/creator/games");
  revalidatePath("/explore");
  redirect("/creator/games?published=1");
}

export async function unpublishGame(formData: FormData) {
  const supabase = await getSignedInClient();
  const id = String(formData.get("gameId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/creator/games?error=invalid-game");

  const { error } = await supabase.rpc("unpublish_game", { p_game_id: id });
  if (error) redirect("/creator/games?error=unpublish-failed");

  revalidatePath("/creator/games");
  revalidatePath("/explore");
  redirect("/creator/games?unpublished=1");
}
