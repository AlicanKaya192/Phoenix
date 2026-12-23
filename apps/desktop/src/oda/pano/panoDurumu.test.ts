import { describe, expect, it } from "vitest";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import type { BoardLane } from "../../protokol/uretilen/BoardLane";
import type { SessionSummary } from "../../protokol/uretilen/SessionSummary";
import type { OdaAjani } from "../odaDurumu";
import { kartOturumu, komsuKart, komsuYer, yerindeMi } from "./panoDurumu";

const kart = (id: string, lane: BoardLane, ek: Partial<BoardCard> = {}): BoardCard => ({
  id,
  lane,
  title: id,
  details: "",
  label: "",
  session_id: null,
  worker: null,
  branch: null,
  ...ek,
});

const KARTLAR = [
  kart("a", "todo"),
  kart("b", "todo"),
  kart("c", "todo"),
  kart("d", "running"),
  kart("e", "done"),
];

describe("a step on the board", () => {
  it("moves a card within its lane, and stops at both ends", () => {
    expect(komsuYer(KARTLAR, "b", "yukari")).toEqual({ serit: "todo", onunde: "a" });
    expect(komsuYer(KARTLAR, "a", "asagi")).toEqual({ serit: "todo", onunde: "c" });
    expect(komsuYer(KARTLAR, "b", "asagi")).toEqual({ serit: "todo", onunde: null });
    expect(komsuYer(KARTLAR, "a", "yukari")).toBeNull();
    expect(komsuYer(KARTLAR, "c", "asagi")).toBeNull();
  });

  it("moves a card to the lane beside it at the same height, an empty one too", () => {
    expect(komsuYer(KARTLAR, "a", "sag")).toEqual({ serit: "running", onunde: "d" });
    expect(komsuYer(KARTLAR, "c", "sag")).toEqual({ serit: "running", onunde: null });
    expect(komsuYer(KARTLAR, "d", "sag")).toEqual({ serit: "review", onunde: null });
    expect(komsuYer(KARTLAR, "a", "sol")).toBeNull();
    expect(komsuYer(KARTLAR, "e", "sag")).toBeNull();
    expect(komsuYer(KARTLAR, "yok", "sag")).toBeNull();
  });

  it("takes the focus to the nearest card, over lanes that have none", () => {
    expect(komsuKart(KARTLAR, "a", "asagi")).toBe("b");
    expect(komsuKart(KARTLAR, "c", "sag")).toBe("d");
    expect(komsuKart(KARTLAR, "d", "sag")).toBe("e");
    expect(komsuKart(KARTLAR, "e", "sol")).toBe("d");
    expect(komsuKart(KARTLAR, "e", "sag")).toBeNull();
  });

  it("knows a drop that changes nothing", () => {
    expect(yerindeMi(KARTLAR, "b", { serit: "todo", onunde: "b" })).toBe(true);
    expect(yerindeMi(KARTLAR, "b", { serit: "todo", onunde: "c" })).toBe(true);
    expect(yerindeMi(KARTLAR, "c", { serit: "todo", onunde: null })).toBe(true);
    expect(yerindeMi(KARTLAR, "b", { serit: "todo", onunde: "a" })).toBe(false);
    expect(yerindeMi(KARTLAR, "b", { serit: "running", onunde: null })).toBe(false);
  });
});

describe("who works on a card", () => {
  const ozet = { session_id: "s-1", agent: "codex", running: false } as SessionSummary;
  const calisan = { kimlik: "s-1", ajan: "codex", ad: null, durum: "izin" } as OdaAjani;
  const kendi = kart("a", "running", { session_id: "s-1", worker: "Uygulayıcı" });

  it("is told by the session itself, not by the lane the card is in", () => {
    const bitti = { ...kendi, lane: "done" as const };
    expect(kartOturumu(bitti, [calisan], [ozet])).toEqual({
      kimlik: "s-1",
      ajan: "codex",
      ad: "Uygulayıcı",
      hal: "izin",
    });
    expect(kartOturumu(kendi, [], [ozet])?.hal).toBe("durmus");
  });

  it("is nobody without a session, and unknown until the list has it", () => {
    expect(kartOturumu(kart("a", "running"), [calisan], [ozet])).toBeNull();
    expect(kartOturumu(kendi, [], [])).toBeNull();
  });
});
