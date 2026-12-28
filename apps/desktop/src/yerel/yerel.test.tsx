import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AjanModelMenusu } from "../ajanSecimi/AjanModelMenusu";
import { YEREL_MODELLER } from "../ayarlar/ornekVeri";
import { BaglantiKartlari } from "../baglanti/BaglantiKartlari";
import { ceviriler as baglanti } from "../baglanti/metinler";
import { DilSaglayici, useDilSecimi } from "../dil/DilSaglayici";
import { DILLER, type Dil, DilBaglami } from "../dil/dil";
import { Kullanim } from "../kullanim/Kullanim";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { ceviriler as politika } from "../politika/metinler";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import type { LocalNotice } from "../protokol/uretilen/LocalNotice";
import { ceviriler as sohbet } from "../sohbet/metinler";
import { ceviriler } from "./metinler";
import { YerelBildirim } from "./YerelBildirim";
import { YerelModellerGrubu } from "./YerelModellerGrubu";
import css from "./yerel.css?raw";
import { yerelKart } from "./yerelKart";

const CLAUDE: AgentReport = { agent: "claude", state: { status: "ready" }, version: null };
const KAPALI: LocalModels = { find: false, models: [], locked_by_policy: false };
const IZINSIZ: LocalModels = { ...KAPALI, locked_by_policy: true };
const BULUNAMADI: LocalModels = { ...KAPALI, find: true };
const ACIK_YOK: LocalModels = {
  ...YEREL_MODELLER,
  models: YEREL_MODELLER.models.map((model) => ({ ...model, enabled: false })),
};
const [QWEN, DEEPSEEK] = YEREL_MODELLER.models;
/** One of the two found models is switched on. */
const BIRI_ACIK: LocalModels = {
  ...YEREL_MODELLER,
  models: YEREL_MODELLER.models.map((model) => ({ ...model, enabled: model.id === QWEN?.id })),
};
/** The menu's row; the button beside it is called "Yerel modelleri ara". */
const YEREL = /^Yerel modeller(?!i)/;
const OTOMATIK = "Bilgisayardaki modelleri otomatik bul";
const dugme = (ad: RegExp | string) => screen.getByRole("button", { name: ad });

