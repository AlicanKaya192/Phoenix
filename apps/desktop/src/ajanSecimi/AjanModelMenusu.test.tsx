import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DILLER } from "../dil/dil";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { AjanModelMenusu } from "./AjanModelMenusu";
import { cabaAdi, modelVeCaba } from "./cabalar";
import { ceviriler } from "./metinler";
import type { ModelListesi } from "./modelListeleri";

const CLAUDE: AgentReport = { agent: "claude", state: { status: "ready" }, version: null };
const CODEX: AgentReport = { agent: "codex", state: { status: "ready" }, version: null };
const OPUS: AgentModel = {
  id: "opus",
  name: "Opus",
  description: "Most capable",
  is_default: true,
  efforts: ["low", "high", "xhigh", "max"],
};
const HAIKU: AgentModel = { id: "haiku", name: "Haiku", description: "Fastest", is_default: false };
const LUNA: AgentModel = {
  id: "luna",
  name: "Luna",
  description: "",
  is_default: false,
  efforts: ["minimal", "medium", "turbo"],
};

interface Ek {
  raporlar?: AgentReport[];
  listeler?: [AjanTuru, ModelListesi][];
  secilenModel?: AgentModel;
  secilenCaba?: string;
  kurallarSecili?: boolean;
}

function ac(ek: Ek = {}) {
  const cagrilar = {
    onAjan: vi.fn(),
    onModel: vi.fn(),
    onCaba: vi.fn(),
    onBak: vi.fn(),
    onListele: vi.fn(),
    onYenidenTara: vi.fn(),
    onHesaplar: vi.fn(),
  };
  render(
    <AjanModelMenusu
      raporlar={ek.raporlar ?? [CLAUDE, CODEX]}
      secilenAjan="claude"
      secilenModel={ek.secilenModel ?? null}
      secilenCaba={ek.secilenCaba ?? null}
      listeler={new Map(ek.listeler)}
      kurallar={ek.kurallarSecili ? { secili: true, onSec: vi.fn() } : undefined}
      {...cagrilar}
    />,
  );
  return cagrilar;
}

const HAZIR: [AjanTuru, ModelListesi] = [
  "claude",
  { durum: "hazir", modeller: [OPUS, HAIKU, LUNA] },
];
const dugme = (ad: RegExp | string) => screen.getByRole("button", { name: ad });
const modeller = () => within(screen.getByRole("group", { name: "Claude Code" }));
const caba = () => within(screen.getByRole("group", { name: "Çaba" }));
const adlar = (ogeler: HTMLElement[]) => ogeler.map((oge) => oge.textContent);
const basili = (bolum: ReturnType<typeof within>) =>
  adlar(bolum.getAllByRole("button", { pressed: true }));

