import { expect, it } from "vitest";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import { enYeniyle, secildi } from "./enYeni";
import type { ModelListesi } from "./modelListeleri";
import { cabaAnahtari, type SecilenModel, type SonSecim } from "./sonSecim";

const model = (id: string, name = id, efforts = ["low", "high"]): AgentModel => ({
  id,
  name,
  description: "",
  is_default: false,
  efforts,
});

const hazir = (...modeller: AgentModel[]): ModelListesi => ({ durum: "hazir", modeller });

const secim = (ajan: AjanTuru, secilen: SecilenModel, caba?: string): SonSecim => ({
  ajan,
  modeller: new Map([[ajan, secilen]]),
  cabalar: new Map(caba ? [[cabaAnahtari(ajan, secilen), caba]] : []),
});

const sonrasi = (ajan: AjanTuru, secilen: SecilenModel, ...liste: AgentModel[]) =>
  enYeniyle(secim(ajan, secilen), new Map([[ajan, hazir(...liste)]])).modeller.get(ajan)?.id;

it.each<[string, AjanTuru, AgentModel, AgentModel[], string]>([
  [
    "a newer GPT of the same line",
    "codex",
    model("gpt-5.6-luna"),
    [model("gpt-6-terra"), model("gpt-6-luna"), model("gpt-5.6-luna")],
    "gpt-6-luna",
  ],
  [
    "a newer Gemini, whatever stands behind the name",
    "gemini",
    model("gemini-3-pro-preview"),
    [model("gemini-3-pro-preview"), model("gemini-3.1-pro"), model("gemini-4-flash")],
    "gemini-3.1-pro",
  ],
  [
    "the short name of the version that was picked by its own id",
    "claude",
    model("claude-opus-5-6", "Opus 5.6"),
    [model("opus", "Opus 5.6"), model("claude-opus-5-5", "Opus 5.5")],
    "opus",
  ],
  [
    "version ten, not nine",
    "claude",
    model("claude-opus-5-9"),
    [model("claude-opus-5-9"), model("claude-opus-5-10-20270101")],
    "claude-opus-5-10-20270101",
  ],
  [
    "the same one where only an older one is listed beside it",
    "codex",
    model("gpt-6-luna"),
    [model("gpt-5.6-luna"), model("gpt-6-luna")],
    "gpt-6-luna",
  ],
  [
    "the same one without a version to go by",
    "gemini",
    model("gemini-helium", "Gemini Helium"),
    [model("gemini-4-hydrogen"), model("gemini-helium", "Gemini Helium")],
    "gemini-helium",
  ],
])("goes on with %s", (_, ajan, secilen, liste, beklenen) => {
  expect(sonrasi(ajan, secilen, ...liste)).toBe(beklenen);
});

it("shows the short name with the version it means now", () => {
  const sonra = enYeniyle(
    secim("claude", model("opus", "Opus 5.5")),
    new Map([["claude", hazir(model("opus", "Opus 5.6"), model("claude-opus-5-5", "Opus 5.5"))]]),
  );

  expect(sonra.modeller.get("claude")?.name).toBe("Opus 5.6");
});

it("stays with an older version that was picked beside a newer one", () => {
  const eski = model("gpt-5.6-luna");
  const liste = [model("gpt-6-luna"), eski];
  const secilen = secildi(eski, hazir(...liste));

  expect(sonrasi("codex", secilen, model("gpt-7-luna"), ...liste)).toBe("gpt-5.6-luna");
  expect(secildi(model("gpt-6-luna"), hazir(...liste)).sabit).toBeUndefined();
});

it("takes the effort along where the new model has it", () => {
  const eski = model("gpt-5.6-luna");
  const [yeni, kisa] = [model("gpt-6-luna"), model("gpt-6-luna", "GPT", ["low"])];
  const caba = (yenisi: AgentModel) =>
    enYeniyle(secim("codex", eski, "high"), new Map([["codex", hazir(yenisi)]])).cabalar.get(
      cabaAnahtari("codex", yenisi),
    );

  expect(caba(yeni)).toBe("high");
  expect(caba(kisa)).toBeUndefined();
});

it("is the same choice while nothing is new or no list is there", () => {
  const once = secim("codex", model("gpt-6-luna"), "high");

  expect(enYeniyle(once, new Map([["codex", hazir(model("gpt-6-luna"))]]))).toBe(once);
  expect(enYeniyle(once, new Map([["codex", { durum: "yukleniyor" }]]))).toBe(once);
  expect(enYeniyle(once, new Map([["codex", hazir(model("baska"))]]))).toBe(once);
});
