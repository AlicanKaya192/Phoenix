import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

const BOS = {
  raporlar: [CLAUDE],
  secilenAjan: "claude",
  secilenModel: null,
  secilenCaba: null,
  listeler: new Map(),
  onModel: vi.fn(),
  onCaba: vi.fn(),
  onBak: vi.fn(),
  onListele: vi.fn(),
  onYenidenTara: vi.fn(),
  onHesaplar: vi.fn(),
} as const;
const HAZIR: [AjanTuru, ModelListesi] = [
  "claude",
  { durum: "hazir", modeller: [OPUS, HAIKU, LUNA] },
];
const dugme = (ad: RegExp | string) => screen.getByRole("button", { name: ad });
const grup = (ad: string) => within(screen.getByRole("group", { name: ad }));
const modeller = () => grup("Claude Code");
const cabayiAc = async () => {
  await userEvent.click(dugme(/^Çaba/));
  return grup("Çaba");
};
const adlar = (ogeler: HTMLElement[]) =>
  ogeler.map((oge) => oge.querySelector("span")?.textContent);
const basili = (bolum: ReturnType<typeof within>) =>
  adlar(bolum.getAllByRole("button", { pressed: true }));
const bas = async (tuslar: string) => {
  await userEvent.keyboard(tuslar);
  return document.activeElement;
};
const model = (ad: string): AgentModel => ({
  id: ad.toLowerCase(),
  name: ad,
  description: "",
  is_default: false,
});