describe("the agent and model menu", () => {
  it("has the list of the agent it opens on looked at, and of no other", () => {
    const { onBak, onListele } = ac();

    expect(onBak.mock.calls).toEqual([["claude"]]);
    expect(onListele).not.toHaveBeenCalled();
  });

  it("offers the default model while the list is on its way", () => {
    ac({ listeler: [["claude", { durum: "yukleniyor" }]] });

    expect(screen.getByRole("status").textContent).toBe("Claude Code model listesini veriyor");
    expect(basili(modeller())).toEqual(["Varsayılan modelClaude Code kendi seçer"]);
  });

  it("keeps the models in use while a new list is asked for, and says so", () => {
    ac({ listeler: [["claude", { durum: "hazir", modeller: [OPUS], yenileme: "suruyor" }]] });

    expect(screen.getByRole("status").textContent).toBe("liste yenileniyor");
    expect(modeller().getByRole("button", { name: /^Opus/ })).toBeTruthy();
  });

  it("marks the CLI's default until another model is chosen", () => {
    ac({ listeler: [HAZIR] });

    expect(screen.getByRole("status").textContent).toBe("3 model");
    expect(basili(modeller())).toEqual(["OpusMost capablevarsayılan"]);
    expect(screen.queryByText("Varsayılan model")).toBeNull();
  });

  it("marks the chosen model instead of the default", () => {
    ac({ listeler: [HAZIR], secilenModel: HAIKU });

    expect(basili(modeller())).toEqual(["HaikuFastest"]);
  });

  it("leaves the choice to the agent when its default is picked", async () => {
    const { onModel } = ac({ listeler: [HAZIR], secilenModel: HAIKU });

    await userEvent.click(dugme(/^Opus/));
    await userEvent.click(dugme(/^Haiku/));

    expect(onModel.mock.calls).toEqual([
      ["claude", null],
      ["claude", HAIKU],
    ]);
  });

  it("shows why an agent cannot start without choosing it or asking it anything", async () => {
    const { onAjan, onBak, onYenidenTara } = ac({
      raporlar: [CLAUDE, { ...CODEX, state: { status: "login_required" } }],
      listeler: [HAZIR],
    });

    await userEvent.click(dugme("Codex CLI · giriş gerekiyor"));

    expect(screen.getByText(/^Codex CLI.* giriş yapılmamış$/)).toBeTruthy();
    expect(onAjan).not.toHaveBeenCalled();
    expect(onBak.mock.calls).toEqual([["claude"]]);
    expect(screen.queryByRole("group", { name: "Çaba" })).toBeNull();
    await userEvent.click(dugme("Yeniden dene"));
    expect(onYenidenTara).toHaveBeenCalledOnce();
  });

  it("is walked with the arrow keys: agents and models side by side, the efforts below", async () => {
    ac({ listeler: [HAZIR], secilenCaba: "xhigh" });
    const bas = async (tuslar: string) => {
      await userEvent.keyboard(tuslar);
      return document.activeElement;
    };
    expect(document.activeElement).toBe(dugme(/^Claude Code/));

    expect(await bas("{ArrowDown}")).toBe(dugme(/^Codex CLI/));
    expect(await bas("{ArrowRight}")).toBe(dugme(/^Opus/));
    expect(await bas("{ArrowUp}")).toBe(dugme(/^Opus/));
    expect(await bas("{ArrowDown}{ArrowDown}")).toBe(dugme(/^Luna/));
    expect(await bas("{ArrowRight}")).toBe(dugme(/^Luna/));
    expect(await bas("{ArrowDown}")).toBe(dugme("Ekstra"));
    expect(await bas("{ArrowRight}")).toBe(dugme("Maksimum"));
    expect(await bas("{ArrowRight}")).toBe(dugme("Maksimum"));
    expect(await bas("{ArrowDown}")).toBe(dugme("Hesaplar ve modeller"));
    expect(await bas("{ArrowUp}{ArrowUp}")).toBe(dugme(/^Opus/));
    expect(await bas("{ArrowLeft}")).toBe(dugme(/^Claude Code/));
  });

  it("marks the rules' row while they pick, until an agent that cannot start is looked at", async () => {
    const isaretli = () =>
      [...document.querySelectorAll(".sec-ajan.on")].map((oge) => oge.textContent);
    ac({
      raporlar: [CLAUDE, { ...CODEX, state: { status: "cli_missing" } }],
      listeler: [HAZIR],
      kurallarSecili: true,
    });
    expect(isaretli()).toEqual(["Kurallar seçsin"]);
    expect(modeller().queryByRole("button", { pressed: true })).toBeNull();

    await userEvent.click(dugme("Codex CLI · kurulu değil"));

    expect(isaretli()).toEqual(["CxCodex"]);
  });

  it("keeps the focus in the menu when the list is asked for again", async () => {
    const { onListele } = ac({ listeler: [["claude", { durum: "alinamadi" }]] });

    await userEvent.click(dugme("Yeniden dene"));

    expect(onListele).toHaveBeenCalledExactlyOnceWith("claude");
    expect(document.activeElement).toBe(dugme(/^Claude Code/));
  });
});

