import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { Enums } from "@/lib/supabase/types";
import { signAvatarPaths } from "./avatars";

// Flows : lus par les fonctions SQL, qui calculent tout (niveaux, séries,
// quêtes, badges, récompenses) et tiennent les droits. Ici : la forme des
// données pour l'écran, et les photos de profil signées en une demande.

export type MyProgress = {
  xp: number;
  level: number;
  levelStart: number;
  levelNext: number;
  streak: number;
  bestStreak: number;
  todayActive: boolean;
  freezes: number;
  frameItem: string | null;
  flameItem: string | null;
};

export type WeekDay = { day: string; state: "active" | "frozen" | "missed" | "today" | "future" };
export type DailyQuest = { key: string; progress: number; target: number; claimed: boolean };
export type DuoStreak = {
  userId: string;
  firstName: string | null;
  avatarUrl: string | null;
  streak: number;
};
export type Badge = { key: string; progress: number; target: number };
export type Item = {
  id: string;
  kind: Enums<"reward_kind">;
  name: string;
  rarity: string;
  owned: boolean;
  source: string | null;
  personalLevel: number | null;
  classLevel: number | null;
};

export type MyFlows = {
  progress: MyProgress;
  week: WeekDay[];
  quests: DailyQuest[];
  duos: DuoStreak[];
  badges: Badge[];
  items: Item[];
};

const EMPTY_PROGRESS: MyProgress = {
  xp: 0,
  level: 1,
  levelStart: 0,
  levelNext: 100,
  streak: 0,
  bestStreak: 0,
  todayActive: false,
  freezes: 0,
  frameItem: null,
  flameItem: null,
};

/** Ma progression seule (en-tête de l'Accueil, profil). */
export async function getMyProgress(): Promise<MyProgress> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_progress");
  const row = data?.[0];
  if (error || !row) {
    if (error) console.error("[flows] progression", error.code, error.message);
    return EMPTY_PROGRESS;
  }
  return {
    xp: row.xp,
    level: row.level,
    levelStart: row.level_start,
    levelNext: row.level_next,
    streak: row.streak,
    bestStreak: row.best_streak,
    todayActive: row.today_active,
    freezes: row.freezes,
    frameItem: row.frame_item,
    flameItem: row.flame_item,
  };
}

export async function getMyFlows(): Promise<MyFlows> {
  await requireUser();
  const supabase = await createClient();
  // La progression d'abord : elle applique les gels et donne les objets de niveau.
  const progress = await getMyProgress();
  const [week, quests, duos, badges, items] = await Promise.all([
    supabase.rpc("my_week"),
    supabase.rpc("my_daily_quests"),
    supabase.rpc("my_duo_streaks"),
    supabase.rpc("my_badges"),
    supabase.rpc("my_items"),
  ]);
  for (const result of [week, quests, duos, badges, items]) {
    if (result.error) console.error("[flows]", result.error.code, result.error.message);
  }
  const duoRows = duos.data ?? [];
  const avatars = await signAvatarPaths(
    duoRows.flatMap((row) => (row.avatar_url ? [row.avatar_url] : [])),
  );
  return {
    progress,
    week: (week.data ?? []).map((row) => ({
      day: row.day,
      state: row.state as WeekDay["state"],
    })),
    quests: (quests.data ?? []).map((row) => ({
      key: row.quest_key,
      progress: row.progress,
      target: row.target,
      claimed: row.claimed,
    })),
    duos: duoRows.map((row) => ({
      userId: row.user_id,
      firstName: row.first_name,
      avatarUrl: row.avatar_url ? (avatars.get(row.avatar_url) ?? null) : null,
      streak: row.streak,
    })),
    badges: (badges.data ?? []).map((row) => ({
      key: row.badge_key,
      progress: row.progress,
      target: row.target,
    })),
    items: (items.data ?? []).map((row) => ({
      id: row.item_id,
      kind: row.kind,
      name: row.name,
      rarity: row.rarity,
      owned: row.owned,
      source: row.source,
      personalLevel: row.personal_level,
      classLevel: row.class_level,
    })),
  };
}

export type ClassProgress = {
  xp: number;
  members: number;
  level: number;
  levelStart: number;
  levelNext: number;
  questProgress: number;
  questTarget: number;
  questClaimed: boolean;
};

export type ClassDecor = {
  banner: string | null;
  texture: string | null;
  theme: string | null;
  level: number;
};

const NO_DECOR: ClassDecor = { banner: null, texture: null, theme: null, level: 1 };

export async function getClassProgress(groupId: string): Promise<ClassProgress | null> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("class_progress", { p_group_id: groupId });
  const row = data?.[0];
  if (error || !row) {
    if (error) console.error("[flows] classe", error.code, error.message);
    return null;
  }
  return {
    xp: row.xp,
    members: row.members,
    level: row.level,
    levelStart: row.level_start,
    levelNext: row.level_next,
    questProgress: row.quest_progress,
    questTarget: row.quest_target,
    questClaimed: row.quest_claimed,
  };
}

/** Décor de la classe (bannière, texture, thème débloqués) : en haut de ses pages. */
export async function getClassDecor(groupId: string): Promise<ClassDecor> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("class_decor", { p_group_id: groupId });
  const row = data?.[0];
  if (error || !row) return NO_DECOR;
  return { banner: row.banner, texture: row.texture, theme: row.theme, level: row.level };
}

export type ClassReward = {
  itemId: string;
  kind: Enums<"reward_kind">;
  name: string;
  rarity: string;
  classLevel: number;
  unlocked: boolean;
};

export type ClassStreak = {
  userId: string;
  firstName: string | null;
  avatarUrl: string | null;
  frameItem: string | null;
  flameItem: string | null;
  streak: number;
};

export async function getClassFlows(groupId: string): Promise<{
  progress: ClassProgress | null;
  decor: ClassDecor;
  rewards: ClassReward[];
  streaks: ClassStreak[];
}> {
  await requireUser();
  const supabase = await createClient();
  const [progress, decor, rewards, streaks] = await Promise.all([
    getClassProgress(groupId),
    getClassDecor(groupId),
    supabase.rpc("class_rewards", { p_group_id: groupId }),
    supabase.rpc("class_streaks", { p_group_id: groupId }),
  ]);
  const streakRows = streaks.data ?? [];
  const avatars = await signAvatarPaths(
    streakRows.flatMap((row) => (row.avatar_url ? [row.avatar_url] : [])),
  );
  return {
    progress,
    decor,
    rewards: (rewards.data ?? []).map((row) => ({
      itemId: row.item_id,
      kind: row.kind,
      name: row.name,
      rarity: row.rarity,
      classLevel: row.class_level,
      unlocked: row.unlocked,
    })),
    streaks: streakRows.map((row) => ({
      userId: row.user_id,
      firstName: row.first_name,
      avatarUrl: row.avatar_url ? (avatars.get(row.avatar_url) ?? null) : null,
      frameItem: row.frame_item,
      flameItem: row.flame_item,
      streak: row.streak,
    })),
  };
}

/** Le catalogue des objets que l'élève peut avoir (pour le mot plié, la collection). */
export async function listMyItems(): Promise<Item[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_items");
  if (error) console.error("[flows] objets", error.code, error.message);
  return (data ?? []).map((row) => ({
    id: row.item_id,
    kind: row.kind,
    name: row.name,
    rarity: row.rarity,
    owned: row.owned,
    source: row.source,
    personalLevel: row.personal_level,
    classLevel: row.class_level,
  }));
}
