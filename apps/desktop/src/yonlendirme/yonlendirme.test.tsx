import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { PolitikaBaglami, SINIRSIZ } from "../politika/kilitler";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { RoutingConditions } from "../protokol/uretilen/RoutingConditions";
import type { RoutingRule } from "../protokol/uretilen/RoutingRule";
import type { RoutingSettings } from "../protokol/uretilen/RoutingSettings";
import { CanliYonlendirme } from "./CanliYonlendirme";
import css from "./yonlendirme.css?raw";

const KOSULSUZ: RoutingConditions = {
  any_words: [],
  all_words: [],
  min_chars: null,
  max_chars: null,
  min_files: null,
  max_files: null,
  plan_first: false,
};

const kural = (id: string, model: string | null = "sonnet"): RoutingRule => ({
  id,
  name: `${id} işi`,
  when: { ...KOSULSUZ, any_words: [id] },
  to: { tier: "medium", agent: "claude", model },
});

const AYAR: RoutingSettings = {
  on: false,
  rules: [kural("belge"), kural("test"), kural("plan", "opus")],
  fallback: { tier: "medium", agent: "claude", model: null },
  whole_words: false,
  goes_up_unasked: false,
};

/** Holds the rules as the core does, and lists two models for Claude. */
class SahteCekirdek {
  readonly istekler: Request[] = [];
  ayar = AYAR;
  reddet: string | null = null;

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "get_routing":
        return { type: "routing", settings: this.ayar };
      case "set_routing":
        if (this.reddet) {
          throw new Error(this.reddet);
        }
        this.ayar = istek.params.settings;
        return { type: "accepted" };
      case "list_models":
        return {
          type: "models",
          models: ["sonnet", "haiku"].map((id) => ({
            id,
            name: `Model ${id}`,
            description: "",
            is_default: false,
          })),
        };
      case "try_routing": {
        const sira = this.ayar.rules.findIndex(({ when }) =>
          when.any_words.some((kelime) => istek.params.text.includes(kelime)),
        );
        const bulunan = this.ayar.rules[sira];
        return {
          type: "routing_trial",
          trial: {
            rule: bulunan ? { id: bulunan.id, number: sira + 1, name: bulunan.name } : null,
            to: bulunan?.to ?? this.ayar.fallback,
            files: 0,
            asks: bulunan?.id === "plan",
          },
        };
      }
      default:
        return { type: "accepted" };
    }
  };

  gonderilen(yontem: Request["method"]): Request[] {
    return this.istekler.filter((istek) => istek.method === yontem);
  }
}

const HAZIR: AgentReport[] = [
  { agent: "claude", state: { status: "ready" }, version: null },
  { agent: "codex", state: { status: "login_required" }, version: null },
];

let cekirdek: SahteCekirdek;
beforeEach(() => {
  localStorage.clear();
  cekirdek = new SahteCekirdek();
});

async function ac(politika: PolicyReport | null = null) {
  render(
    <PolitikaBaglami value={politika}>
      <CanliYonlendirme cekirdek={cekirdek} raporlar={HAZIR} yerel={null} />
    </PolitikaBaglami>,
  );
  await screen.findByRole("switch", { name: "Görev boyutuna göre model seç" });
}

const anahtar = () => screen.getByRole("switch", { name: "Görev boyutuna göre model seç" });
const satirlar = () => screen.getAllByRole("row").slice(1);
const adlar = () => satirlar().map((satir) => satir.querySelector(".ynl-ad")?.textContent);
const menuDugmesi = (ad: string) => screen.getByRole("button", { name: `${ad}: seçenekler` });
const pencere = () => within(screen.getByRole("dialog"));

async function menudenSec(ad: string, eylem: RegExp): Promise<void> {
  await userEvent.click(menuDugmesi(ad));
  await userEvent.click(screen.getByRole("menuitem", { name: eylem }));
}

