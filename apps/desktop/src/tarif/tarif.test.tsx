import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { istekSinifi } from "../komutlar/komutlar";
import { OdemeBaglami } from "../ortak/isSiniri";
import { IstekHatasi } from "../protokol/istemci";
import type { Batch } from "../protokol/uretilen/Batch";
import type { RecipeListing } from "../protokol/uretilen/RecipeListing";
import type { RecipeReply } from "../protokol/uretilen/RecipeReply";
import type { RecipeRequest } from "../protokol/uretilen/RecipeRequest";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { RoutineRequest } from "../protokol/uretilen/RoutineRequest";
import { CanliRutinler } from "../rutin/CanliRutinler";
import { ORNEK_LISTE, ORNEK_TANIMLAR } from "../rutin/ornekRutinler";
import { useRutinler } from "../rutin/useRutinler";
import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { TasarimKipi } from "../uygulama/TasarimKipi";
import { ORNEK_TARIFLER, SUREN_YIGIN, SURUM_NOTU, TUR_IPUCU } from "./ornekTarifler";
import { BAKMA_ARASI_MS } from "./useTarifler";

const PROJE = "C:/projeler/odyssey";
const HATA = new IstekHatasi({ code: "internal", message: "refused", agent_state: null });

/** A core that keeps what it was asked and answers from a list. */
class TarifCekirdegi {
  liste: RecipeListing = ORNEK_TARIFLER;
  readonly istekler: RecipeRequest[] = [];
  readonly gorevler: RoutineRequest[] = [];
  readonly cevaplar: Request[] = [];
  cevap: ((istek: RecipeRequest) => RecipeReply | null) | null = null;
  okunmaz = false;

  istek = async (istek: Request): Promise<ResponseBody> => {
    switch (istek.method) {
      case "recipes": {
        const { request } = istek.params;
        if (request.kind !== "look") {
          this.istekler.push(request);
        }
        if (this.okunmaz) {
          throw HATA;
        }
        const reply = this.cevap?.(request) ?? { kind: "listing" as const, listing: this.liste };
        return { type: "recipes", reply };
      }
      case "routines":
        this.gorevler.push(istek.params.request);
        return { type: "routines", reply: { kind: "listing", listing: ORNEK_LISTE } };
      case "answer_permission":
        this.cevaplar.push(istek);
        return { type: "accepted" };
      case "get_agent_definitions":
        return { type: "agent_definitions", definitions: ORNEK_TANIMLAR, roles: [], standings: [] };
      default:
        return ORNEK_CEKIRDEK.istek(istek);
    }
  };
}

function Sayfa({ cekirdek, onSohbetiAc }: { cekirdek: TarifCekirdegi; onSohbetiAc?: () => void }) {
  return (
    <CanliRutinler
      cekirdek={cekirdek}
      rutinler={useRutinler(cekirdek)}
      projeler={[PROJE]}
      proje={PROJE}
      onKlasorSec={async () => null}
      onSohbetiAc={onSohbetiAc ?? (() => {})}
      onKapat={() => {}}
    />
  );
}

async function ac(
  bolum: "Tarifler" | "Yığınlar",
  cekirdek = new TarifCekirdegi(),
  onSohbetiAc?: () => void,
  odemeli = true,
) {
  render(
    <OdemeBaglami value={odemeli}>
      <Sayfa cekirdek={cekirdek} onSohbetiAc={onSohbetiAc} />
    </OdemeBaglami>,
  );
  await userEvent.click(await screen.findByRole("button", { name: bolum }));
  return cekirdek;
}
const bas = async (name: string | RegExp, icinde: ReturnType<typeof within> = screen) =>
  userEvent.click(await icinde.findByRole("button", { name }));
const pencere = () => within(screen.getByRole("dialog"));
const dosya = (metin: string) => new File([metin], "indirilen.yaml", { type: "text/yaml" });

afterEach(() => vi.useRealTimers());

