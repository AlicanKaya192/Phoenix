import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import {
  BASLIK,
  durul,
  oturumuAc,
  type SahteCekirdek,
  uygulamayiAc,
} from "../komutlar/sahteUygulama";

// Asking for a plan and answering its card, over a scripted core.

beforeEach(() => localStorage.clear());

const menuyuAc = () =>
  userEvent.click(screen.getByRole("button", { name: BASLIK, expanded: false }));
const ogeler = () => screen.getAllByRole("menuitem").map((oge) => oge.textContent);
const istekleri = (cekirdek: SahteCekirdek, method: string) =>
  cekirdek.istekler.filter((istek) => istek.method === method);

const oneri = (kimlik: string, mark: "new" | "added") => ({
  type: "plan_proposed",
  request_id: kimlik,
  fingerprint: `iz-${kimlik}`,
  note: null,
  lines: [{ text: "Bir", paths: ["a.py"], mark }],
});

async function oturumlaAc(): Promise<SahteCekirdek> {
  const cekirdek = await uygulamayiAc();
  await oturumuAc();
  await durul();
  return cekirdek;
}

it("is off until the user asks for it in the session's menu, and goes off there again", async () => {
  const cekirdek = await oturumlaAc();
  expect(screen.queryByText(/önce plan isteniyor/)).toBeNull();

  await menuyuAc();
  await userEvent.click(screen.getByRole("menuitem", { name: "Önce plan iste" }));
  await durul();
  expect(istekleri(cekirdek, "set_plan_gate")).toEqual([
    { method: "set_plan_gate", params: { session_id: "s-1", on: true } },
  ]);
  expect(screen.getByText(/önce plan isteniyor · onaysız adım çalışmaz/)).toBeTruthy();

  await menuyuAc();
  expect(ogeler()).not.toContain("Önce plan iste");
  await userEvent.click(screen.getByRole("menuitem", { name: "Plan istemeyi bırak" }));
  await durul();
  expect(istekleri(cekirdek, "set_plan_gate").at(-1)).toEqual({
    method: "set_plan_gate",
    params: { session_id: "s-1", on: false },
  });
  expect(screen.queryByText(/önce plan isteniyor/)).toBeNull();
});

it("says so when the wish could not be recorded", async () => {
  const cekirdek = await oturumlaAc();
  cekirdek.planKapisiOlmaz = true;

  await menuyuAc();
  await userEvent.click(screen.getByRole("menuitem", { name: "Önce plan iste" }));
  await durul();

  expect(screen.getByText("Plan isteği değiştirilemedi; eskisi gibi sürüyor.")).toBeTruthy();
});

it("answers the plan the card shows, with its fingerprint", async () => {
  const cekirdek = await oturumlaAc();
  cekirdek.yayinla("s-1", { type: "plan_gate_changed", on: true }, oneri("p1", "new"));
  expect(screen.getByText(/plan onay bekliyor · onaysız adım çalışmaz/)).toBeTruthy();

  await userEvent.click(screen.getByRole("button", { name: "Onayla" }));
  expect(istekleri(cekirdek, "answer_plan")).toEqual([
    { method: "answer_plan", params: { request_id: "p1", fingerprint: "iz-p1", approve: true } },
  ]);

  cekirdek.yayinla(
    "s-1",
    { type: "plan_resolved", request_id: "p1", approved: true, source: "desktop", digest: "[]" },
    oneri("p2", "added"),
  );
  expect(screen.getByText("Plan onaylandı · 1 adım · özet kaydedildi")).toBeTruthy();
  expect(screen.getByText(/plan yeniden onay bekliyor · onaysız adım çalışmaz/)).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Reddet" }));
  expect(istekleri(cekirdek, "answer_plan").at(-1)).toEqual({
    method: "answer_plan",
    params: { request_id: "p2", fingerprint: "iz-p2", approve: false },
  });
});

it("can be answered in the control room too", async () => {
  const cekirdek = await uygulamayiAc();
  cekirdek.oturumlar = cekirdek.oturumlar.map((oturum) => ({ ...oturum, running: true }));
  await oturumuAc();
  await userEvent.click(screen.getByRole("button", { name: "Kontrol odası" }));
  await durul();
  cekirdek.yayinla("s-1", { type: "plan_gate_changed", on: true }, oneri("p1", "new"));
  await userEvent.click(screen.getByRole("button", { name: "Ekip" }));
  await userEvent.click(screen.getByRole("button", { name: /^Claude, onay bekliyor/ }));

  await userEvent.click(screen.getByRole("button", { name: "Onayla" }));
  expect(istekleri(cekirdek, "answer_plan")).toHaveLength(1);
});