describe("the model menu", () => {
  it("has the list of the agent that works looked at, and of no other", () => {
    const { onBak, onListele } = ac();

    expect(onBak.mock.calls).toEqual([["claude"]]);
    expect(onListele).not.toHaveBeenCalled();
  });

  it("offers the default model while the list is on its way", () => {
    ac({ listeler: [["claude", { durum: "yukleniyor" }]] });

    expect(screen.getByRole("status").textContent).toBe("Claude Code model listesini veriyor");
    expect(basili(modeller())).toEqual(["Varsayılan model"]);
  });

  it("keeps the models in use while a new list is asked for, and says so", () => {
    ac({ listeler: [["claude", { durum: "hazir", modeller: [OPUS], yenileme: "suruyor" }]] });

    expect(screen.getByRole("status").textContent).toBe("liste yenileniyor");
    expect(modeller().getByRole("button", { name: /^Opus/ })).toBeTruthy();
  });

  it("marks the CLI's default until another model is chosen", () => {
    ac({ listeler: [HAZIR] });

    expect(basili(modeller())).toEqual(["Opus"]);
    expect(dugme(/^Opus/).textContent).toBe("Opusvarsayılan");
    expect(screen.queryByText("Varsayılan model")).toBeNull();
  });

  it("names the model behind Claude's own word for its default", () => {
    const kendi = {
      ...OPUS,
      name: "Default (recommended)",
      description: "Opus 5.6 · Best for complex tasks",
    };
    ac({ listeler: [["claude", { durum: "hazir", modeller: [kendi, HAIKU] }]] });

    expect(modeller().getAllByRole("button")[0]?.textContent).toBe("VarsayılanOpus 5.6");
  });

  it("marks the chosen model instead of the default", () => {
    ac({ listeler: [HAZIR], secilenModel: HAIKU });

    expect(basili(modeller())).toEqual(["Haiku"]);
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

  it("keeps a long list short, with the chosen model in sight and the others beside it", async () => {
    const hepsi = [OPUS, ...["Bir", "İki", "Üç", "Dört", "Beş", "Altı", "Yedi"].map(model)];
    const { onModel } = ac({
      listeler: [["claude", { durum: "hazir", modeller: hepsi }]],
      secilenModel: hepsi[7],
    });
    expect(adlar(modeller().getAllByRole("button"))).toEqual([
      "Opus",
      "Bir",
      "İki",
      "Üç",
      "Dört",
      "Yedi",
    ]);

    await userEvent.click(dugme("Daha fazla model"));
    expect(adlar(grup("Daha fazla model").getAllByRole("button"))).toEqual(["Beş", "Altı"]);
    await userEvent.click(dugme("Altı"));

    expect(onModel).toHaveBeenCalledExactlyOnceWith("claude", hepsi[6]);
    expect(screen.queryByRole("group", { name: "Daha fazla model" })).toBeNull();
  });

  it("shows another agent's models beside it, and picks the agent with the model", async () => {
    const { onBak, onModel } = ac({
      listeler: [HAZIR, ["codex", { durum: "hazir", modeller: [{ ...OPUS, name: "GPT" }, LUNA] }]],
    });

    await userEvent.click(dugme("Codex CLI · hazır"));

    expect(onBak.mock.calls).toEqual([["claude"], ["codex"]]);
    expect(onModel).not.toHaveBeenCalled();
    expect(grup("Codex CLI").queryByRole("button", { pressed: true })).toBeNull();
    await userEvent.click(grup("Codex CLI").getByRole("button", { name: /^Luna/ }));
    expect(onModel).toHaveBeenCalledExactlyOnceWith("codex", LUNA);
    expect(screen.queryByRole("group", { name: "Codex CLI" })).toBeNull();
  });

  it("opens what the pointer rests on, and closes it over a row that opens nothing", async () => {
    ac({ listeler: [HAZIR] });

    await userEvent.hover(dugme(/^Çaba/));
    expect(await screen.findByRole("group", { name: "Çaba" })).toBeTruthy();
    await userEvent.hover(dugme(/^Haiku/));
    await waitFor(() => expect(screen.queryByRole("group", { name: "Çaba" })).toBeNull());
  });

  it("stays open when the pointer goes over to what it opened", async () => {
    ac({ listeler: [HAZIR] });
    const caba = await cabayiAc();

    // One right after the other: a busy computer may need longer between them than the menu waits.
    const [ustunden, vardigi] = [dugme(/^Haiku/), caba.getByRole("button", { name: /^Yüksek/ })];
    fireEvent.pointerEnter(ustunden);
    fireEvent.pointerEnter(vardigi);
    await new Promise((bitti) => setTimeout(bitti, 250));

    expect(screen.getByRole("group", { name: "Çaba" })).toBeTruthy();
  });

  it("opens in its own place where there is no room beside it, with a way back", async () => {
    const en = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(420);
    ac({ listeler: [HAZIR] });

    await cabayiAc();
    expect(screen.queryByRole("group", { name: "Claude Code" })).toBeNull();
    await userEvent.click(dugme("Geri"));

    expect(modeller().getByRole("button", { name: /^Opus/ })).toBeTruthy();
    expect(document.activeElement).toBe(dugme(/^Çaba/));
    en.mockRestore();
  });

  it.each([
    ["over the composer at the foot of the page", 640, null],
    ["under one that stands in the middle, where it would be cut off above", 300, "98px"],
    ["over a part of one that leaves too little room on both sides", 330, "80px"],
  ])("stands %s", (_yer, ust, tepe) => {
    const olcu = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        return new DOMRect(0, ust, 800, this.className === "comp" ? 90 : 0);
      });
    const { container } = render(
      <div className="compwrap">
        <div className="sec-yer">
          <AjanModelMenusu {...BOS} />
        </div>
        <div className="comp" />
      </div>,
    );
    const menu = container.querySelector<HTMLElement>(".sec-menu");

    expect(menu?.classList.contains("altta")).toBe(tepe !== null);
    expect(menu?.style.top).toBe(tepe ?? "");
    olcu.mockRestore();
  });

  it("is drawn smaller where not all of it would fit, and never below what can be read", () => {
    const boy = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(400);
    const olcegi = (yer: string) => {
      const { container, unmount } = render(
        <div>
          <style>{`.sec-kutu { max-height: ${yer} }`}</style>
          <AjanModelMenusu {...BOS} />
        </div>,
      );
      const { zoom, maxHeight } = (container.querySelector(".sec-kutu") as HTMLElement).style;
      unmount();
      return [zoom, maxHeight];
    };

    expect(olcegi("420px")).toEqual(["", ""]);
    expect(olcegi("320px")).toEqual(["0.8", "400px"]);
    expect(olcegi("100px")[0]).toBe("0.72");
    boy.mockRestore();
  });

  it("shows why an agent cannot start without choosing it or asking it anything", async () => {
    const { onModel, onBak, onYenidenTara } = ac({
      raporlar: [CLAUDE, { ...CODEX, state: { status: "login_required" } }],
      listeler: [HAZIR],
    });

    await userEvent.click(dugme("Codex CLI · giriş gerekiyor"));

    expect(screen.getByText(/^Codex CLI.* giriş yapılmamış$/)).toBeTruthy();
    expect(onModel).not.toHaveBeenCalled();
    expect(onBak.mock.calls).toEqual([["claude"]]);
    await userEvent.click(dugme("Yeniden dene"));
    expect(onYenidenTara).toHaveBeenCalledOnce();
  });

  it("is walked with the arrow keys, into what a row opens and out of it", async () => {
    const { onCaba } = ac({ listeler: [HAZIR], secilenCaba: "xhigh" });
    await waitFor(() => expect(document.activeElement).toBe(dugme(/^Opus/)));

    expect(await bas("{ArrowDown}")).toBe(dugme(/^Haiku/));
    expect(await bas("{ArrowRight}")).toBe(dugme(/^Haiku/));
    expect(await bas("{ArrowDown}{ArrowDown}")).toBe(dugme(/^Çaba/));
    await bas("{ArrowRight}");
    await waitFor(() => expect(document.activeElement).toBe(dugme(/^Ekstra/)));
    expect(await bas("{ArrowUp}")).toBe(dugme(/^Yüksek/));
    await bas("{ArrowLeft}");
    await waitFor(() => expect(document.activeElement).toBe(dugme(/^Çaba/)));
    expect(screen.queryByRole("group", { name: "Çaba" })).toBeNull();
    expect(onCaba).not.toHaveBeenCalled();
  });

  it("picks a model by its digit", async () => {
    const { onModel } = ac({ listeler: [HAZIR] });
    await waitFor(() => expect(document.activeElement).toBe(dugme(/^Opus/)));

    await bas("3");
    await bas("9");

    expect(onModel.mock.calls).toEqual([["claude", LUNA]]);
  });

  it("marks the rules' row and no model while they pick", () => {
    ac({ listeler: [HAZIR], kurallarSecili: true });

    expect(dugme("Kurallar seçsin").getAttribute("aria-pressed")).toBe("true");
    expect(modeller().queryByRole("button", { pressed: true })).toBeNull();
  });

  it("keeps the focus in the menu when the list is asked for again", async () => {
    const { onListele } = ac({ listeler: [["claude", { durum: "alinamadi" }]] });

    await userEvent.click(dugme("Yeniden dene"));

    expect(onListele).toHaveBeenCalledExactlyOnceWith("claude");
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(dugme("Yeniden dene"));
  });
});

