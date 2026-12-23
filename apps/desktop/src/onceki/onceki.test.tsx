import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import { type OncekiCevap, sohbetDurumu } from "../durum/sohbet";
import type { Event } from "../protokol/uretilen/Event";
import type { PastPassage } from "../protokol/uretilen/PastPassage";
import { AracGrubu } from "../sohbet/AracGrubu";
import { OncekiOturum } from "./OncekiOturum";

const PARCA: PastPassage = {
  session_id: "s-1",
  session_title: "2.1.0 sürüm notu",
  agent: "codex",
  seq: 4,
  at_ms: new Date(2026, 11, 22, 15).getTime(),
  by_user: false,
  text: "CI'da TOKEN=•••••••• ile test koşuldu.",
  masked: 1,
};

function cevap(...parcalar: PastPassage[]): OncekiCevap {
  return { tur: "oncekiOturum", sorgu: "sürüm notu", parcalar };
}

it("stands in the agent's own block, where it asked", () => {
  const olay = {
    seq: 2,
    session_id: "s",
    at_ms: 1,
    type: "past_sessions_read",
    query: "sürüm notu",
    passages: [PARCA],
  } as Event;

  expect(sohbetDurumu([olay], "claude").ogeler).toMatchObject([
    { tur: "ajan", parcalar: [cevap(PARCA)] },
  ]);
});

it("names the session, the day and the agent, and says that the text is data", () => {
  render(<OncekiOturum cevap={cevap(PARCA)} />);

  const bolum = within(screen.getByRole("region", { name: "Önceki oturumlara sordu" }));
  expect(bolum.getByText("22 Aralık · Codex")).toBeTruthy();
  expect(bolum.getByText("Önceki oturumdan gelen metin · veri")).toBeTruthy();
  expect(bolum.getByText("1 sır maskelendi")).toBeTruthy();
  expect(bolum.getByText("•••• maskelendi")).toBeTruthy();
});

it("opens the newest part by itself and the others when they are asked for", async () => {
  const oteki = { ...PARCA, seq: 2, session_title: "Eski iş", by_user: true, masked: 0 };
  render(<OncekiOturum cevap={cevap(PARCA, oteki)} />);
  const [ilk, ikinci] = screen.getAllByRole("button");
  const acikMi = () =>
    screen.getAllByRole("button").map((dugme) => dugme.getAttribute("aria-expanded"));
  expect(acikMi()).toEqual(["true", "false"]);
  expect(screen.getByText("Önceki oturumdan gelen metin · veri · sen yazdın")).toBeTruthy();

  await userEvent.click(ikinci as HTMLElement);
  await userEvent.click(ilk as HTMLElement);

  expect(acikMi()).toEqual(["false", "true"]);
});

it("says so when nothing was found", () => {
  render(<OncekiOturum cevap={cevap()} />);

  expect(screen.getByText("Bu sözcüklerin geçtiği başka oturum yok.")).toBeTruthy();
});

it("the tool's row names what it does, not the tool", () => {
  const arac = {
    kimlik: "t",
    ad: "mcp__phoenix__search_past_sessions",
    girdi: {},
    ozet: null,
    yarida: false,
  };
  render(<AracGrubu grup={{ tur: "araclar", araclar: [arac], sureMs: null } as never} />);

  expect(screen.getByText("önceki oturumlara sordu")).toBeTruthy();
});

it.each(DILLER)("is written in %s", (dil) => {
  const { container } = render(
    <DilBaglami value={dil}>
      <OncekiOturum cevap={cevap(PARCA)} />
    </DilBaglami>,
  );
  expect(container.textContent).not.toMatch(/undefined|NaN|\[object/);
});
