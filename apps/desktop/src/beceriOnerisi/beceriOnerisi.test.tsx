import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sohbetDurumu } from "../durum/sohbet";
import type { Event } from "../protokol/uretilen/Event";
import { BeceriOnerisiAyari } from "./BeceriOnerisiAyari";
import { BeceriOnerisiKarti } from "./BeceriOnerisiKarti";
import { ceviriler } from "./metinler";
import { ORNEK_ONERI } from "./OneriTasarimi";
import { type BeceriOnerisi, BeceriOnerisiBaglami, type OneriYanitla } from "./oneriDurumu";

afterEach(cleanup);

const yanitla = vi.fn<OneriYanitla>();
const dugme = (name: string) => screen.queryByRole("button", { name });

function kart(oneri: Partial<BeceriOnerisi> = {}, islev: OneriYanitla | null = yanitla) {
  yanitla.mockReset().mockResolvedValue(null);
  render(
    <BeceriOnerisiBaglami value={islev}>
      <BeceriOnerisiKarti oneri={{ ...ORNEK_ONERI, ...oneri }} />
    </BeceriOnerisiBaglami>,
  );
}

const tikla = async (name: string) => {
  const hedef = dugme(name);
  if (!hedef) {
    throw new Error(`no button ${name}`);
  }
  await userEvent.click(hedef);
};

describe("the card", () => {
  it("can be added only once the whole text is open", async () => {
    kart();
    expect(screen.getByRole("group", { name: `Beceri önerisi: ${ORNEK_ONERI.ad}` })).toBeTruthy();
    expect(screen.getByText(/hiçbir şey kaydedilmez/)).toBeTruthy();
    expect(dugme("Phoenix’e ekle")).toBeNull();

    await tikla("İncele");
    expect(document.querySelector("pre")?.textContent).toBe(ORNEK_ONERI.metin);
    await tikla("Phoenix’e ekle");

    expect(yanitla).toHaveBeenCalledExactlyOnceWith(ORNEK_ONERI, true);
  });

  it("can be put aside without reading it", async () => {
    kart();
    await tikla("Yok say");
    expect(yanitla).toHaveBeenCalledExactlyOnceWith(ORNEK_ONERI, false);
  });

  it("shows the agent's words as text and nothing else", async () => {
    kart({ metin: "<img src=x onerror=alert(1)>", aciklama: "**kalın** <b>a</b>" });
    await tikla("İncele");
    expect(document.querySelector("fieldset img, fieldset p b")).toBeNull();
    expect(screen.getByText("**kalın** <b>a</b>")).toBeTruthy();
  });

  it("says why it was not added and stays open", async () => {
    kart();
    yanitla.mockResolvedValue("taken");
    await tikla("İncele");
    await tikla("Phoenix’e ekle");
    expect((await screen.findByRole("alert")).textContent).toContain("zaten var");
    expect(dugme("Phoenix’e ekle")).toBeTruthy();

    yanitla.mockRejectedValue(new Error("no such suggestion is open"));
    await tikla("Phoenix’e ekle");
    expect((await screen.findByRole("alert")).textContent).toContain("no such suggestion");
  });

  it("offers nothing once it is settled, or where nobody can answer", () => {
    kart({ sonuc: "added" });
    expect(screen.getByText("eklendi")).toBeTruthy();
    expect(dugme("Yok say")).toBeNull();
    cleanup();
    kart({}, null);
    expect(dugme("Yok say")).toBeNull();
    expect(dugme("İncele")).toBeTruthy();
  });
});

it("comes from the event of the session and settles with the next one", () => {
  const olay = (seq: number, govde: object) =>
    ({ seq, session_id: "s-1", at_ms: seq, ...govde }) as Event;
  const onerildi = olay(1, {
    type: "skill_suggested",
    suggestion_id: "o-1",
    fingerprint: "iz",
    name: "surum",
    description: "Sürümden önce",
    text: "1. Test",
  });
  const parcalar = (olaylar: Event[]) =>
    sohbetDurumu(olaylar).ogeler.flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []));
  const beklenen = {
    tur: "beceriOnerisi",
    oneriKimligi: "o-1",
    parmakIzi: "iz",
    ad: "surum",
    aciklama: "Sürümden önce",
    metin: "1. Test",
  };

  expect(parcalar([onerildi])).toEqual([{ ...beklenen, sonuc: null }]);
  const sonuclandi = (kimlik: string) =>
    olay(2, { type: "skill_suggestion_settled", suggestion_id: kimlik, outcome: "dismissed" });
  expect(parcalar([onerildi, sonuclandi("baska")])).toEqual([{ ...beklenen, sonuc: null }]);
  expect(parcalar([onerildi, sonuclandi("o-1")])).toEqual([{ ...beklenen, sonuc: "dismissed" }]);
});

it("is switched on by the user in the settings", async () => {
  const onDegistir = vi.fn();
  render(<BeceriOnerisiAyari acik={false} onDegistir={onDegistir} />);
  await userEvent.click(screen.getByRole("switch", { name: "Ajanlar beceri önerebilsin" }));
  expect(onDegistir).toHaveBeenCalledExactlyOnceWith(true);
});

it.each(Object.entries(ceviriler))("%s names the skill and all three agents", (_, m) => {
  expect(m.baslik("surum")).toContain("surum");
  for (const ajan of ["Claude", "Codex", "Gemini"]) {
    expect(m.ayarAciklama).toContain(ajan);
  }
});
