import { describe, expect, it } from "vitest";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { oturumGruplari } from "./oturumlar";

const SIMDI = new Date(2026, 11, 18, 9, 30);

function oturum(kimlik: string, son: Date): SessionSummary {
  return {
    session_id: kimlik,
    title: `başlık ${kimlik}`,
    cwd: "C:/p",
    agent: "claude",
    started_at_ms: son.getTime() - 60_000,
    last_event_at_ms: son.getTime(),
    running: false,
  };
}

describe("oturumGruplari", () => {
  it("sorts sessions into the design's date groups by their last event, newest first", () => {
    const gruplar = oturumGruplari(
      [
        oturum("eski", new Date(2026, 10, 1)),
        oturum("dun", new Date(2026, 11, 17, 23, 59)),
        oturum("bugun-erken", new Date(2026, 11, 18, 0, 1)),
        oturum("hafta", new Date(2026, 11, 11, 12)),
        oturum("bugun-gec", new Date(2026, 11, 18, 9)),
      ],
      SIMDI,
    );

    expect(
      gruplar.map((grup) => [grup.grup, grup.oturumlar.map((o) => o.oturum.session_id)]),
    ).toEqual([
      ["bugun", ["bugun-gec", "bugun-erken"]],
      ["dun", ["dun"]],
      ["son7", ["hafta"]],
      ["eski", ["eski"]],
    ]);
  });

  it("puts what the user pinned above all days, with what stands under it", () => {
    const eski = new Date(2026, 10, 1);
    const gruplar = oturumGruplari(
      [
        oturum("bugun", new Date(2026, 11, 18, 9)),
        { ...oturum("sabit", eski), pinned: true },
        { ...oturum("alti", eski), under: "sabit" },
      ],
      SIMDI,
    );
    expect(
      gruplar.map((grup) => [grup.grup, grup.oturumlar.map((o) => o.oturum.session_id)]),
    ).toEqual([
      ["sabit", ["sabit", "alti"]],
      ["bugun", ["bugun"]],
    ]);
  });

  it("puts the user's own groups between the pinned ones and the days, by name", () => {
    const eski = new Date(2026, 10, 1);
    const gruplar = oturumGruplari(
      [
        oturum("bugun", new Date(2026, 11, 18, 9)),
        { ...oturum("okul", eski), group: "Okul" },
        { ...oturum("is", eski), group: "İş" },
        { ...oturum("sabit", eski), group: "Okul", pinned: true },
      ],
      SIMDI,
    );
    expect(
      gruplar.map(({ grup, ad, oturumlar }) => [grup, ad, oturumlar[0]?.oturum.session_id]),
    ).toEqual([
      ["sabit", undefined, "sabit"],
      ["kendi", "İş", "is"],
      ["kendi", "Okul", "okul"],
      ["bugun", undefined, "bugun"],
    ]);
  });

  it("keeps a branch, and a branch of it, under where they came from, by the newest of them", () => {
    const an = (gun: number) => new Date(2026, 11, gun, 9);
    const gruplar = oturumGruplari(
      [
        oturum("asil", an(1)),
        { ...oturum("catal", an(17)), forked_from: "asil" },
        { ...oturum("catalin-catali", an(18)), forked_from: "catal" },
        oturum("dun", an(17)),
        { ...oturum("asli-gitmis", an(17)), forked_from: "yok" },
      ],
      SIMDI,
    );

    expect(
      gruplar.map((grup) => [grup.grup, grup.oturumlar.map((o) => o.oturum.session_id)]),
    ).toEqual([
      ["bugun", ["asil", "catal", "catalin-catali"]],
      ["dun", ["dun", "asli-gitmis"]],
    ]);
  });

  it("keeps a sub-chat under its chat too, and says how deep each stands", () => {
    const an = (gun: number) => new Date(2026, 11, gun, 9);
    const gruplar = oturumGruplari(
      [
        oturum("ust", an(1)),
        { ...oturum("alt", an(18)), under: "ust" },
        { ...oturum("altin-catali", an(17)), forked_from: "alt" },
        { ...oturum("ustu-gitmis", new Date(2026, 11, 18, 8)), under: "yok" },
      ],
      SIMDI,
    );

    expect(gruplar[0]?.oturumlar.map((o) => [o.oturum.session_id, o.derinlik])).toEqual([
      ["ust", 0],
      ["alt", 1],
      ["altin-catali", 2],
      ["ustu-gitmis", 0],
    ]);
  });

  it("leaves out empty groups", () => {
    expect(oturumGruplari([], SIMDI)).toEqual([]);
  });
});
