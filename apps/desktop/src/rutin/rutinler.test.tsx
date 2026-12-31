import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DilBaglami } from "../dil/dil";
import { OdemeBaglami } from "../ortak/isSiniri";
import { IstekHatasi } from "../protokol/istemci";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { RoutineListing } from "../protokol/uretilen/RoutineListing";
import type { RoutineReply } from "../protokol/uretilen/RoutineReply";
import type { RoutineRequest } from "../protokol/uretilen/RoutineRequest";
import { ORNEK_BEKLEYEN } from "../sonra/ornekSonra";
import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { CanliRutinler } from "./CanliRutinler";
import { KAPALI_RUTIN, ORNEK_LISTE, ORNEK_TANIMLAR, YAZILAN_RUTIN } from "./ornekRutinler";
import { ACIKKEN_MS, BAKMA_ARASI_MS, useRutinler } from "./useRutinler";

const PROJE = "C:/projeler/odyssey";
const HATA = new IstekHatasi({ code: "internal", message: "refused", agent_state: null });

/** A core that keeps what it was asked and answers from a list. */
class RutinCekirdegi {
  liste: RoutineListing = ORNEK_LISTE;
  readonly istekler: RoutineRequest[] = [];
  readonly cevaplar: Request[] = [];
  /** Answers instead of the list. */
  cevap: ((istek: RoutineRequest) => RoutineReply | null) | null = null;
  okunmaz = false;
  /** An answer to a permission is under way until this is done. */
  yolda: Promise<void> = Promise.resolve();

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method === "routines") {
      const { request } = istek.params;
      if (request.kind !== "look" && request.kind !== "next_times") {
        this.istekler.push(request);
      }
      if (this.okunmaz) {
        throw HATA;
      }
      const reply =
        this.cevap?.(request) ??
        (request.kind === "next_times"
          ? { kind: "times" as const, times: [Date.now()] }
          : { kind: "listing" as const, listing: this.liste });
      return { type: "routines", reply };
    }
    if (istek.method === "answer_permission") {
      this.cevaplar.push(istek);
      await this.yolda;
      return { type: "accepted" };
    }
    if (istek.method === "get_agent_definitions") {
      return { type: "agent_definitions", definitions: ORNEK_TANIMLAR, roles: [], standings: [] };
    }
    return ORNEK_CEKIRDEK.istek(istek);
  };
}

function Sayfa({ cekirdek, ...isler }: { cekirdek: RutinCekirdegi } & Isler) {
  const rutinler = useRutinler(cekirdek);
  return (
    <CanliRutinler
      cekirdek={cekirdek}
      rutinler={rutinler}
      projeler={[PROJE]}
      proje={PROJE}
      onKlasorSec={async () => "C:/kod/baska"}
      onSohbetiAc={isler.onSohbetiAc ?? (() => {})}
      onKapat={() => {}}
    />
  );
}

interface Isler {
  onSohbetiAc?: (oturum: string) => void;
}

function ac(cekirdek = new RutinCekirdegi(), isler: Isler = {}, odemeli = true) {
  render(
    <DilBaglami value="tr">
      <OdemeBaglami value={odemeli}>
        <Sayfa cekirdek={cekirdek} {...isler} />
      </OdemeBaglami>
    </DilBaglami>,
  );
  return cekirdek;
}

const dugme = (ad: string | RegExp) => screen.getByRole("button", { name: ad });
const tikla = (ad: string | RegExp) => userEvent.click(dugme(ad));
const anahtar = (ad: string) => screen.findByRole("switch", { name: `${ad}: açık` });
const pencere = () => within(screen.getByRole("dialog"));

afterEach(() => vi.useRealTimers());