describe("the local models in the agent and model menu", () => {
  function ac(modeller: LocalModels, secili = false) {
    const cagrilar = {
      onModel: vi.fn(),
      onCaba: vi.fn(),
      onBak: vi.fn(),
      onListele: vi.fn(),
      onYenidenTara: vi.fn(),
      onHesaplar: vi.fn(),
    };
    const yerel = { modeller, araniyor: false, onAra: vi.fn(), onTara: vi.fn() };
    render(
      <AjanModelMenusu
        raporlar={[CLAUDE]}
        secilenAjan={secili ? "local" : "claude"}
        secilenModel={
          secili && QWEN
            ? { id: QWEN.id, name: QWEN.name, description: "", is_default: false }
            : null
        }
        secilenCaba={null}
        listeler={new Map()}
        yerel={yerel}
        {...cagrilar}
      />,
    );
    return { ...cagrilar, ...yerel };
  }
  const bolum = () => within(screen.getByRole("group", { name: "Yerel modeller" }));

  it("stand in a section of their own, each under the server that offers it", async () => {
    const { onModel, onBak } = ac(YEREL_MODELLER);
    expect(dugme("Yerel modeller · 2 model · Ollama, LM Studio")).toBeTruthy();

    await userEvent.click(dugme(YEREL));

    expect(bolum().getByText("127.0.0.1:11434")).toBeTruthy();
    expect(bolum().getByText("127.0.0.1:1234")).toBeTruthy();
    expect(bolum().getByText("30.5B · Q4_K_M")).toBeTruthy();
    await userEvent.click(bolum().getByRole("button", { name: /^deepseek/ }));
    expect(onModel).toHaveBeenCalledExactlyOnceWith("local", {
      id: DEEPSEEK?.id,
      name: DEEPSEEK?.name,
      description: "",
      is_default: false,
    });
    // The core has no list of models to give for them.
    expect(onBak.mock.calls.flat()).not.toContain("local");
  });

  it("offer only what the user switched on, and mark the chosen one", async () => {
    ac(BIRI_ACIK, true);

    const satirlar = bolum().getAllByRole("button");
    expect(satirlar.map((satir) => satir.title)).toEqual([QWEN?.name]);
    expect(satirlar[0]?.getAttribute("aria-pressed")).toBe("true");
    // They are the menu itself now, not one of the others beside it.
    expect(screen.queryByRole("button", { name: YEREL })).toBeNull();
  });

  it("are looked for again when the section opens, but only while the search is on", async () => {
    const acik = ac(YEREL_MODELLER);
    await userEvent.click(dugme(YEREL));
    expect(acik.onTara).toHaveBeenCalledOnce();
  });

  it("say that nothing was looked at while the search is off", async () => {
    const { onAra, onTara } = ac(KAPALI);
    await userEvent.click(dugme(YEREL));

    expect(onTara).not.toHaveBeenCalled();
    expect(screen.getByText(/^Henüz hiçbir sunucuya bakılmadı/)).toBeTruthy();
    await userEvent.click(dugme("Yerel modelleri ara"));
    expect(onAra).toHaveBeenCalledOnce();
    expect(document.activeElement?.contains(dugme("Yerel modelleri ara"))).toBe(true);
  });

  it("say that the policy file keeps them out, and offer nothing to press", async () => {
    const { onAra, onTara } = ac(IZINSIZ);
    expect(dugme("Yerel modeller · politika izin vermiyor")).toBeTruthy();
    await userEvent.click(dugme(YEREL));

    expect(screen.getByText("Yerel modeller kullanılamaz")).toBeTruthy();
    const panel = screen.getByText("Yerel modeller kullanılamaz").parentElement as HTMLElement;
    expect(within(panel).queryByRole("button")).toBeNull();
    expect(onAra).not.toHaveBeenCalled();
    expect(onTara).not.toHaveBeenCalled();
  });

  it("lead to the switches when none of the found ones is on", async () => {
    const { onHesaplar } = ac(ACIK_YOK);
    await userEvent.click(dugme(YEREL));

    expect(screen.queryByRole("group", { name: "Yerel modeller" })).toBeNull();
    const panel = within(screen.getByText("Açık yerel model yok").parentElement as HTMLElement);
    await userEvent.click(panel.getByRole("button", { name: "Hesaplar ve modeller" }));
    expect(onHesaplar).toHaveBeenCalledOnce();
  });

  it("name where the core looked when it found nothing", async () => {
    const { onTara } = ac(BULUNAMADI);
    await userEvent.click(dugme(YEREL));

    expect(
      screen.getByText(/127\.0\.0\.1.*Ollama, LM Studio, llama\.cpp, vLLM ve Jan/),
    ).toBeTruthy();
    await userEvent.click(dugme("Yeniden tara"));
    expect(onTara).toHaveBeenCalledTimes(2);
  });
});

