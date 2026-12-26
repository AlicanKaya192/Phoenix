import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { ModelListesi } from "./modelListeleri";
import type { SecilenModel } from "./sonSecim";
import { elleSecildi, useYeniModeller } from "./yeniModel";

const model = (id: string, name = id, is_default = false, description = ""): AgentModel => ({
  id,
  name,
  description,
  is_default,
});

const hazir = (...modeller: AgentModel[]): ModelListesi => ({ durum: "hazir", modeller });

interface Durum {
  secilenler: Map<AjanTuru, SecilenModel>;
  listeler: Map<AjanTuru, ModelListesi>;
}

const ac = (ilk: Durum) =>
  renderHook(({ secilenler, listeler }: Durum) => useYeniModeller(secilenler, listeler), {
    initialProps: ilk,
  });

const secilen = (ajan: AjanTuru, hangi: SecilenModel): Durum => ({
  secilenler: new Map([[ajan, hangi]]),
  listeler: new Map(),
});

const kendi = (ajan: AjanTuru, hangi: AgentModel): Durum => ({
  secilenler: new Map(),
  listeler: new Map([[ajan, hazir(hangi)]]),
});

beforeEach(() => localStorage.clear());

it("tells of a newer version until the user has read it, also in the next window", () => {
  const ilk = ac(secilen("claude", model("opus", "Opus 5.5")));
  expect(ilk.result.current.haberler).toEqual([]);
  ilk.unmount();

  const sonra = ac(secilen("claude", model("opus", "Opus 5.6")));
  expect(sonra.result.current.haberler).toEqual([
    { ajan: "claude", eski: "Opus 5.5", yeni: "Opus 5.6", yeniSurum: true },
  ]);
  act(() => sonra.result.current.goruldu("claude"));
  expect(sonra.result.current.haberler).toEqual([]);
  sonra.unmount();

  expect(ac(secilen("claude", model("opus", "Opus 5.6"))).result.current.haberler).toEqual([]);
});

it.each<[string, AjanTuru, AgentModel, AgentModel, string, boolean]>([
  [
    "Codex",
    "codex",
    model("gpt-5.6-luna", "GPT-5.6-Luna", true),
    model("gpt-6-luna", "GPT-6-Luna", true),
    "GPT-6-Luna",
    true,
  ],
  [
    "Claude, which names it in its description",
    "claude",
    model("default", "Default (recommended)", true, "Opus 5.5 · Everyday tasks"),
    model("default", "Default (recommended)", true, "Opus 5.6 · Everyday tasks"),
    "Opus 5.6",
    true,
  ],
  [
    "Gemini, though it is another model",
    "gemini",
    model("gemini-4-hydrogen", "Gemini Hydrogen", true),
    model("gemini-helium", "Gemini Helium", true),
    "Gemini Helium",
    false,
  ],
])("tells when the default changes: %s", (_, ajan, eski, yeni, ad, yeniSurum) => {
  const pencere = ac(kendi(ajan, eski));
  pencere.rerender(kendi(ajan, yeni));

  expect(pencere.result.current.haberler).toMatchObject([{ ajan, yeni: ad, yeniSurum }]);
});

it("says nothing of what the user picked, here or on the island", () => {
  const pencere = ac(secilen("claude", model("claude-opus-5-5", "Opus 5.5")));
  act(() => {
    pencere.result.current.secildi("claude", model("opus", "Opus 5.6"));
    pencere.rerender(secilen("claude", model("opus", "Opus 5.6")));
  });
  expect(pencere.result.current.haberler).toEqual([]);

  pencere.rerender(secilen("claude", model("opus", "Opus 5.7")));
  elleSecildi("claude", model("opus", "Opus 5.7"), undefined);
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key: "phoenix.bilinenModeller" }));
  });
  expect(pencere.result.current.haberler).toEqual([]);
});

it("says nothing of another or an older model in the place of a picked one", () => {
  const pencere = ac(secilen("claude", model("opus", "Opus 5.6")));
  pencere.rerender(secilen("claude", model("haiku", "Haiku 5.5")));
  pencere.rerender(secilen("claude", model("claude-haiku-4-5", "Haiku 4.5")));

  expect(pencere.result.current.haberler).toEqual([]);
});
