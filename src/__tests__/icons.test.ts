import { describe, expect, it } from "vitest";
import { GENRES as COMMUNITY_GENRES, AVATARS, MOMENTS } from "../community/catalog";
import { PLACE_EMOJI, ROLE_LABEL, TRAVEL_LABEL, WORLD_CATEGORIES } from "../platform/bible";
import { GAME_TEMPLATES, ITEM_CATEGORIES } from "../platform/gamebook";
import { ANNOUNCEMENTS, GENRES, SEED_STORIES } from "../platform/seed";
import { ACHIEVEMENTS, RANKS } from "../store/gamification";
import { GAMES } from "../ui/games/catalog";
import { AVATAR_ICONS, GAME_ICONS, ICONS, iconKey, STORY_ICONS } from "../ui/icons";

const valid = (k: string) => !!ICONS[k];

describe("íconos", () => {
  it("las listas para elegir solo tienen íconos que existen y no se repiten", () => {
    for (const list of [AVATAR_ICONS, STORY_ICONS, GAME_ICONS, AVATARS]) {
      expect(list.filter((k) => !valid(k))).toEqual([]);
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it("los datos de la app usan claves de ícono válidas (ningún emoji)", () => {
    const keys: string[] = [
      ...COMMUNITY_GENRES.map((g) => g.emoji),
      ...MOMENTS.map((m) => m.emoji),
      ...GENRES.map((g) => g.emoji),
      ...ANNOUNCEMENTS.map((a) => a.emoji),
      ...SEED_STORIES.map((s) => s.cover.emoji),
      ...Object.values(PLACE_EMOJI),
      ...Object.values(TRAVEL_LABEL).map((t) => t.emoji),
      ...WORLD_CATEGORIES.map((c) => c.emoji),
      ...Object.values(ITEM_CATEGORIES).map((c) => c.emoji),
      ...ACHIEVEMENTS.map((a) => a.icon),
      ...RANKS.map((r) => r.emoji),
      ...GAMES.map((g) => g.emoji),
    ];
    for (const t of Object.values(GAME_TEMPLATES)) {
      const d = t();
      keys.push(...d.stats.map((s) => s.icon), ...d.skills.map((s) => s.icon), ...d.items.map((i) => i.icon));
    }
    expect(keys.filter((k) => !valid(k))).toEqual([]);
    expect(Object.keys(ROLE_LABEL).length).toBeGreaterThan(0);
  });

  it("traduce los emoji guardados antes y usa un ícono neutro si no conoce el valor", () => {
    expect(iconKey("📚")).toBe("library");
    expect(iconKey("❤️")).toBe("heart");
    expect(iconKey("book-open")).toBe("book-open");
    expect(iconKey("???")).toBe("circle");
    expect(iconKey(undefined)).toBe("circle");
  });
});
