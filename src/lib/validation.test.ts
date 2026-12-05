import { describe, expect, it } from "vitest";
import { Constants } from "./supabase/database.types";
import { FocusVisibilityInput, RowId } from "./validation";

describe("identifiants de lignes", () => {
  it("accepte tout uuid au format Postgres, y compris ceux du seed de démo", () => {
    expect(RowId.safeParse("00000000-0000-4000-d000-000000000001").success).toBe(true);
    expect(RowId.safeParse("00000000-0000-4000-c000-000000000001").success).toBe(true);
    expect(RowId.safeParse("6f1db011-3122-47dd-bfb2-47b106561b53").success).toBe(true);
  });
  it("refuse ce qui n'est pas un uuid", () => {
    expect(RowId.safeParse("1 or 1=1").success).toBe(false);
    expect(RowId.safeParse("").success).toBe(false);
  });
});

describe("réglage « Qui me voit » du mode focus", () => {
  it("le serveur accepte chaque option que la base connaît", () => {
    for (const value of Constants.public.Enums.focus_visibility) {
      expect(FocusVisibilityInput.safeParse(value).success, value).toBe(true);
    }
  });
});