describe("the recipes", () => {
  it("stand there with what they hold, who uses them and whether they are approved", async () => {
    await ac("Tarifler");
    const satir = (await screen.findByText("changelog-denetimi", { selector: "li > span" }))
      .parentElement as HTMLElement;
    expect(within(satir).getByText("surum-notu")).toBeTruthy();
    expect(within(satir).getByText("Onaylı")).toBeTruthy();
    expect(screen.getByText("Yığın: Tür ipuçları ekle", { exact: false })).toBeTruthy();
    expect(screen.getByText("Onay bekliyor")).toBeTruthy();
    expect(screen.getByText("4 adım · 1 alt tarif · {surum}")).toBeTruthy();
  });

  it("say why one cannot run", async () => {
    const cekirdek = new TarifCekirdegi();
    cekirdek.liste = {
      ...ORNEK_TARIFLER,
      recipes: [{ ...SURUM_NOTU, problem: { kind: "no_such_agent", name: "Belgeci" } }],
    };
    await ac("Tarifler", cekirdek);
    expect(await screen.findByText("Belgeci adlı ajan yok")).toBeTruthy();
  });

  it("say that an agent may not run the command of its step", async () => {
    const cekirdek = new TarifCekirdegi();
    const problem = { kind: "may_not_run_commands", name: "Belgeci" } as const;
    cekirdek.liste = { ...ORNEK_TARIFLER, recipes: [{ ...SURUM_NOTU, problem }] };
    await ac("Tarifler", cekirdek);
    expect(await screen.findByText("Belgeci ajanının komut çalıştırma izni kapalı")).toBeTruthy();
  });

  it("show the whole text of a file from elsewhere before it is kept", async () => {
    const cekirdek = await ac("Tarifler");
    cekirdek.cevap = ({ kind }) =>
      kind === "preview"
        ? { kind, recipe: { ...SURUM_NOTU, approved: false }, replaces: true }
        : null;
    await userEvent.upload(await screen.findByLabelText("Tarif içe aktar"), dosya("ad: x"));

    const { getByText } = pencere();
    expect(getByText(/gorev: "CHANGELOG.md için \{surum\} bölümünü yaz"/)).toBeTruthy();
    expect(getByText("4 adım okundu; hiçbiri onaysız çalışmaz")).toBeTruthy();
    expect(getByText(/^Komut çalıştırıyor: python scripts/)).toBeTruthy();
    expect(getByText(/yerine geçer ve yeniden onay ister/)).toBeTruthy();
    expect(cekirdek.istekler).toEqual([{ kind: "preview", text: "ad: x" }]);

    await bas("İçe aktar", pencere());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.istekler[1]).toEqual({ kind: "import", text: SURUM_NOTU.text });
  });

  it("keep no file that cannot be read, and name the line", async () => {
    const cekirdek = await ac("Tarifler");
    const problem = { kind: "unreadable", line: 4 } as const;
    cekirdek.cevap = () => ({
      kind: "preview",
      recipe: { ...SURUM_NOTU, steps: [], step_count: 0, depth: 0, problem },
      replaces: false,
    });
    await userEvent.upload(await screen.findByLabelText("Tarif içe aktar"), dosya("bozuk"));
    expect(pencere().getByText("4. satır anlaşılmadı")).toBeTruthy();
    expect(pencere().getByRole<HTMLButtonElement>("button", { name: "İçe aktar" }).disabled).toBe(
      true,
    );
  });

  it("are approved step by step, and by the fingerprint of what was shown", async () => {
    const cekirdek = new TarifCekirdegi();
    cekirdek.liste = { ...ORNEK_TARIFLER, recipes: [{ ...SURUM_NOTU, approved: false }] };
    await ac("Tarifler", cekirdek);
    await bas("surum-notu: seçenekler");
    await userEvent.click(screen.getByRole("menuitem", { name: "Adımları onayla" }));

    expect(pencere().getByText("Adım 1 / 3")).toBeTruthy();
    expect(pencere().queryByText(/baglanti_tara/)).toBeNull();
    await bas("Bu adımı onayla", pencere());
    expect(pencere().getByText(/O tarif ayrıca onaylanır/)).toBeTruthy();
    await bas("Bu adımı onayla", pencere());
    expect(pencere().getByText("python scripts/baglanti_tara.py CHANGELOG.md")).toBeTruthy();
    expect(cekirdek.istekler).toEqual([]);
    await bas("Bu adımı onayla", pencere());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.istekler).toEqual([
      { kind: "approve", name: "surum-notu", fingerprint: SURUM_NOTU.fingerprint },
    ]);
  });

  it("stay in the dialog with the reason when the file has changed meanwhile", async () => {
    const cekirdek = new TarifCekirdegi();
    cekirdek.liste = { ...ORNEK_TARIFLER, recipes: [{ ...TUR_IPUCU, approved: false }] };
    await ac("Tarifler", cekirdek);
    cekirdek.cevap = ({ kind }) =>
      kind === "approve" ? { kind: "refused", refusal: "has_changed" } : null;
    await bas("tur-ipucu: seçenekler");
    await userEvent.click(screen.getByRole("menuitem", { name: "Adımları onayla" }));
    await bas("Bu adımı onayla", pencere());
    expect((await pencere().findByRole("alert")).textContent).toContain("Dosya bu arada değişti");
  });

  it("can be looked at again without approving anything", async () => {
    const cekirdek = await ac("Tarifler");
    await bas("tur-ipucu: seçenekler");
    await userEvent.click(screen.getByRole("menuitem", { name: "Adımlara bak" }));
    await bas("Kapat", {
      ...pencere(),
      findByRole: async () => pencere().getAllByRole("button", { name: "Kapat" })[1],
    } as never);
    expect(cekirdek.istekler).toEqual([]);
  });

  it("are removed after a question, and may go only so deep", async () => {
    const cekirdek = await ac("Tarifler");
    await bas("tur-ipucu: seçenekler");
    await userEvent.click(screen.getByRole("menuitem", { name: "Kaldır" }));
    expect(pencere().getByText(/Dosya silinmez/)).toBeTruthy();
    await bas("Kaldır", pencere());
    await bas("Artır");
    expect(cekirdek.istekler).toEqual([
      { kind: "remove", name: "tur-ipucu" },
      { kind: "set_depth", depth: 4 },
    ]);
  });

  it("can be asked for again when they could not be read", async () => {
    const cekirdek = new TarifCekirdegi();
    cekirdek.okunmaz = true;
    await ac("Tarifler", cekirdek);
    expect(await screen.findByText("Tarifler okunamadı.")).toBeTruthy();
    cekirdek.okunmaz = false;
    await bas("Yeniden dene");
    expect(await screen.findByText("4 tarif")).toBeTruthy();
  });
});