describe("the list of the scheduled tasks", () => {
  it("shows each with its time, its last result and whether it is on", async () => {
    ac();

    const satir = (await screen.findByText("Ders bağlantıları", { selector: "b" })).closest("tr");
    expect(satir?.textContent).toContain("6 saatte bir");
    expect(satir?.textContent).toContain("Çalışıyor");
    expect((await anahtar("Ders bağlantıları")).getAttribute("aria-checked")).toBe("true");
    expect((await anahtar(KAPALI_RUTIN.draft.name)).getAttribute("aria-checked")).toBe("false");
  });

  it("says that nothing is there yet, and that a new one starts switched off", async () => {
    const cekirdek = new RutinCekirdegi();
    cekirdek.liste = { ...ORNEK_LISTE, routines: [], runs: [] };
    ac(cekirdek);

    expect(await screen.findByText("Henüz görev yok")).toBeTruthy();
    expect(screen.getByText("Henüz çalıştırma yok.")).toBeTruthy();
  });

  it("offers to try again when the core does not answer", async () => {
    const cekirdek = new RutinCekirdegi();
    cekirdek.okunmaz = true;
    ac(cekirdek);
    await screen.findByText("Görevler okunamadı.");
    cekirdek.okunmaz = false;
    await tikla("Yeniden dene");

    expect(await screen.findByText("Gece testleri", { selector: "b" })).toBeTruthy();
  });

  it.each([
    ["running", ACIKKEN_MS],
    ["finished", BAKMA_ARASI_MS],
  ] as const)("looks again sooner while a run is at work: %s", async (outcome, sonra) => {
    vi.useFakeTimers();
    const cekirdek = new RutinCekirdegi();
    const runs = ORNEK_LISTE.runs.slice(0, 1).map((it) => ({ ...it, outcome }));
    cekirdek.liste = { ...ORNEK_LISTE, runs };
    ac(cekirdek);
    await act(() => vi.advanceTimersByTimeAsync(1));
    cekirdek.liste = { ...ORNEK_LISTE, runs: [] };
    await act(() => vi.advanceTimersByTimeAsync(sonra - 10));
    expect(screen.queryByText("Henüz çalıştırma yok.")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(screen.getByText("Henüz çalıştırma yok.")).toBeTruthy();
  });

  it("looks again by itself, for a run goes on without the user", async () => {
    vi.useFakeTimers();
    const cekirdek = new RutinCekirdegi();
    render(
      <DilBaglami value="tr">
        <Sayfa cekirdek={cekirdek} />
      </DilBaglami>,
    );
    await act(() => vi.advanceTimersByTimeAsync(1));
    cekirdek.liste = { ...ORNEK_LISTE, runs: [] };
    await act(() => vi.advanceTimersByTimeAsync(BAKMA_ARASI_MS));

    expect(screen.getByText("Henüz çalıştırma yok.")).toBeTruthy();
  });
});

describe("somebody with a membership", () => {
  it("sees no money: not in the history, not in the warning, not in the form", async () => {
    const cekirdek = ac(undefined, undefined, false);
    await screen.findByText("Gece testleri", { selector: "b" });
    expect(screen.queryByRole("columnheader", { name: "Tahmini tutar" })).toBeNull();
    expect(document.body.textContent).not.toContain("$");

    await userEvent.click(await anahtar(KAPALI_RUTIN.draft.name));
    const metin = screen.getByRole("dialog").textContent;
    expect(metin).toContain("Bir çalıştırmanın iş sınırı: Orta.");
    expect(metin).not.toMatch(/\$|harca|tutar/i);
    await userEvent.click(pencere().getByRole("button", { name: "Vazgeç" }));

    await tikla("Yeni görev");
    const sinir = within(screen.getByRole("group", { name: "Bir çalıştırmanın iş sınırı" }));
    expect(sinir.getByRole("button", { name: "Orta" }).getAttribute("aria-pressed")).toBe("true");
    expect(document.body.textContent).not.toMatch(/\$|dolar|harca/i);
    expect(cekirdek.istekler).toEqual([]);
  });
});

describe("somebody who pays by use", () => {
  it("sees what each run came to", async () => {
    ac();
    expect(await screen.findByRole("columnheader", { name: "Tahmini tutar" })).toBeTruthy();
    expect(document.body.textContent).toContain("$");
  });
});

describe("switching a task on", () => {
  it("warns first: nobody watches, nothing is isolated, and how much a run may spend", async () => {
    const cekirdek = ac();
    await userEvent.click(await anahtar(KAPALI_RUTIN.draft.name));

    const metin = screen.getByRole("dialog").textContent;
    expect(metin).toContain("sen başında yokken Belgeci");
    expect(metin).toContain("yalıtımsız çalışır");
    expect(metin).toContain("$1,00");
    expect(cekirdek.istekler).toEqual([]);

    await userEvent.click(pencere().getByRole("button", { name: "Aç" }));
    expect(cekirdek.istekler).toEqual([{ kind: "switch", id: "surum", on: true }]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("does nothing when the user turns away from the warning", async () => {
    const cekirdek = ac();
    await userEvent.click(await anahtar(KAPALI_RUTIN.draft.name));
    await userEvent.click(pencere().getByRole("button", { name: "Vazgeç" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.istekler).toEqual([]);
  });

  it("says that one without an allowing rule stops at its first request", async () => {
    const cekirdek = new RutinCekirdegi();
    const kuralsiz = { ...KAPALI_RUTIN, draft: { ...KAPALI_RUTIN.draft, rules: [] } };
    cekirdek.liste = { ...ORNEK_LISTE, routines: [kuralsiz] };
    ac(cekirdek);
    await userEvent.click(await anahtar(KAPALI_RUTIN.draft.name));

    expect(screen.getByRole("dialog").textContent).toContain("ilk istekte durup seni bekler");
  });

  it("switches off without asking", async () => {
    const cekirdek = ac();
    await userEvent.click(await anahtar("Gece testleri"));

    expect(cekirdek.istekler).toEqual([{ kind: "switch", id: "gece", on: false }]);
  });

  it("is not offered where the policy file forbids it, while switching off still is", async () => {
    const cekirdek = new RutinCekirdegi();
    cekirdek.liste = { ...ORNEK_LISTE, allowed: false };
    ac(cekirdek);

    const kapali = await anahtar(KAPALI_RUTIN.draft.name);
    expect(screen.getByText(/politika dosyası zamanlanmış görevlere izin vermiyor/)).toBeTruthy();
    await userEvent.click(kapali);
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(await anahtar("Gece testleri"));
    expect(cekirdek.istekler).toEqual([{ kind: "switch", id: "gece", on: false }]);
  });

  it("says why the core refused", async () => {
    const cekirdek = new RutinCekirdegi();
    cekirdek.cevap = (istek) =>
      istek.kind === "switch" ? { kind: "refused", refusal: "no_repository" } : null;
    ac(cekirdek);
    await userEvent.click(await anahtar(KAPALI_RUTIN.draft.name));
    await userEvent.click(pencere().getByRole("button", { name: "Aç" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Proje bir git deposunun ana klasörü olmalı.",
    );
  });
});

describe("what waits for the user", () => {
  it("lets a missed run be made up for once or skipped", async () => {
    const cekirdek = ac();
    const kacan = within(await screen.findByRole("region", { name: "Bağımlılık denetimi" }));
    await userEvent.click(kacan.getByRole("button", { name: "Şimdi bir kez çalıştır" }));
    await userEvent.click(kacan.getByRole("button", { name: "Atla" }));

    expect(cekirdek.istekler).toEqual([
      { kind: "answer_missed", id: "denetim", run: true },
      { kind: "answer_missed", id: "denetim", run: false },
    ]);
  });

  it("answers a request outside the rules once, with the print of what is shown", async () => {
    const cekirdek = ac();
    let ulasti = () => {};
    cekirdek.yolda = new Promise((coz) => {
      ulasti = coz;
    });
    expect(await screen.findByText("git push origin rutin/gece-testleri-1217")).toBeTruthy();
    await tikla("Bir kez izin ver");
    // The same request is not answered twice while the first answer is under way.
    await tikla("Reddet");
    expect(cekirdek.cevaplar).toHaveLength(1);
    ulasti();
    await waitFor(() => expect(dugme("Reddet").hasAttribute("disabled")).toBe(false));
    await tikla("Reddet");

    expect(cekirdek.cevaplar.map((istek) => "params" in istek && istek.params)).toEqual([
      { request_id: "i-1", fingerprint: "iz", decision: "allow_once" },
      { request_id: "i-1", fingerprint: "iz", decision: "deny" },
    ]);
  });

  it("leads to the chat of a run", async () => {
    const onSohbetiAc = vi.fn();
    ac(new RutinCekirdegi(), { onSohbetiAc });
    await screen.findByText("Gece testleri", { selector: "b" });
    await tikla("Sohbeti aç");

    expect(onSohbetiAc).toHaveBeenCalledWith("s-3");
  });
});

describe("a run that waits for usage", () => {
  const bekleyen = () => {
    const cekirdek = new RutinCekirdegi();
    cekirdek.liste = { ...ORNEK_LISTE, runs: [ORNEK_BEKLEYEN] };
    return cekirdek;
  };

  it("can be stopped or tried from the history", async () => {
    const cekirdek = ac(bekleyen());
    expect(await screen.findByText("Kota yenilenince kaldığı yerden sürecek")).toBeTruthy();
    await tikla("Görevi durdur");
    await tikla("Şimdi dene");

    expect(cekirdek.istekler).toEqual([
      { kind: "stop_run", run_id: "baglanti-1" },
      { kind: "try_run", run_id: "baglanti-1" },
    ]);
  });

  it("says so when it waits no longer", async () => {
    const cekirdek = bekleyen();
    cekirdek.cevap = (istek) =>
      istek.kind === "try_run" ? { kind: "refused", refusal: "nothing_waits" } : null;
    ac(cekirdek);
    await screen.findByText("Kota yenilenince kaldığı yerden sürecek");
    await tikla("Şimdi dene");

    expect((await screen.findByRole("alert")).textContent).toBe("Bu çalıştırma artık beklemiyor.");
  });
});

describe("the runs that were", () => {
  it("shows the newest five until the user asks for all", async () => {
    ac();
    const gecmis = within(await screen.findByRole("region", { name: "Çalıştırma geçmişi" }));
    expect(gecmis.queryByText("Çalışma saatlerinin dışına düştü")).toBeNull();
    await tikla("Tümünü gör");

    expect(gecmis.getByText("Çalışma saatlerinin dışına düştü")).toBeTruthy();
  });

  it("says that a cost is unknown rather than none", async () => {
    ac();
    const satir = (await screen.findByText("Kullanım bilgisi alınamıyor")).closest("tr");

    expect(satir?.textContent).toContain("bilinmiyor");
  });
});

describe("removing a task", () => {
  it("asks first and says what stays", async () => {
    const cekirdek = ac();
    await screen.findByText("Gece testleri", { selector: "b" });
    await tikla("Gece testleri: seçenekler");
    await userEvent.click(screen.getByRole("menuitem", { name: "Sil" }));
    expect(screen.getByRole("dialog").textContent).toContain("sohbetleri ve dalları kalır");
    expect(cekirdek.istekler).toEqual([]);
    await userEvent.click(pencere().getByRole("button", { name: "Sil" }));

    expect(cekirdek.istekler).toEqual([{ kind: "remove", id: "gece" }]);
  });
});

describe("writing a task", () => {
  const alan = (ad: string) => screen.getByRole<HTMLInputElement>("textbox", { name: ad });
  const yeniyiAc = async (cekirdek = new RutinCekirdegi()) => {
    ac(cekirdek);
    await userEvent.click(await screen.findByRole("button", { name: "Yeni görev" }));
    return cekirdek;
  };
  const eklenen = (cekirdek: RutinCekirdegi) => {
    const [istek] = cekirdek.istekler;
    return istek?.kind === "add" ? istek.draft : null;
  };

  it("begins in the open project, without a rule and with a limit", async () => {
    const cekirdek = await yeniyiAc();
    await userEvent.type(alan("Ad"), "Gece");
    await userEvent.type(alan("Görev"), "Testleri çalıştır");
    await tikla("Kaydet");

    expect(eklenen(cekirdek)).toMatchObject({
      name: "Gece",
      task: "Testleri çalıştır",
      project: PROJE,
      agent: "claude",
      rules: [],
      refuses_unnamed: false,
      beyond_rules: false,
      in_project: false,
      hours: null,
      when_missed: "ask",
      spending_limit_micro_usd: 1_000_000,
    });
    // Back in the list.
    expect(await screen.findByRole("button", { name: "Yeni görev" })).toBeTruthy();
  });

  it("is as strict as it comes until the user loosens it", async () => {
    const cekirdek = await yeniyiAc();
    await userEvent.type(alan("Ad"), "Gece");
    await userEvent.type(alan("Görev"), "Testleri çalıştır");
    const secenek = (name: string) => screen.getByRole("switch", { name });
    for (const ad of ["Sıkı kip", "Ayrı bir çalışma kopyasında çalışır"]) {
      expect(secenek(ad).ariaChecked).toBe("true");
      await userEvent.click(secenek(ad));
      expect(secenek(ad).ariaChecked).toBe("false");
    }
    expect(screen.getAllByText("Gevşetildi")).toHaveLength(2);
    await tikla("Reddedilir");
    await tikla("Kaydet");

    expect(eklenen(cekirdek)).toMatchObject({
      refuses_unnamed: true,
      beyond_rules: true,
      in_project: true,
    });
  });

  it("keeps the day, the hours and the limit as they are written", async () => {
    const cekirdek = await yeniyiAc();
    await tikla("Pzt");
    await tikla("Cum");
    await userEvent.clear(alan("Saat"));
    await userEvent.type(alan("Saat"), "7.30");
    await userEvent.click(screen.getByRole("switch", { name: /Yalnızca belirli saatlerde/ }));
    await userEvent.clear(alan("Bir çalıştırmanın üst sınırı (ABD doları)"));
    await userEvent.type(alan("Bir çalıştırmanın üst sınırı (ABD doları)"), "2,5");
    await tikla("Kaydet");

    expect(eklenen(cekirdek)).toMatchObject({
      schedule: { kind: "weekly", days: ["monday"], at: 450 },
      hours: { from: 540, to: 1140 },
      spending_limit_micro_usd: 2_500_000,
    });
  });

  it("never takes a field it cannot read for something else", async () => {
    const cekirdek = await yeniyiAc();
    await userEvent.clear(alan("Saat"));
    await userEvent.type(alan("Saat"), "akşam");
    await userEvent.clear(alan("Bir çalıştırmanın üst sınırı (ABD doları)"));
    await tikla("Kaydet");

    // The core refuses both: no day has such a minute, and no limit is nothing.
    expect(eklenen(cekirdek)).toMatchObject({
      schedule: { at: 1440 },
      spending_limit_micro_usd: 0,
    });
  });

  it("can do without a limit, and then offers the agents that tell no usage", async () => {
    const cekirdek = await yeniyiAc();
    const ajanAlani = () => screen.getByRole("button", { name: /^Ajan: / });
    const anahtar = screen.getByRole("switch", { name: "Sınır koy" });
    await userEvent.click(ajanAlani());
    expect(screen.queryByRole("option", { name: /Codex/ })).toBeNull();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(anahtar);
    expect(screen.queryByRole("textbox", { name: /üst sınırı/ })).toBeNull();
    expect(screen.getByText(/kullanımın tükenebilir/)).toBeTruthy();
    await userEvent.click(ajanAlani());
    await userEvent.click(screen.getByRole("option", { name: "Codex · rolsüz" }));
    expect(ajanAlani().getAttribute("aria-label")).toContain("Codex");
    // Held to a limit again, it is one that can be.
    await userEvent.click(anahtar);
    expect(ajanAlani().getAttribute("aria-label")).toContain("Claude");
    await userEvent.click(anahtar);
    await tikla("Kaydet");

    expect(eklenen(cekirdek)).toMatchObject({ agent: "claude", spending_limit_micro_usd: null });
  });

  it("lets any command run where the user adds that", async () => {
    const cekirdek = await yeniyiAc();
    await tikla("Kural ekle");
    await userEvent.click(screen.getByRole("button", { name: "Her komut" }));
    await tikla("Ekle");
    expect(screen.getByText(/silen ya da üstüne yazan komutlar yine seni bekler/)).toBeTruthy();
    await tikla("Kaydet");

    expect(eklenen(cekirdek)).toMatchObject({ rules: [{ kind: "any_command" }] });
  });

  it("adds a rule and takes it back", async () => {
    const cekirdek = await yeniyiAc();
    expect(screen.getByText("Kural eklemezsen görev hiçbir araca izin vermez.")).toBeTruthy();
    await tikla("Kural ekle");
    await userEvent.type(alan("Komut kalıbı"), "git log *");
    await tikla("Ekle");
    await tikla("Kural ekle");
    await userEvent.click(screen.getByRole("button", { name: "Web" }));
    await tikla("Ekle");
    await tikla("Kuralı kaldır: Web'de arar ve sayfa açar");
    await tikla("Kaydet");

    expect(eklenen(cekirdek)?.rules).toEqual([
      { kind: "command", pattern: "git log *", decision: "allow" },
    ]);
  });

  it("stays open with the reason when it is refused, and keeps what was written", async () => {
    const cekirdek = new RutinCekirdegi();
    cekirdek.cevap = (istek) =>
      istek.kind === "add" ? { kind: "refused", refusal: "holds_secret" } : null;
    await yeniyiAc(cekirdek);
    await userEvent.type(alan("Ad"), "Gece");
    await tikla("Kaydet");

    expect((await screen.findByRole("alert")).textContent).toContain("şifre ya da anahtara");
    expect(alan("Ad").value).toBe("Gece");
  });

  it("says so when a schedule never comes", async () => {
    const cekirdek = new RutinCekirdegi();
    cekirdek.cevap = (istek) =>
      istek.kind === "next_times" ? { kind: "refused", refusal: "bad_schedule" } : null;
    await yeniyiAc(cekirdek);

    expect(await screen.findByText("Bu zamanlama hiç gelmez ya da okunamıyor.")).toBeTruthy();
  });

  it("changes one that is there, with all it had", async () => {
    const cekirdek = ac();
    await screen.findByText("Bağımlılık denetimi", { selector: "b" });
    await tikla("Bağımlılık denetimi: seçenekler");
    await userEvent.click(screen.getByRole("menuitem", { name: "Düzenle" }));
    await tikla("Kaydet");

    expect(cekirdek.istekler).toEqual([{ kind: "edit", id: "denetim", draft: YAZILAN_RUTIN }]);
  });

  it("offers only agents whose spending is known, and says why", async () => {
    await yeniyiAc();
    expect(screen.getByText(/Codex ve Gemini kullanımını bildirmez/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /^Ajan/ }));

    expect(screen.queryByRole("option", { name: /Codex|Gemini/ })).toBeNull();
    expect(screen.getAllByRole("option", { name: /Claude/ }).length).toBeGreaterThan(1);
  });
});