describe("the switch", () => {
  it("is turned on only after the warning, and off at once", async () => {
    await ac();
    expect(screen.getByText(/başka bir sağlayıcıya gidebilir/)).toBeTruthy();
    await userEvent.click(anahtar());

    expect(pencere().getByText(/başka bir sağlayıcıya gidebilir/)).toBeTruthy();
    expect(cekirdek.gonderilen("set_routing")).toEqual([]);
    await userEvent.click(pencere().getByRole("button", { name: "İptal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.ayar.on).toBe(false);

    await userEvent.click(anahtar());
    await userEvent.click(pencere().getByRole("button", { name: "Aç" }));
    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("true"));
    expect(cekirdek.ayar).toEqual({ ...AYAR, on: true });
    expect(screen.getByText("Gevşetildi")).toBeTruthy();

    await userEvent.click(anahtar());
    await waitFor(() => expect(cekirdek.ayar.on).toBe(false));
    expect(screen.queryByText("Gevşetildi")).toBeNull();
  });
});

it("words are found with their endings until the user wants only whole ones", async () => {
  await ac();
  const eklerle = () => screen.getByRole("switch", { name: "Kelimeleri ekleriyle de bul" });
  expect(eklerle().getAttribute("aria-checked")).toBe("true");
  await userEvent.click(eklerle());
  await waitFor(() => expect(eklerle().getAttribute("aria-checked")).toBe("false"));
  expect(cekirdek.ayar).toEqual({ ...AYAR, whole_words: true });
});

it("a dearer model is asked about until the user wants no question", async () => {
  await ac();
  const sor = () => screen.getByRole("switch", { name: "Daha pahalı modele geçmeden sor" });
  expect(sor().getAttribute("aria-checked")).toBe("true");
  await userEvent.click(sor());
  await waitFor(() => expect(sor().getAttribute("aria-checked")).toBe("false"));
  expect(cekirdek.ayar).toEqual({ ...AYAR, goes_up_unasked: true });
  expect(screen.getByText("Gevşetildi")).toBeTruthy();
});

describe("the rules", () => {
  it("stand in their order with what they look at, and the row for no match last", async () => {
    await ac();

    expect(adlar()).toEqual(["belge işi", "test işi", "plan işi", "Hiçbiri eşleşmezse"]);
    const ikinci = within(satirlar()[1] as HTMLElement);
    expect(ikinci.getByText("02")).toBeTruthy();
    expect(ikinci.getByText("şunlardan biri geçiyorsa: test")).toBeTruthy();
    expect(ikinci.getByText("Orta")).toBeTruthy();
    // Listing models starts a CLI; while the rules pick nothing, nobody asks.
    expect(cekirdek.gonderilen("list_models")).toEqual([]);
  });

  it("move with the keyboard alone, and the focus goes along", async () => {
    await ac();
    menuDugmesi("test işi").focus();

    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await waitFor(() => expect(adlar()[0]).toBe("test işi"));
    expect(document.activeElement).toBe(menuDugmesi("test işi"));
    expect(screen.getByText("test işi: yeni sırası 1")).toBeTruthy();
    // At the top there is nowhere to go.
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(cekirdek.gonderilen("set_routing")).toHaveLength(1);

    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await waitFor(() => expect(adlar()[0]).toBe("belge işi"));
    expect(cekirdek.ayar.rules.map(({ id }) => id)).toEqual(["belge", "test", "plan"]);
  });

  it("move and go by the menu, which opens on its first entry", async () => {
    await ac();
    await userEvent.click(menuDugmesi("belge işi"));
    expect(document.activeElement?.textContent).toBe("Düzenle");
    const yukari = screen.getByRole<HTMLButtonElement>("menuitem", { name: /Yukarı taşı/ });
    expect(yukari.disabled).toBe(true);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();

    await menudenSec("belge işi", /Aşağı taşı/);
    await waitFor(() => expect(adlar().slice(0, 2)).toEqual(["test işi", "belge işi"]));
    await menudenSec("belge işi", /Kaldır/);
    await waitFor(() => expect(adlar()).toEqual(["test işi", "plan işi", "Hiçbiri eşleşmezse"]));
  });

  it("are written in a form that says what they mean and what is missing", async () => {
    await ac();
    await userEvent.click(screen.getByRole("button", { name: "Kural ekle" }));
    const kaydet = () => pencere().getByRole<HTMLButtonElement>("button", { name: "Kaydet" });
    expect(kaydet().disabled).toBe(true);
    expect(pencere().getByText("Koşula bir ad yaz.")).toBeTruthy();

    await userEvent.type(pencere().getByRole("textbox", { name: "Koşul" }), "Küçük iş");
    expect(pencere().getByText("En az bir koşul doldur.")).toBeTruthy();
    await userEvent.type(
      pencere().getByRole("textbox", { name: "Şu kelimelerden biri geçsin" }),
      "düzelt, ufak",
    );
    await userEvent.type(
      pencere().getByRole("textbox", { name: "Mesaj uzunluğu, karakter: en çok" }),
      "12x0",
    );
    expect(
      pencere().getByText("şunlardan biri geçiyorsa: düzelt, ufak; mesaj en çok 120 karakterse"),
    ).toBeTruthy();
    await userEvent.click(pencere().getByRole("button", { name: "Hafif" }));
    await userEvent.click(pencere().getByRole("button", { name: /^Model: / }));
    await userEvent.click(await pencere().findByRole("option", { name: "Model haiku" }));
    await userEvent.click(kaydet());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const yeni = cekirdek.ayar.rules[3];
    expect(yeni).toEqual({
      id: yeni?.id,
      name: "Küçük iş",
      when: { ...KOSULSUZ, any_words: ["düzelt", "ufak"], max_chars: 120 },
      to: { tier: "light", agent: "claude", model: "haiku" },
    });
    expect(yeni?.id).toBeTruthy();
  });

  it("change in the same form and keep their id and place", async () => {
    await ac();
    await menudenSec("test işi", /Düzenle/);
    const ad = pencere().getByRole<HTMLInputElement>("textbox", { name: "Koşul" });
    expect(ad.value).toBe("test işi");
    await userEvent.clear(ad);
    await userEvent.type(ad, "Deneme");
    await userEvent.click(pencere().getByRole("button", { name: "Kaydet" }));

    await waitFor(() => expect(adlar()[1]).toBe("Deneme"));
    expect(cekirdek.ayar.rules[1]).toEqual({ ...kural("test"), name: "Deneme" });
  });

  it("stay as they were when the core does not take a change, and it says why", async () => {
    cekirdek.reddet = "depo yazılamadı";
    await ac();
    await menudenSec("test işi", /Düzenle/);
    await userEvent.click(pencere().getByRole("button", { name: "Kaydet" }));

    expect((await pencere().findByRole("alert")).textContent).toBe("depo yazılamadı");
    await userEvent.click(pencere().getByRole("button", { name: "İptal" }));
    await menudenSec("test işi", /Kaldır/);
    expect((await screen.findByRole("alert")).textContent).toContain("depo yazılamadı");
    expect(adlar()).toHaveLength(4);
  });

  it("have a last row that can be changed but not removed", async () => {
    await ac();
    await userEvent.click(
      screen.getByRole("button", { name: "Hiçbiri eşleşmezse satırını düzenle" }),
    );
    await userEvent.click(pencere().getByRole("button", { name: "Hafif" }));
    // The key closes the list it is pressed in, not the dialog around it.
    await userEvent.click(pencere().getByRole("button", { name: /^Model: / }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    await userEvent.click(pencere().getByRole("button", { name: "Kaydet" }));

    await waitFor(() => expect(cekirdek.ayar.fallback.tier).toBe("light"));
  });
});

describe("a rule that cannot be followed", () => {
  it("is drawn locked with the reason and keeps its place", async () => {
    cekirdek.ayar = {
      ...AYAR,
      on: true,
      rules: [
        { ...kural("a"), to: { tier: "light", agent: "gemini", model: null } },
        { ...kural("b"), to: { tier: "light", agent: "codex", model: null } },
        kural("c", "opus"),
        kural("d"),
      ],
    };
    await ac({
      path: "C:/policy.json",
      state: { kind: "active" },
      limits: { ...SINIRSIZ, providers: ["claude", "codex", "local"] },
    });

    const neden = (sira: number) =>
      satirlar()[sira]?.querySelector(".pol-neden")?.textContent ?? null;
    await waitFor(() => expect(neden(2)).toBe("Bu model artık listede yok: Claude · opus"));
    expect(neden(0)).toBe("Politika dosyası izin vermiyor: Gemini (Antigravity)");
    expect(neden(1)).toBe("Codex CLI bağlı değil");
    expect(neden(3)).toBeNull();
    expect(cekirdek.gonderilen("list_models")).toHaveLength(1);
  });
});

describe("trying a rule", () => {
  it("shows what the core would pick and starts nothing", async () => {
    await ac();
    const alan = screen.getByRole("textbox", { name: "İş tarifi" });

    await userEvent.type(alan, "iki test ekle");
    await waitFor(() => expect(screen.getByText("Seçen kural:")).toBeTruthy());
    const sonuc = () => alan.parentElement?.querySelector("[role=status]")?.textContent;
    expect(sonuc()).toBe("Seçen kural:02test işi·Claude · sonnet");

    await userEvent.clear(alan);
    await userEvent.type(alan, "plan yap");
    await waitFor(() => expect(sonuc()).toContain("önce sana sorulur"));
    await userEvent.clear(alan);
    expect(sonuc()).toBe("");
    await userEvent.type(alan, "selam");
    await waitFor(() => expect(sonuc()).toContain("Eşleşen kural yok:"));

    const yapilan = new Set(cekirdek.istekler.map(({ method }) => method));
    expect(yapilan).toEqual(new Set(["get_routing", "try_routing"]));
  });

  it("asks about the plan only where a rule looks at it", async () => {
    cekirdek.ayar = {
      ...AYAR,
      rules: [{ ...kural("a"), when: { ...KOSULSUZ, plan_first: true } }],
    };
    await ac();
    await userEvent.type(screen.getByRole("textbox", { name: "İş tarifi" }), "x");
    await userEvent.click(screen.getByRole("switch", { name: "Önce plan açıkmış gibi dene" }));

    await waitFor(() =>
      expect(cekirdek.gonderilen("try_routing").at(-1)).toEqual({
        method: "try_routing",
        params: { text: "x", plan_first: true },
      }),
    );
  });
});

// The test page draws nothing, so the rules are read: a long name wraps, a long model is cut.
it("the table and the cards never widen what they stand in", () => {
  const blok = (secici: string) => {
    const bas = css.indexOf(`${secici} {`);
    return css.slice(bas, css.indexOf("}", bas));
  };
  expect(blok(".ynl-tablo-yeri")).toContain("position: relative");
  expect(blok("\n.ynl-tablo")).toContain("table-layout: fixed");
  expect(blok(".ynl-ad,\n.ynl-kosul")).toContain("overflow-wrap: anywhere");
  expect(blok("\n.ynl-model")).toContain("text-overflow: ellipsis");
  expect(blok(".ynl-degisim")).toContain("flex-wrap: wrap");
  expect(blok(".ynl-secenek")).toContain("overflow-wrap: anywhere");
  expect(blok(".who .pill.ynl-rozet")).toContain("text-overflow: ellipsis");
});