describe("the batches", () => {
  it("show how each task went and report the one that was left out", async () => {
    const onSohbetiAc = vi.fn();
    await ac("Yığınlar", undefined, onSohbetiAc);
    const ayrinti = within(await screen.findByRole("region", { name: "Tür ipuçları ekle" }));
    expect(ayrinti.getByText("$3,10 / $5,00")).toBeTruthy();
    const rapor = within(ayrinti.getByRole("region", { name: "Rapor" }));
    expect(rapor.getByText("3 görev bitti")).toBeTruthy();
    expect(rapor.getByText(/3 kez başarısız oldu, atlandı/)).toBeTruthy();
    expect(rapor.getByText(/has no attribute "puan"/)).toBeTruthy();
    expect(rapor.getByText("1 görev kaldı")).toBeTruthy();

    await bas("app/ders/konum.py", ayrinti);
    expect(onSohbetiAc).toHaveBeenCalledExactlyOnceWith("konum.py");
  });

  it("can be stopped while they run, and go on with a higher limit afterwards", async () => {
    const cekirdek = await ac("Yığınlar");
    await bas("Durdur");
    await bas(/^Docstring/);
    expect(screen.queryByRole("button", { name: "Durdur" })).toBeNull();
    const sinir = screen.getByRole("textbox", { name: "Toplam sınır (dolar)" });
    await userEvent.clear(sinir);
    await userEvent.type(sinir, "8");
    await bas("Kalanları sürdür");
    await bas("Listeden kaldır");
    expect(cekirdek.istekler).toEqual([
      { kind: "stop_batch", id: "ipucu" },
      { kind: "go_on_with_batch", id: "docstring", spending_limit_micro_usd: 8_000_000 },
      { kind: "remove_batch", id: "docstring" },
    ]);
  });

  it("show a member how much of the limit is used, and no money", async () => {
    const cekirdek = await ac("Yığınlar", undefined, undefined, false);
    const ayrinti = within(await screen.findByRole("region", { name: "Tür ipuçları ekle" }));
    expect(ayrinti.getByRole("progressbar", { name: "Sınırın kullanılan kısmı" })).toBeTruthy();
    expect(ayrinti.getByText("%62")).toBeTruthy();
    await bas(/^Docstring/);
    expect(document.body.textContent).not.toMatch(/\$|dolar|harca|tutar/i);

    const yigin = cekirdek.liste.batches.find(({ id }) => id === "docstring");
    await bas("Kalanları sürdür");
    // As much again as it was given before.
    const yeni = (yigin?.spent_micro_usd ?? 0) + (yigin?.draft.spending_limit_micro_usd ?? 0);
    expect(cekirdek.istekler).toEqual([
      { kind: "go_on_with_batch", id: "docstring", spending_limit_micro_usd: yeni },
    ]);

    await bas("Yeni yığın");
    const sinir = within(screen.getByRole("group", { name: "Toplam iş sınırı" }));
    expect(sinir.getByRole("button", { name: "Orta" }).getAttribute("aria-pressed")).toBe("true");
    expect(document.body.textContent).not.toMatch(/\$|dolar|harca/i);
  });

  it("are not shown as done well when a task was left out", async () => {
    const cekirdek = new TarifCekirdegi();
    const biten: Batch = {
      ...SUREN_YIGIN,
      state: "finished",
      tasks: SUREN_YIGIN.tasks.slice(0, 1).map((it) => ({ ...it, state: "skipped" as const })),
    };
    cekirdek.liste = { ...ORNEK_TARIFLER, batches: [biten] };
    await ac("Yığınlar", cekirdek);
    const durum = await screen.findByText("Bitti");
    expect(durum.className).toContain("rtn-wait");
  });

  it("let the user answer what no rule names", async () => {
    const cekirdek = new TarifCekirdegi();
    const bekleyen: Batch = {
      ...SUREN_YIGIN,
      state: "needs_user",
      question: { request_id: "k", fingerprint: "iz", tool: "Bash", about: "git push" },
    };
    cekirdek.liste = { ...ORNEK_TARIFLER, batches: [bekleyen] };
    await ac("Yığınlar", cekirdek);
    expect(await screen.findByText("git push")).toBeTruthy();
    await bas("Bir kez izin ver");
    expect(cekirdek.cevaplar).toMatchObject([
      { params: { request_id: "k", fingerprint: "iz", decision: "allow_once" } },
    ]);
  });

  it("are started with one task for each line", async () => {
    const cekirdek = new TarifCekirdegi();
    cekirdek.liste = {
      ...ORNEK_TARIFLER,
      recipes: [
        ...ORNEK_TARIFLER.recipes,
        { ...TUR_IPUCU, name: "onaysiz", approved: false },
        { ...TUR_IPUCU, name: "bozuk", problem: { kind: "loops" } },
      ],
    };
    await ac("Yığınlar", cekirdek);
    await bas("Yeni yığın");
    await userEvent.type(screen.getByRole("textbox", { name: "Ad" }), "İpuçları");
    await bas("Tarif: surum-notu");
    // One that is not approved, cannot run or has no parameter is not offered.
    expect(screen.getAllByRole("option").map((oge) => oge.textContent)).toEqual([
      "surum-notu",
      "tur-ipucu",
    ]);
    await userEvent.click(screen.getByRole("option", { name: "tur-ipucu" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Değerler" }), "a.py{Enter}b.py");
    await bas("Reddedilir");
    await bas("Yığını başlat");
    expect(cekirdek.istekler).toEqual([
      {
        kind: "start_batch",
        draft: {
          name: "İpuçları",
          project: PROJE,
          recipe: "tur-ipucu",
          parameter: "dosya",
          values: ["a.py", "b.py"],
          rules: [],
          refuses_unnamed: true,
          spending_limit_micro_usd: 5_000_000,
        },
      },
    ]);
    expect(await screen.findByRole("region", { name: "Tür ipuçları ekle" })).toBeTruthy();
  });

  it("keep what was written when they are refused", async () => {
    const cekirdek = await ac("Yığınlar");
    cekirdek.cevap = ({ kind }) =>
      kind === "start_batch" ? { kind: "refused", refusal: "no_name" } : null;
    await bas("Yeni yığın");
    await userEvent.type(screen.getByRole("textbox", { name: "Değerler" }), "a.py");
    await bas("Yığını başlat");
    expect((await screen.findByRole("alert")).textContent).toBe("Bir ad yaz.");
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Değerler" }).value).toBe(
      "a.py",
    );
  });

  it("are looked at again by themselves", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const cekirdek = await ac("Yığınlar");
    cekirdek.liste = { ...ORNEK_TARIFLER, batches: [{ ...SUREN_YIGIN, state: "stopped" }] };
    await act(() => vi.advanceTimersByTimeAsync(BAKMA_ARASI_MS));
    expect(await screen.findByText("Durduruldu")).toBeTruthy();
  });

  it("cannot be started where the policy file forbids it", async () => {
    const cekirdek = new TarifCekirdegi();
    cekirdek.liste = { ...ORNEK_TARIFLER, allowed: false };
    await ac("Yığınlar", cekirdek);
    const yeni = await screen.findByRole<HTMLButtonElement>("button", { name: "Yeni yığın" });
    expect(yeni.disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("politika dosyası");
  });
});

describe("a scheduled task with a recipe", () => {
  it("is kept with the recipe and only the values that are others than its own", async () => {
    const cekirdek = new TarifCekirdegi();
    render(<Sayfa cekirdek={cekirdek} />);
    await bas("Yeni görev");
    await userEvent.type(screen.getByRole("textbox", { name: "Ad" }), "Sürüm");
    await bas("Tarif");
    expect(screen.queryByRole("textbox", { name: "Görev" })).toBeNull();
    await bas(/^Tarif: /);
    await userEvent.click(screen.getByRole("option", { name: "surum-notu" }));
    const deger = screen.getByRole<HTMLInputElement>("textbox", { name: "surum" });
    expect(deger.placeholder).toBe("2.1.1");
    await userEvent.type(deger, "3.0");
    await bas("Kaydet");
    const eklenen = cekirdek.gorevler.find((istek) => istek.kind === "add");
    expect(eklenen).toMatchObject({
      draft: { task: "", recipe: { name: "surum-notu", values: { surum: "3.0" } } },
    });
  });
});

describe("what a request about recipes may do", () => {
  it("lets no command approve steps or start work nobody watches", () => {
    const sinif = (request: RecipeRequest) =>
      istekSinifi({ method: "recipes", params: { request } });
    expect(sinif({ kind: "preview", text: "" })).toBe("okur");
    expect(sinif({ kind: "approve", name: "a", fingerprint: "b" })).toBe("onay");
    expect(sinif({ kind: "start_batch", draft: SUREN_YIGIN.draft })).toBe("onay");
    expect(sinif({ kind: "go_on_with_batch", id: "a", spending_limit_micro_usd: 1 })).toBe("onay");
  });
});

describe("the design's frames of the recipes", () => {
  it("draw the list, the file being taken in and the batches", () => {
    const { unmount } = render(<TasarimKipi ekran="rutin-tarif-ice-aktar" />);
    expect(screen.getByRole("dialog", { name: "Tarifi içe aktar" })).toBeTruthy();
    expect(screen.getByText("Döngü yok")).toBeTruthy();
    unmount();
    render(<TasarimKipi ekran="rutin-yiginlar" />);
    expect(screen.getByRole("region", { name: "Yığınlar" })).toBeTruthy();
  });
});