describe("the effort in the menu", () => {
  it("is offered as the CLI lists it for the model that would run", async () => {
    const { onCaba } = ac({ listeler: [HAZIR] });
    expect(dugme(/^Çaba/).textContent).toBe("ÇabaVarsayılan");

    const caba = await cabayiAc();

    expect(adlar(caba.getAllByRole("button"))).toEqual([
      "Varsayılan",
      "Düşük",
      "Yüksek",
      "Ekstra",
      "Maksimum",
    ]);
    expect(basili(caba)).toEqual(["Varsayılan"]);
    await userEvent.click(caba.getByRole("button", { name: /^Maksimum/ }));
    expect(onCaba).toHaveBeenCalledExactlyOnceWith("max");
    expect(screen.queryByRole("group", { name: "Çaba" })).toBeNull();
  });

  it("goes with the chosen model, and keeps a word Phoenix does not know as it is", async () => {
    ac({ listeler: [HAZIR], secilenModel: LUNA, secilenCaba: "turbo" });
    expect(dugme(/^Çaba/).textContent).toBe("Çabaturbo");

    const caba = await cabayiAc();

    expect(adlar(caba.getAllByRole("button"))).toEqual(["Varsayılan", "minimal", "Orta", "turbo"]);
    expect(basili(caba)).toEqual(["turbo"]);
  });

  it("has the names of the agent that is picked", async () => {
    render(
      <AjanModelMenusu
        raporlar={[CLAUDE, CODEX]}
        secilenAjan="codex"
        secilenModel={null}
        secilenCaba="low"
        listeler={new Map([["codex", { durum: "hazir", modeller: [{ ...OPUS, name: "GPT" }] }]])}
        onModel={vi.fn()}
        onCaba={vi.fn()}
        onBak={vi.fn()}
        onListele={vi.fn()}
        onYenidenTara={vi.fn()}
        onHesaplar={vi.fn()}
      />,
    );

    const caba = await cabayiAc();

    expect(basili(caba)).toEqual(["Hafif"]);
    expect(adlar(caba.getAllByRole("button")).slice(2)).toEqual([
      "Yüksek",
      "Ekstra yüksek",
      "Maksimum",
    ]);
  });

  it("can be left to the agent again", async () => {
    const { onCaba } = ac({ listeler: [HAZIR], secilenCaba: "high" });

    await userEvent.click((await cabayiAc()).getByRole("button", { name: "Varsayılan" }));

    expect(onCaba).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("is not there for a model without one, nor while the rules pick", () => {
    ac({ listeler: [HAZIR], secilenModel: HAIKU });
    expect(screen.queryByRole("button", { name: /^Çaba/ })).toBeNull();
    ac({ listeler: [HAZIR], kurallarSecili: true });
    expect(screen.queryByRole("button", { name: /^Çaba/ })).toBeNull();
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