describe("the local models on the accounts page", () => {
  it("show the search and a switch for each model", async () => {
    const onArama = vi.fn();
    const onModel = vi.fn();
    render(<YerelModellerGrubu yerel={BIRI_ACIK} onArama={onArama} onModel={onModel} />);

    const anahtar = (ad: string) => screen.getByRole("switch", { name: ad });
    const acikMi = (ad: string) => anahtar(ad).getAttribute("aria-checked");
    expect(acikMi(OTOMATIK)).toBe("true");
    expect(acikMi("qwen3-coder:30b")).toBe("true");
    expect(acikMi("deepseek-r1-distill-qwen-14b")).toBe("false");
    expect(screen.getByText("LM Studio · 127.0.0.1:1234")).toBeTruthy();

    await userEvent.click(anahtar("deepseek-r1-distill-qwen-14b"));
    await userEvent.click(anahtar("qwen3-coder:30b"));
    await userEvent.click(anahtar(OTOMATIK));
    expect(onModel.mock.calls).toEqual([
      [DEEPSEEK?.id, true],
      [QWEN?.id, false],
    ]);
    expect(onArama).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("offer no scan and claim nothing about the servers while the search is off", () => {
    render(<YerelModellerGrubu yerel={KAPALI} />);

    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("button", { name: "Yeniden tara" })).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("the local models' card", () => {
  function kart(yerel: LocalModels) {
    const eylemler = { onAra: vi.fn(), onTara: vi.fn(), onModelSec: vi.fn(), onBasla: vi.fn() };
    const metinler = {
      yerel: ceviriler.tr,
      sohbet: sohbet.tr,
      baglanti: baglanti.tr,
      politika: politika.tr,
    };
    render(
      <BaglantiKartlari
        raporlar={[{ ...CLAUDE, state: { status: "login_required" } }]}
        ekKartlar={[yerelKart(yerel, metinler, eylemler)]}
        oturumVar
        onGiris={vi.fn()}
        onSayfaAc={vi.fn()}
        onBasla={vi.fn()}
        onYenidenTara={vi.fn()}
        onKlasorSec={vi.fn()}
      />,
    );
    const oge = within(screen.getByRole("article", { name: "Yerel modeller" }));
    return { oge, ...eylemler };
  }

  it.each([
    ["off", KAPALI, "Kapalı", "Yerel modelleri ara", "onAra"],
    ["without a server", BULUNAMADI, "Bulunamadı", "Yeniden tara", "onTara"],
    ["with nothing switched on", ACIK_YOK, "2 model bulundu", "Model seç", "onModelSec"],
    ["ready", BIRI_ACIK, "Hazır", "Yerel modelle başla", "onBasla"],
  ] as const)("%s says so and offers the one next step", async (_hal, yerel, durum, ad, eylem) => {
    const { oge, ...eylemler } = kart(yerel);

    expect(oge.getByText(durum)).toBeTruthy();
    await userEvent.click(oge.getByRole("button", { name: `Yerel modeller: ${ad}` }));
    expect(eylemler[eylem]).toHaveBeenCalledOnce();
  });

  it("kept out by the policy file says so and offers no step", () => {
    const { oge } = kart(IZINSIZ);

    expect(oge.getByText("politika izin vermiyor")).toBeTruthy();
    expect(oge.queryByRole("button")).toBeNull();
  });
});

describe("what a local model's reply does not say itself", () => {
  const SEBEPLER = Object.keys(ceviriler.tr.bildirimler) as LocalNotice[];

  it.each(SEBEPLER)("is told for %s", (bildirim) => {
    render(<YerelBildirim bildirim={bildirim} />);

    const bilgi = ["history_shortened", "length_limit", "tool_call_ignored"].includes(bildirim);
    expect(screen.getByRole(bilgi ? "note" : "alert").textContent).toBe(
      ceviriler.tr.bildirimler[bildirim],
    );
  });
});

describe("the usage section", () => {
  const ac = (yerelModel?: number) =>
    render(<Kullanim raporlar={[CLAUDE]} kotalar={new Map()} yerelModel={yerelModel} />);

  it("has a row without a quota for the models that are on", () => {
    ac(2);
    expect(screen.getByText("2 model açık").closest(".kul-satir")?.textContent).toContain(
      "kota yok",
    );
  });

  it("has none while no local model is on", () => {
    ac();
    expect(screen.queryByText("kota yok")).toBeNull();
  });
});

function Ad() {
  const [, degistir] = useDilSecimi();
  return (
    <>
      <p>{AJAN_ADLARI.local.ad}</p>
      {DILLER.map((dil) => (
        <button key={dil} type="button" onClick={() => degistir(dil)}>
          {dil}
        </button>
      ))}
    </>
  );
}

describe("the name of a local model's session", () => {
  it.each(DILLER)("is drawn at once in %s", async (dil: Dil) => {
    const baska = DILLER.find((aday) => aday !== dil) as Dil;
    render(
      <DilSaglayici ilkDil={baska}>
        <Ad />
      </DilSaglayici>,
    );
    expect(screen.getByRole("paragraph").textContent).toBe(ceviriler[baska].ad);

    await userEvent.click(dugme(dil));

    expect(screen.getByRole("paragraph").textContent).toBe(ceviriler[dil].ad);
  });
});

// The test page draws nothing, so the rules are read.
it("a long model name moves nothing sideways", () => {
  const kural = (secici: string) => css.slice(css.indexOf(`\n${secici} {`)).split("}", 1)[0];

  expect(kural(".yer-ad")).toContain("overflow-wrap: anywhere");
  expect(kural(".yer-bildirim > span")).toContain("overflow-wrap: anywhere");
  expect(kural(".acc > .pcol:has(+ .sp + .tg) b")).toContain("text-overflow: ellipsis");
});

it("every language says that a local model is free and uses no tools", () => {
  for (const dil of DILLER) {
    render(
      <DilBaglami value={dil}>
        <YerelBildirim bildirim="tool_call_ignored" />
      </DilBaglami>,
    );
    expect(ceviriler[dil].ucretsiz).not.toBe("");
  }
  expect(screen.getAllByRole("note").map((oge) => oge.textContent)).toEqual(
    DILLER.map((dil) => ceviriler[dil].bildirimler.tool_call_ignored),
  );
});