describe("the effort in the menu", () => {
  it("is offered as the CLI lists it for the model that would run", async () => {
    const { onCaba } = ac({ listeler: [HAZIR] });

    expect(adlar(caba().getAllByRole("button"))).toEqual([
      "Varsayılan",
      "Düşük",
      "Yüksek",
      "Ekstra",
      "Maksimum",
    ]);
    expect(basili(caba())).toEqual(["Varsayılan"]);
    await userEvent.click(caba().getByRole("button", { name: "Maksimum" }));
    expect(onCaba).toHaveBeenCalledExactlyOnceWith("max");
  });

  it("goes with the chosen model, and keeps a word Phoenix does not know as it is", () => {
    ac({ listeler: [HAZIR], secilenModel: LUNA, secilenCaba: "turbo" });

    expect(adlar(caba().getAllByRole("button"))).toEqual([
      "Varsayılan",
      "minimal",
      "Orta",
      "turbo",
    ]);
    expect(basili(caba())).toEqual(["turbo"]);
  });

  it("has the names of the agent that is picked", () => {
    render(
      <AjanModelMenusu
        raporlar={[CLAUDE, CODEX]}
        secilenAjan="codex"
        secilenModel={null}
        secilenCaba="low"
        listeler={new Map([["codex", { durum: "hazir", modeller: [{ ...OPUS, name: "GPT" }] }]])}
        onAjan={vi.fn()}
        onModel={vi.fn()}
        onCaba={vi.fn()}
        onBak={vi.fn()}
        onListele={vi.fn()}
        onYenidenTara={vi.fn()}
        onHesaplar={vi.fn()}
      />,
    );

    expect(basili(caba())).toEqual(["Hafif"]);
    expect(adlar(caba().getAllByRole("button")).slice(2)).toEqual([
      "Yüksek",
      "Ekstra yüksek",
      "Maksimum",
    ]);
  });

  it("can be left to the agent again", async () => {
    const { onCaba } = ac({ listeler: [HAZIR], secilenCaba: "high" });

    await userEvent.click(caba().getByRole("button", { name: "Varsayılan" }));

    expect(onCaba).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("is not there for a model without one, nor while the rules pick", () => {
    ac({ listeler: [HAZIR], secilenModel: HAIKU });
    expect(screen.queryByRole("group", { name: "Çaba" })).toBeNull();
    ac({ listeler: [HAZIR], kurallarSecili: true });
    expect(screen.queryByRole("group", { name: "Çaba" })).toBeNull();
  });
});

describe("the name of an effort", () => {
  const m = ceviriler.tr;
  const adlari = (ajan: AjanTuru, ...cabalar: string[]) =>
    cabalar.map((aday) => cabaAdi(m, ajan, aday));

  it("is the one its agent's own program shows", () => {
    expect(adlari("claude", "low", "medium", "high", "xhigh", "max")).toEqual([
      "Düşük",
      "Orta",
      "Yüksek",
      "Ekstra",
      "Maksimum",
    ]);
    expect(adlari("codex", "low", "medium", "high", "xhigh", "max", "ultra")).toEqual([
      "Hafif",
      "Orta",
      "Yüksek",
      "Ekstra yüksek",
      "Maksimum",
      "Ultra",
    ]);
    expect(adlari("gemini", "low", "medium", "high", "xhigh")).toEqual([
      "Düşük",
      "Orta",
      "Yüksek",
      "Ekstra",
    ]);
  });

  it("is the CLI's own word where that agent has no such name", () => {
    expect(adlari("claude", "ultra", "constructor")).toEqual(["ultra", "constructor"]);
    expect(adlari("gemini", "max")).toEqual(["max"]);
  });

  it("is another one for each level in every language", () => {
    for (const dil of DILLER) {
      const hepsi = Object.values(ceviriler[dil].cabalar);
      expect(new Set(hepsi).size, dil).toBe(hepsi.length);
    }
  });

  it("follows the model, which Gemini's CLI has already named with it", () => {
    expect(modelVeCaba(m, "claude", "Opus 5.5", "xhigh")).toBe("Opus 5.5 · Ekstra");
    expect(modelVeCaba(m, "gemini", "gemini-helium-low", "low")).toBe("gemini-helium · Düşük");
    expect(modelVeCaba(m, "gemini", "gemini-helium-low", null)).toBe("gemini-helium-low");
  });
});
