import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuncellemeSaglayici } from "../guncelleme/GuncellemeSaglayici";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentQuota } from "../protokol/uretilen/AgentQuota";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { MovePreview } from "../protokol/uretilen/MovePreview";
import type { PhoneAnswer } from "../protokol/uretilen/PhoneAnswer";
import type { PhoneCall } from "../protokol/uretilen/PhoneCall";
import type { PhoneRights } from "../protokol/uretilen/PhoneRights";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { TurnSpend } from "../protokol/uretilen/TurnSpend";
import { ceviriler as uygulamaCevirileri } from "../uygulama/metinler";
import { telefonGuncellemesi } from "./guncelleme";
import type { Haber, Hat, MobilKabuk, Sorun } from "./kabuk";
import { kayitlariBirlestir, projelereAyir, sonSira } from "./kayitlar";
import {
  ajaniBulan,
  gunBasi,
  kullanimOzeti,
  seriler,
  seviyeleyici,
  takvimHaftalari,
} from "./kullanim";
import { MobilUygulama } from "./MobilUygulama";
import { ceviriler } from "./metinler";
import { useKopma } from "./useKopma";
import { useBildirimSozleri } from "./uzakta";

const m = ceviriler.tr;
const { menu: MENU, sohbetMenusu: SECENEKLER } = uygulamaCevirileri.tr;
const AN = new Date(2026, 11, 29, 10, 0).getTime();
const EVET = /Evet, bir kez/;
const HAYIR = /Hayır, /;
const HEPSI: PhoneRights = { writes: true, answers: true, used: true, reads_vault: true };
const HICBIRI: PhoneRights = { writes: false, answers: false, used: false, reads_vault: false };

function sohbet(session_id: string, ek: Partial<SessionSummary> = {}): SessionSummary {
  return {
    session_id,
    title: `Sohbet ${session_id}`,
    cwd: "C:/kod/odyssey",
    agent: "claude",
    started_at_ms: AN,
    last_event_at_ms: AN,
    running: true,
    ...ek,
  };
}

function kayit(session_id: string, ...turler: EventKind[]): Event[] {
  return turler.map((tur, sira) => ({ seq: sira + 1, session_id, at_ms: AN + sira, ...tur }));
}

const izin = (request_id: string, command = "pytest -q"): EventKind => ({
  type: "permission_requested",
  request_id,
  fingerprint: `iz-${request_id}`,
  tool_use_id: null,
  tool: "Bash",
  input: { command },
  risk: "normal",
  session_scope: "pytest",
  project_scope: "pytest",
});

/** The phone's shell with a computer behind it. */
class SahteKabuk implements MobilKabuk {
  hat: Hat = "connected";
  yetki: PhoneRights = HICBIRI;
  sohbetler: SessionSummary[] = [];
  kayitlar: Record<string, Event[]> = {};
  cagrilar: PhoneCall[] = [];
  sahibi = true;
  soruldu = 0;
  uyandirildi = 0;
  eslesme: { kod: string } | Sorun = { kod: "123456" };
  onaylandi = true;
  yazilan: string[] = [];
  kullanim: PhoneAnswer = { kind: "statistics", turns: [], decisions: [] };
  modeller: AgentModel[] = [];
  /** What the CLIs said before, and what they say when they are asked. */
  kotalar: AgentQuota[] = [];
  yeniKotalar: AgentQuota[] = [];
  /** The notes of the vault by their places. */
  notlar: Record<string, string> = {};
  /** `null` while moving chats is not allowed at the computer. */
  onizleme: MovePreview | null = null;
  #haber: ((haber: Haber) => void) | null = null;

  durum = async () => ({
    line: this.hat,
    computer: this.hat === "not_paired" ? null : "Masaüstü",
  });
  eslesmeyeBasla = async (kod: string) => {
    this.yazilan.push(kod);
    if ("kod" in this.eslesme) {
      return this.eslesme.kod;
    }
    throw this.eslesme;
  };
  eslesmeyiBitir = async (ayni: boolean) => {
    const oldu = ayni && this.onaylandi;
    if (oldu) {
      this.hat = "connected";
    }
    return oldu;
  };
  sahibiMi = async () => {
    this.soruldu += 1;
    return this.sahibi;
  };
  uyandir = async () => {
    this.uyandirildi += 1;
  };
  unut = async () => {
    this.hat = "not_paired";
  };
  dinle = async (haber: (haber: Haber) => void) => {
    this.#haber = haber;
    return () => {
      this.#haber = null;
    };
  };
  cagir = async (cagri: PhoneCall): Promise<PhoneAnswer> => {
    this.cagrilar.push(cagri);
    switch (cagri.do) {
      case "hello":
        return { kind: "welcome", computer: "Masaüstü", rights: this.yetki, addresses: [] };
      case "chats":
        return { kind: "chats", sessions: this.sohbetler };
      case "record": {
        const hepsi = this.kayitlar[cagri.session_id] ?? [];
        return { kind: "record", events: hepsi.filter(({ seq }) => seq > cagri.after_seq) };
      }
      case "vault_notes": {
        const notes = Object.keys(this.notlar).map((path) => ({ path, modified_at_ms: AN }));
        return { kind: "vault_notes", notes };
      }
      case "vault_note": {
        const text = this.notlar[cagri.path];
        if (text === undefined) {
          throw { kind: "refused", why: "no_vault" } satisfies Sorun;
        }
        return { kind: "vault_note", text };
      }
      case "begin":
        this.sohbetler = [...this.sohbetler, sohbet("yeni", { title: cagri.text })];
        return { kind: "begun", session_id: "yeni" };
      case "models":
        return { kind: "models", models: this.modeller };
      case "delete":
        this.sohbetler = this.sohbetler.filter((it) => it.session_id !== cagri.session_id);
        return { kind: "done" };
      case "preview_move":
        if (this.onizleme) {
          return { kind: "move_preview", preview: this.onizleme };
        }
        throw { kind: "refused", why: "moving_is_off" } satisfies Sorun;
      case "move":
        this.sohbetler = [...this.sohbetler, sohbet("tasinan", { agent: cagri.agent })];
        return { kind: "begun", session_id: "tasinan" };
      case "mark":
        this.sohbetler = this.sohbetler.map((it) =>
          it.session_id === cagri.session_id
            ? { ...it, title: cagri.title ?? it.title, pinned: cagri.pinned ?? it.pinned ?? false }
            : it,
        );
        return { kind: "done" };
      case "quotas":
        return { kind: "quotas", quotas: this.kotalar };
      case "ask_quotas":
        return { kind: "quotas", quotas: this.yeniKotalar };
      case "statistics":
        return this.kullanim;
      default:
        return { kind: "done" };
    }
  };

  haberVer(haber: Haber) {
    act(() => this.#haber?.(haber));
  }

  /** What the page asked for besides looking. */
  get isler(): PhoneCall[] {
    return this.cagrilar.filter(
      (cagri) =>
        ![
          "hello",
          "chats",
          "record",
          "statistics",
          "models",
          "preview_move",
          "quotas",
          "ask_quotas",
        ].includes(cagri.do),
    );
  }
}

let kabuk: SahteKabuk;

beforeEach(async () => {
  // What the test before left open takes its step back only now; a step forward would cancel it.
  await new Promise((bitti) => setTimeout(bitti));
  kabuk = new SahteKabuk();
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  return () => vi.unstubAllGlobals();
});

function ac() {
  render(<MobilUygulama kabuk={kabuk} />);
  return userEvent.setup();
}

const sekme = (ad: string) =>
  within(screen.getByRole("navigation")).getByRole("button", { name: new RegExp(`^${ad}`) });

describe("pairing on the phone", () => {
  const SAYI = "04829137";

  async function kodYaz() {
    kabuk.hat = "not_paired";
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: m.baglantiKur }));
    await kullanici.click(await screen.findByRole("button", { name: m.elleGir }));
    // Letters do not count, and the last digit is enough.
    await kullanici.type(screen.getByRole("textbox", { name: m.kodYaz }), `a${SAYI}`);
    return kullanici;
  }

  it("connects only after the user has compared the codes", async () => {
    const kullanici = await kodYaz();
    expect(await screen.findByText("123 456")).toBeTruthy();
    expect(kabuk.yazilan).toEqual([SAYI]);
    await kullanici.click(screen.getByRole("button", { name: m.ayni }));
    expect(await screen.findByText(m.simdilikOkuma)).toBeTruthy();
    await kullanici.click(screen.getByRole("button", { name: m.devam }));
    expect(await screen.findByText(m.sohbetYok)).toBeTruthy();
  });

  it("begins again when the codes are not the same", async () => {
    const kullanici = await kodYaz();
    await kullanici.click(await screen.findByRole("button", { name: m.degil }));
    expect(await screen.findByRole("button", { name: m.elleGir })).toBeTruthy();
    expect(kabuk.hat).toBe("not_paired");
  });

  it.each([
    [{ kind: "bad_code" }, m.gecersiz],
    [{ kind: "other_digits" }, m.yanlisSayi],
    [{ kind: "no_answer" }, m.cevapYok],
    [{ kind: "not_kept" }, m.saklanmadi],
  ] as const)("says what went wrong: %o", async (sorun, metin) => {
    kabuk.eslesme = sorun;
    await kodYaz();
    expect((await screen.findByRole("alert")).textContent).toContain(metin);
    // The boxes are empty again, for the next try.
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: m.kodYaz }).value).toBe("");
  });

  it("is asked for again once the computer has sent the phone away", async () => {
    const kullanici = ac();
    await screen.findByText(m.sohbetYok);
    kabuk.haberVer({ kind: "line", state: "sent_away" });
    expect((await screen.findByRole("alert")).textContent).toContain(m.cikarildi);
    await kullanici.click(screen.getByRole("button", { name: m.baglantiKur }));
    expect(await screen.findByRole("heading", { name: m.baglan })).toBeTruthy();
  });

  it("is offered on every page of a phone without a computer, and leads to the settings", async () => {
    kabuk.hat = "not_paired";
    const kullanici = ac();
    expect(await screen.findByText(m.baglantiYok)).toBeTruthy();
    expect(screen.queryByRole("button", { name: m.yeniSohbet })).toBeNull();
    for (const ad of [m.onaylar, m.istatistik]) {
      await kullanici.click(sekme(ad));
      expect(screen.getByRole("button", { name: m.baglantiKur })).toBeTruthy();
    }
    await kullanici.click(screen.getByRole("button", { name: m.baglantiKur }));
    expect(await screen.findByRole("heading", { name: m.baglan })).toBeTruthy();
    await kullanici.click(screen.getByRole("button", { name: m.geri }));
    expect(await screen.findByRole("heading", { name: m.ayarlar })).toBeTruthy();
  });

  it("is taken back when the user goes away while the codes are compared", async () => {
    const bitir = vi.spyOn(kabuk, "eslesmeyiBitir");
    await kodYaz();
    await screen.findByText("123 456");
    act(() => history.back());
    await waitFor(() => expect(bitir).toHaveBeenCalledWith(false));
  });
});

describe("a line that is lost", () => {
  it("is told of when it does not come back at once, and only if it was there", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ hat }: { hat: Hat }) => useKopma(hat), {
      initialProps: { hat: "calling" },
    });
    const gecsin = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
    gecsin(60_000);
    expect(result.current).toBe(false);
    rerender({ hat: "connected" });
    rerender({ hat: "calling" });
    gecsin(1_000);
    expect(result.current).toBe(false);
    gecsin(5_000);
    expect(result.current).toBe(true);
    rerender({ hat: "connected" });
    expect(result.current).toBe(false);
    vi.useRealTimers();
  });
});

describe("the phone's settings", () => {
  it("offer the themes and the languages on a page of Phoenix's own", async () => {
    const kullanici = ac();
    await screen.findByText(m.sohbetYok);
    await kullanici.click(sekme(m.ayarlar));
    expect(screen.queryByRole("combobox")).toBeNull();
    await kullanici.click(screen.getByRole("button", { name: new RegExp(`^${m.tema}`) }));
    const sayfa = within(screen.getByRole("dialog", { name: m.tema }));
    await kullanici.click(sayfa.getByRole("button", { name: m.temalar.acik }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.documentElement.dataset.tema).toBe("acik");
    expect(screen.getByRole("button", { name: new RegExp(m.temalar.acik) })).toBeTruthy();

    await kullanici.click(screen.getByRole("button", { name: new RegExp(`^${m.dil}`) }));
    expect(
      within(screen.getByRole("dialog", { name: m.dil })).getAllByRole("button", {
        name: /Türkçe|English|Deutsch/,
      }),
    ).toHaveLength(3);
  });
});

describe("the help", () => {
  it("answers in place and leads to Phoenix's own pages only", async () => {
    const open = vi.fn();
    window.PhoenixDevice = { name: () => "", open };
    ac();
    await userEvent.click(await screen.findByRole("button", { name: m.ayarlar }));
    await userEvent.click(screen.getByRole("button", { name: m.yardim }));
    const sayfa = within(screen.getByRole("dialog"));
    expect(sayfa.getAllByRole("group")).toHaveLength(m.sorular.length);
    await userEvent.click(sayfa.getByRole("button", { name: m.github }));
    await userEvent.click(sayfa.getByRole("button", { name: m.sorunBildir }));
    expect(open.mock.calls.flat()).toEqual([
      "https://github.com/AlicanKaya192/Phoenix",
      "https://github.com/AlicanKaya192/Phoenix/issues",
    ]);
    delete window.PhoenixDevice;
  });

  it("stands over the bar of the pages, which would hide its end", async () => {
    ac();
    await userEvent.click(await screen.findByRole("button", { name: m.ayarlar }));
    await userEvent.click(screen.getByRole("button", { name: m.yardim }));
    expect(screen.getByRole("dialog").closest("main")).toBeNull();
    expect(screen.getByRole("dialog").closest(".mbl")).toBeTruthy();
  });

  it("answers the same questions in every language", () => {
    for (const metin of Object.values(ceviriler)) {
      expect(metin.sorular).toHaveLength(m.sorular.length);
    }
  });
});

describe("writing by voice", () => {
  const de = (kind: string, text = "") =>
    act(() => {
      window.dispatchEvent(new CustomEvent("phoenix-dictation", { detail: { kind, text } }));
    });
  const kutu = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: m.yaz });
  const sohbette = async () => {
    kabuk.yetki = HEPSI;
    kabuk.sohbetler = [sohbet("a")];
    ac();
    await userEvent.click(await screen.findByRole("button", { name: /^Sohbet a/ }));
  };
  afterEach(() => {
    delete window.PhoenixDictation;
  });

  it("puts what was said behind what is written, and sends nothing by itself", async () => {
    const telefon = { isThere: () => true, start: vi.fn(), stop: vi.fn() };
    window.PhoenixDictation = telefon;
    await sohbette();
    await userEvent.type(kutu(), "Merhaba");
    await userEvent.click(screen.getByRole("button", { name: m.sesle }));
    expect(telefon.start).toHaveBeenCalledExactlyOnceWith("tr");
    de("listening");
    de("part", "testleri");
    expect(screen.getByText("testleri")).toBeTruthy();
    expect(kutu().value).toBe("Merhaba");
    await userEvent.click(screen.getByRole("button", { name: m.dinlemeyiBitir }));
    expect(telefon.stop).toHaveBeenCalledOnce();
    de("text", "testleri çalıştır");
    expect(kutu().value).toBe("Merhaba testleri çalıştır");
    expect(kabuk.cagrilar.some(({ do: ne }) => ne === "write")).toBe(false);
  });

  it("says why it hears nothing", async () => {
    window.PhoenixDictation = { isThere: () => true, start: () => {}, stop: () => {} };
    await sohbette();
    await userEvent.click(screen.getByRole("button", { name: m.sesle }));
    de("trouble", "not_allowed");
    expect(screen.getByText(m.mikrofonKapali)).toBeTruthy();
  });

  it("is not offered where the phone cannot do it", async () => {
    window.PhoenixDictation = { isThere: () => false, start: () => {}, stop: () => {} };
    await sohbette();
    expect(screen.queryByRole("button", { name: m.sesle })).toBeNull();
  });
});

describe("the phone's own updates", () => {
  const haber = (detail: object) =>
    act(async () => {
      window.dispatchEvent(new CustomEvent("phoenix-updates", { detail }));
    });
  const telefon = {
    version: () => "0.1.0",
    look: vi.fn(),
    fetch: vi.fn(),
    stop: vi.fn(),
    install: vi.fn(),
  };
  beforeEach(() => {
    vi.clearAllMocks();
    window.PhoenixUpdates = telefon;
  });
  afterEach(() => {
    delete window.PhoenixUpdates;
  });

  it("find, fetch and hand over what the user asked for", async () => {
    const { kabuk } = telefonGuncellemesi() ?? {};
    const bakis = kabuk?.bak();
    await haber({ kind: "found", version: "0.2.0", notes: "" });
    expect(await bakis).toEqual({ version: "0.2.0", notes: null });

    const gelen = vi.fn();
    const inis = kabuk?.indir(gelen);
    await haber({ kind: "come", bytes: 5, of: 10 });
    await haber({ kind: "fetched" });
    await inis;
    expect(gelen).toHaveBeenCalledExactlyOnceWith({ bytes: 5, of: 10 });

    const kurulum = kabuk?.kur().catch((neden: unknown) => neden);
    window.dispatchEvent(new Event("phoenix-network"));
    // Back in the app: the user has said no to Android.
    expect(await kurulum).toBe("stopped");
  });

  it("tell why not", async () => {
    const { kabuk } = telefonGuncellemesi() ?? {};
    const inis = kabuk?.indir(() => {}).catch((neden: unknown) => neden);
    await haber({ kind: "trouble", why: "not_ours" });
    expect(await inis).toBe("not_ours");
  });

  it("stand in the settings with the version that runs", async () => {
    const g = telefonGuncellemesi();
    if (!g) {
      throw new Error("the phone can be updated");
    }
    render(
      <GuncellemeSaglayici {...g}>
        <MobilUygulama kabuk={new SahteKabuk()} surum={g.surum} />
      </GuncellemeSaglayici>,
    );
    await userEvent.click(await screen.findByRole("button", { name: m.ayarlar }));
    expect(screen.getByText("Sürüm 0.1.0")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Güncellemeleri denetle" }));
    await haber({ kind: "found", version: "0.2.0", notes: "" });
    expect(screen.getByText("Phoenix 0.2.0 hazır")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Güncelle" }));
    expect(telefon.fetch).toHaveBeenCalledOnce();
    expect(telefon.install).not.toHaveBeenCalled();
  });
});

describe("the phone's own network", () => {
  it("is asked for before anything else, and the line is looked for once it is allowed", async () => {
    let izinli = false;
    const ask = vi.fn();
    vi.stubGlobal("PhoenixNetwork", { isAllowed: () => izinli, ask });
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: m.agIzniVer }));
    expect(ask).toHaveBeenCalledOnce();
    expect(kabuk.uyandirildi).toBe(0);

    izinli = true;
    act(() => void window.dispatchEvent(new Event("phoenix-network")));
    expect(await screen.findByText(m.sohbetYok)).toBeTruthy();
    expect(kabuk.uyandirildi).toBe(1);
  });
});

describe("the computer", () => {
  it("is told what the phone is called, so that its user can tell two apart", async () => {
    vi.stubGlobal("PhoenixDevice", { name: () => "Galaxy S24 (SM-S921B)" });
    ac();
    await screen.findByText(m.sohbetYok);
    expect(kabuk.cagrilar).toContainEqual({
      do: "hello",
      version: 3,
      name: "Galaxy S24 (SM-S921B)",
      hands: false,
    });
  });
});

describe("the chats", () => {
  it("stand by when they were used, below what goes on now and what is pinned", async () => {
    kabuk.sohbetler = [
      sohbet("calisan", { last_event_at_ms: AN + 9 }),
      sohbet("bekleyen"),
      sohbet("duran", { running: false }),
      sohbet("yeni", { cwd: "C:/kod/site", running: false, last_event_at_ms: AN + 5 }),
      sohbet("sabit", { running: false, pinned: true, last_event_at_ms: AN - 5 }),
    ];
    kabuk.kayitlar = {
      calisan: kayit("calisan", { type: "user_message", text: "Dene" }),
      bekleyen: kayit("bekleyen", { type: "user_message", text: "Dene" }, izin("i-1")),
    };
    ac();
    await screen.findByText(m.onayBekliyor);
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((baslik) => [
          baslik.textContent,
          ...[...(baslik.closest("section")?.querySelectorAll("b") ?? [])].map(
            (ad) => ad.textContent,
          ),
        ]),
    ).toEqual([
      // The one that waits for the user is first, though the other was used later.
      [m.suruyor, "Sohbet bekleyen", "Sohbet calisan"],
      [uygulamaCevirileri.tr.gruplar.sabit, "Sohbet sabit"],
      [m.sonSohbetler, "Sohbet yeni", "Sohbet duran"],
    ]);
    expect(screen.getByText(/^site · /)).toBeTruthy();
  });

  it("offer no writing to a phone that may only read", async () => {
    kabuk.sohbetler = [sohbet("a")];
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    expect(await screen.findByText(m.yazamaz)).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("send what is written", async () => {
    kabuk.yetki = HEPSI;
    kabuk.sohbetler = [sohbet("a")];
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    await kullanici.type(await screen.findByRole("textbox"), "Devam et");
    await kullanici.click(screen.getByRole("button", { name: /gönder/i }));
    await waitFor(() =>
      expect(kabuk.isler).toEqual([{ do: "write", session_id: "a", text: "Devam et" }]),
    );
  });

  it("read only what was missed when the line comes back", async () => {
    kabuk.sohbetler = [sohbet("a")];
    kabuk.kayitlar = { a: kayit("a", { type: "user_message", text: "Bir" }) };
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    expect(await screen.findByText("Bir")).toBeTruthy();
    kabuk.haberVer({ kind: "line", state: "calling" });
    expect((await screen.findByRole("status")).textContent).toContain(m.araniyor);
    kabuk.kayitlar = {
      a: kayit(
        "a",
        { type: "user_message", text: "Bir" },
        { type: "assistant_text", text: "Arada gelen" },
      ),
    };
    kabuk.cagrilar = [];
    kabuk.haberVer({ kind: "line", state: "connected" });
    expect(await screen.findByText("Arada gelen")).toBeTruthy();
    expect(kabuk.cagrilar).toContainEqual({ do: "record", session_id: "a", after_seq: 1 });
    expect(screen.getAllByText("Bir")).toHaveLength(1);
  });
});

describe("an approval on the phone", () => {
  async function onaylar(yetki: PhoneRights) {
    kabuk.yetki = yetki;
    kabuk.sohbetler = [sohbet("a")];
    kabuk.kayitlar = { a: kayit("a", { type: "user_message", text: "Dene" }, izin("i-1")) };
    const kullanici = ac();
    await waitFor(() => expect(sekme(m.onaylar).textContent).toContain("1"));
    await kullanici.click(sekme(m.onaylar));
    return kullanici;
  }
  const CEVAP = {
    do: "answer_permission",
    session_id: "a",
    request_id: "i-1",
    fingerprint: "iz-i-1",
  };

  it("asks who holds the phone before a yes", async () => {
    const kullanici = await onaylar(HEPSI);
    await kullanici.click(screen.getByRole("button", { name: EVET }));
    await waitFor(() => expect(kabuk.isler).toEqual([{ ...CEVAP, allow: true }]));
    expect(kabuk.soruldu).toBe(1);
  });

  it("is not given when the owner does not confirm", async () => {
    kabuk.sahibi = false;
    const kullanici = await onaylar(HEPSI);
    await kullanici.click(screen.getByRole("button", { name: EVET }));
    await waitFor(() => expect(kabuk.soruldu).toBe(1));
    expect(kabuk.isler).toEqual([]);
  });

  it("is refused at once", async () => {
    const kullanici = await onaylar(HEPSI);
    await kullanici.click(screen.getByRole("button", { name: HAYIR }));
    await waitFor(() => expect(kabuk.isler).toEqual([{ ...CEVAP, allow: false }]));
    expect(kabuk.soruldu).toBe(0);
  });

  it("holds for one call only", async () => {
    await onaylar(HEPSI);
    expect(screen.queryByRole("button", { name: /oturum|24 saat/i })).toBeNull();
  });

  it("cannot be given by a phone that may only read", async () => {
    await onaylar({ ...HICBIRI, writes: true });
    expect(screen.getByText(m.onayVeremez)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: EVET }).disabled).toBe(true);
  });
});

describe("forgetting the computer", () => {
  it("is asked once more, and leads back to the pairing", async () => {
    const kullanici = ac();
    await screen.findByText(m.sohbetYok);
    await kullanici.click(sekme(m.ayarlar));
    await kullanici.click(screen.getByRole("button", { name: m.unut }));
    expect(kabuk.hat).toBe("connected");
    await kullanici.click(screen.getByRole("button", { name: m.unut }));
    expect(await screen.findByText(m.baglantiYok)).toBeTruthy();
  });
});

describe("a record", () => {
  const [bir, iki, uc] = kayit(
    "a",
    { type: "user_message", text: "1" },
    { type: "assistant_text", text: "2" },
    { type: "assistant_text", text: "3" },
  ) as [Event, Event, Event];

  it("holds each event once and in its order", () => {
    expect(kayitlariBirlestir([bir, uc], [iki, uc])).toEqual([bir, iki, uc]);
  });

  it("stays the same one when nothing came", () => {
    const eski = [bir, iki];
    expect(kayitlariBirlestir(eski, [iki])).toBe(eski);
  });

  it("is asked for from its last event on", () => {
    expect(sonSira([bir, uc, iki])).toBe(3);
    expect(sonSira([])).toBe(0);
  });
});

describe("the projects", () => {
  it("leave out what stands in another chat", () => {
    const parca = sohbet("parca", { thread_of: "a" });
    const cevapsiz = sohbet("yan", { beside_session: "a" });
    const acilan = sohbet("yan2", { beside_session: "a", under: "a", last_event_at_ms: AN + 1 });
    const projesiz = sohbet("bos", { scratch: true, last_event_at_ms: AN - 1 });
    const projeler = projelereAyir([sohbet("a"), parca, cevapsiz, acilan, projesiz]);
    expect(
      projeler.map(({ klasor, sohbetler }) => [klasor, sohbetler.map((it) => it.session_id)]),
    ).toEqual([
      ["C:/kod/odyssey", ["yan2", "a"]],
      [null, ["bos"]],
    ]);
  });
});

const YEREL_GUN = (gun: number, saat = 0) => new Date(2026, 11, gun, saat).getTime();

function tur(session_id: string, at_ms: number, input_tokens: number, model = "x"): TurnSpend {
  return {
    session_id,
    at_ms,
    models: [
      {
        model,
        input_tokens,
        cache_read_tokens: 9_999,
        cache_write_tokens: 1,
        output_tokens: 2,
        cost_micro_usd: null,
      },
    ],
    timing: { first_token_ms: null, model_ms: null },
  };
}

const MODELLER: AgentModel[] = [
  { id: "gpt-buyuk", name: "GPT Büyük", description: "En güçlüsü", is_default: true },
  {
    id: "gpt-hizli",
    name: "GPT Hızlı",
    description: "",
    is_default: false,
    efforts: ["low", "high"],
  },
];

describe("the agent of a chat", () => {
  async function sayfayiAc(turler: EventKind[] = []) {
    kabuk.yetki = HEPSI;
    kabuk.modeller = MODELLER;
    kabuk.sohbetler = [sohbet("a", { running: false })];
    kabuk.kayitlar = { a: kayit("a", ...turler, { type: "user_message", text: "Dene" }) };
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    await screen.findByText("Dene");
    await kullanici.click(screen.getByRole("button", { name: new RegExp(`^${m.ajanVeModel}`) }));
    return { kullanici, sayfa: within(screen.getByRole("dialog", { name: m.ajanVeModel })) };
  }

  it("takes another model, and works as hard as before where that one can", async () => {
    const { kullanici, sayfa } = await sayfayiAc([
      { type: "model_changed", model: "gpt-buyuk", effort: "high" },
    ]);
    await kullanici.click(await sayfa.findByRole("button", { name: "GPT Hızlı" }));
    await waitFor(() =>
      expect(kabuk.isler).toEqual([
        { do: "change_model", session_id: "a", model: "gpt-hizli", effort: "high" },
      ]),
    );
  });

  it("changes only after the user has seen what would go to the other company", async () => {
    kabuk.onizleme = {
      text: "Dene",
      fingerprint: "iz",
      opening: [{ from: { kind: "user" }, text: "Dene" }],
      messages: 1,
      approx_tokens: 12,
      masked_lines: 0,
      left_out: 0,
      shortened: 0,
    };
    const { kullanici, sayfa } = await sayfayiAc();
    await kullanici.click(sayfa.getByRole("button", { name: "Codex" }));
    expect(await sayfa.findByText(/başka sağlayıcının servisine/)).toBeTruthy();
    expect(kabuk.isler).toEqual([]);
    await kullanici.click(sayfa.getByRole("button", { name: "Codex ile sürdür" }));
    await waitFor(() =>
      expect(kabuk.isler).toEqual([
        { do: "move", session_id: "a", agent: "codex", fingerprint: "iz" },
      ]),
    );
  });

  it("stays where moving is off, and a new chat in the same folder is offered", async () => {
    const { kullanici, sayfa } = await sayfayiAc();
    await kullanici.click(sayfa.getByRole("button", { name: "Gemini" }));
    expect(await sayfa.findByText(m.tasimaNerede)).toBeTruthy();
    await kullanici.click(sayfa.getByRole("button", { name: "Gemini ile yeni sohbet" }));
    expect(await screen.findByText(m.neYapalim)).toBeTruthy();
    expect(screen.getByRole("button", { name: `${m.ajanVeModel}: Gemini` })).toBeTruthy();
    expect(screen.getByRole("button", { name: `${m.hangiKlasor}: odyssey` })).toBeTruthy();
  });
});

describe("deleting a chat", () => {
  it("is asked once more, and leads back to the list without it", async () => {
    kabuk.yetki = HEPSI;
    kabuk.sohbetler = [sohbet("a"), sohbet("b")];
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    await kullanici.click(await screen.findByRole("button", { name: m.sohbetMenusu }));
    await kullanici.click(screen.getByRole("button", { name: m.sohbetiSil }));
    expect(kabuk.isler).toEqual([]);
    await kullanici.click(screen.getByRole("button", { name: m.sil }));
    await waitFor(() => expect(kabuk.isler).toEqual([{ do: "delete", session_id: "a" }]));
    kabuk.haberVer({ kind: "message", message: { kind: "changed", rights: HEPSI } });
    await waitFor(() => expect(screen.queryByText("Sohbet a")).toBeNull());
    expect(await screen.findByText("Sohbet b")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is reached from the list with a long press, but not by a phone that may only read", async () => {
    kabuk.sohbetler = [sohbet("a")];
    ac();
    fireEvent.contextMenu(await screen.findByRole("button", { name: /Sohbet a/ }));
    const menu = within(await screen.findByRole("dialog", { name: "Sohbet a" }));
    expect(menu.getByText(m.yazamaz)).toBeTruthy();
    expect(menu.queryByRole("button")).toBeNull();
  });
});

describe("the menu of a chat", () => {
  async function menuyuAc() {
    kabuk.yetki = HEPSI;
    kabuk.sohbetler = [sohbet("a", { running: false })];
    const kullanici = ac();
    fireEvent.contextMenu(await screen.findByRole("button", { name: /Sohbet a/ }));
    return kullanici;
  }

  it("pins it, and takes the pin away again", async () => {
    const kullanici = await menuyuAc();
    await kullanici.click(screen.getByRole("button", { name: SECENEKLER.sabitle }));
    await waitFor(() =>
      expect(kabuk.isler).toEqual([{ do: "mark", session_id: "a", pinned: true }]),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The computer tells every phone of it.
    const olay = { seq: 0, session_id: "a", at_ms: AN, type: "session_marked" } as const;
    kabuk.haberVer({ kind: "message", message: { kind: "happened", event: olay } });
    expect(await screen.findByRole("heading", { name: "Sabitlenenler" })).toBeTruthy();
    fireEvent.contextMenu(screen.getByRole("button", { name: /Sohbet a/ }));
    expect(screen.getByRole("button", { name: SECENEKLER.birak })).toBeTruthy();
  });

  it("gives it another name, and none that is empty", async () => {
    const kullanici = await menuyuAc();
    await kullanici.click(screen.getByRole("button", { name: SECENEKLER.adlandir }));
    const kutu = screen.getByRole("textbox", { name: m.sohbetinAdi });
    const kaydet = screen.getByRole<HTMLButtonElement>("button", { name: m.kaydet });
    await kullanici.clear(kutu);
    expect(kaydet.disabled).toBe(true);
    await kullanici.type(kutu, " Ses paketi ");
    await kullanici.click(kaydet);
    await waitFor(() =>
      expect(kabuk.isler).toEqual([{ do: "mark", session_id: "a", title: "Ses paketi" }]),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("the limits of the accounts", () => {
  const kota = (utilization: number): AgentQuota => ({
    agent: "claude",
    at_ms: Date.now(),
    windows: [{ name: "5h", utilization, resets_at_ms: null, duration_mins: 300 }],
  });

  it("stand over a chat, and are asked for again when they are looked at", async () => {
    kabuk.sohbetler = [sohbet("a", { running: false })];
    kabuk.kayitlar = {
      a: kayit("a", {
        type: "turn_finished",
        is_error: false,
        context: { used_tokens: 230_000, window_tokens: 1_000_000 },
      }),
    };
    kabuk.kotalar = [kota(11)];
    kabuk.yeniKotalar = [kota(42)];
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    await kullanici.click(await screen.findByRole("button", { name: "Kullanım: %11" }));
    const sayfa = within(screen.getByRole("dialog", { name: "Kullanım" }));
    expect(await sayfa.findByText("%42")).toBeTruthy();
    expect(sayfa.getByText("230k / 1M")).toBeTruthy();
    expect(kabuk.cagrilar).toContainEqual(expect.objectContaining({ do: "ask_quotas" }));
  });

  it("are not made up where nothing is known", async () => {
    kabuk.sohbetler = [sohbet("a", { running: false })];
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    expect(await screen.findByRole("button", { name: "Kullanım: bilinmiyor" })).toBeTruthy();
  });
});

describe("the side menu", () => {
  it("leads from any page to a chat, and closes on the way back", async () => {
    kabuk.sohbetler = [sohbet("a", { running: false })];
    const kullanici = ac();
    await screen.findByText("Sohbet a");
    await kullanici.click(sekme(m.istatistik));
    await kullanici.click(screen.getByRole("button", { name: MENU }));
    act(() => history.back());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await kullanici.click(screen.getByRole("button", { name: MENU }));
    const yan = within(screen.getByRole("dialog", { name: MENU }));
    await kullanici.click(yan.getByRole("button", { name: /Sohbet a/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sohbet a" })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("the pages of the app", () => {
  it("come back once the keyboard is put away, and not while it opens", async () => {
    kabuk.yetki = HEPSI;
    kabuk.sohbetler = [sohbet("a", { running: false })];
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    const kutu = await screen.findByRole("textbox");
    await kullanici.click(kutu);
    const boy = (yukseklik: number) => {
      vi.stubGlobal("innerHeight", yukseklik);
      act(() => void window.dispatchEvent(new window.Event("resize")));
    };
    boy(400);
    expect(document.activeElement).toBe(kutu);
    boy(800);
    expect(document.activeElement).not.toBe(kutu);
  });

  it("are reached from an open chat too", async () => {
    kabuk.sohbetler = [sohbet("a", { running: false })];
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    await screen.findByRole("heading", { level: 1, name: "Sohbet a" });
    await kullanici.click(sekme(m.ayarlar));
    expect(await screen.findByRole("heading", { level: 1, name: m.ayarlar })).toBeTruthy();
  });
});

describe("a new chat", () => {
  const yeniDugmesi = () => screen.findByRole("button", { name: m.yeniSohbet });

  it("is begun with the agent and in the folder the user picks", async () => {
    kabuk.yetki = HEPSI;
    kabuk.modeller = MODELLER;
    kabuk.sohbetler = [
      sohbet("a", { last_event_at_ms: AN + 1 }),
      sohbet("b", { cwd: "C:/kod/site", running: false }),
    ];
    const kullanici = ac();
    await screen.findByText("Sohbet a");
    await kullanici.click(await yeniDugmesi());
    await kullanici.click(screen.getByRole("button", { name: `${m.hangiKlasor}: odyssey` }));
    await kullanici.click(within(screen.getByRole("dialog")).getByRole("button", { name: "site" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await kullanici.click(screen.getByRole("button", { name: `${m.ajanVeModel}: Claude` }));
    const sayfa = within(screen.getByRole("dialog", { name: m.ajanVeModel }));
    await kullanici.click(sayfa.getByRole("button", { name: "Codex" }));
    await kullanici.click(await sayfa.findByRole("button", { name: /GPT Hızlı/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(kabuk.cagrilar).toContainEqual({ do: "models", agent: "codex" });
    await kullanici.type(screen.getByRole("textbox"), "Testleri koş");
    await kullanici.click(screen.getByRole("button", { name: /gönder/i }));
    await waitFor(() =>
      expect(kabuk.isler).toEqual([
        { do: "begin", agent: "codex", text: "Testleri koş", beside: "b", model: "gpt-hizli" },
      ]),
    );
  });

  it("is offered to a phone that may only read, and says what is missing", async () => {
    const kullanici = ac();
    await kullanici.click(await yeniDugmesi());
    expect(await screen.findByText(m.yazamaz)).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("says that it is on its way, and does not open over what the user went back to", async () => {
    kabuk.yetki = HEPSI;
    const asil = kabuk.cagir;
    let basladi = () => {};
    kabuk.cagir = async (cagri) => {
      if (cagri.do === "begin") {
        await new Promise<void>((coz) => {
          basladi = coz;
        });
      }
      return asil(cagri);
    };
    const kullanici = ac();
    await kullanici.click(await yeniDugmesi());
    await kullanici.type(await screen.findByRole("textbox"), "Testleri koş");
    await kullanici.click(screen.getByRole("button", { name: /gönder/i }));
    expect(screen.getByRole("status").textContent).toBe(m.aciliyor);
    act(() => history.back());
    await yeniDugmesi();
    await act(async () => basladi());
    expect(kabuk.isler).toHaveLength(1);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("closes only its topmost page on the way back", async () => {
    kabuk.yetki = HEPSI;
    const kullanici = ac();
    await kullanici.click(await yeniDugmesi());
    await kullanici.click(await screen.findByRole("button", { name: `${m.ajanVeModel}: Claude` }));
    act(() => history.back());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText(m.neYapalim)).toBeTruthy();
    act(() => history.back());
    expect(await yeniDugmesi()).toBeTruthy();
    expect(screen.queryByText(m.neYapalim)).toBeNull();
  });
});

describe("a chat whose agent works", () => {
  it("is stopped from the empty box, and written to from a full one", async () => {
    kabuk.yetki = HEPSI;
    kabuk.sohbetler = [sohbet("a")];
    kabuk.kayitlar = { a: kayit("a", { type: "user_message", text: "Dene" }) };
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: /Sohbet a/ }));
    await kullanici.click(await screen.findByRole("button", { name: m.durdur }));
    await waitFor(() => expect(kabuk.isler).toEqual([{ do: "stop", session_id: "a" }]));
    await kullanici.type(screen.getByRole("textbox"), "Bir de şu");
    expect(screen.queryByRole("button", { name: m.durdur })).toBeNull();
    expect(screen.getByRole("button", { name: /gönder/i })).toBeTruthy();
  });
});

describe("the search in the chats", () => {
  it("finds by the title and by the project", async () => {
    kabuk.sohbetler = [
      sohbet("a", { running: false }),
      sohbet("f", { cwd: "C:/kod/site", running: false }),
    ];
    const kullanici = ac();
    await screen.findByText("Sohbet a");
    await kullanici.click(screen.getByRole("button", { name: m.ara }));
    const kutu = screen.getByRole("searchbox", { name: m.ara });
    expect(document.activeElement).toBe(kutu);
    await kullanici.type(kutu, "SITE");
    expect(screen.getByText("Sohbet f")).toBeTruthy();
    expect(screen.queryByText("Sohbet a")).toBeNull();
    await kullanici.type(kutu, "x");
    expect(screen.getByText(m.bulunamadi)).toBeTruthy();
    await kullanici.click(screen.getByRole("button", { name: m.kapat }));
    expect(await screen.findByText("Sohbet a")).toBeTruthy();
  });
});

describe("the statistics", () => {
  const bul = (oturum: string) => (oturum === "a" ? "claude" : null);

  it("count what was used, at its hour and by its model", () => {
    const ozet = kullanimOzeti(
      {
        turlar: [
          tur("a", YEREL_GUN(3, 9), 7),
          tur("a", YEREL_GUN(3, 9), 7),
          tur("b", YEREL_GUN(3, 23), 97, "y"),
        ],
        kararlar: [
          { at_ms: 1, allowed: true },
          { at_ms: 2, allowed: false },
          { at_ms: 3, allowed: true },
        ],
      },
      bul,
    );
    expect(ozet).toMatchObject({ token: 120, tur: 3, onay: 2, ret: 1 });
    expect([ozet.saatler[9], ozet.saatler[23], ozet.saatler.length]).toEqual([20, 100, 24]);
    expect(ozet.modeller).toEqual([
      { model: "y", ajan: null, token: 100 },
      { model: "x", ajan: "claude", token: 20 },
    ]);
    expect(ozet.sohbetler).toEqual([
      { kimlik: "b", token: 100 },
      { kimlik: "a", token: 20 },
    ]);
  });

  it("know whose a model is by its name, and else by its chat", () => {
    const ajani = ajaniBulan([sohbet("a", { agent: "codex" })]);
    expect(ajani("a", "claude-opus-5-6")).toBe("claude");
    expect(ajani("a", "llama")).toBe("codex");
    expect(ajani("gizli", "claude-opus-5-6")).toBe("claude");
    expect(ajani("gizli", "gpt-5.6")).toBe("codex");
    expect(ajani("gizli", "llama")).toBeNull();
  });

  it("lay the weeks out from Monday, without the days to come", () => {
    // 29 December 2026 is a Tuesday.
    const haftalar = takvimHaftalari(YEREL_GUN(29), YEREL_GUN(29), 2);
    expect(haftalar).toHaveLength(2);
    expect(haftalar[0]?.[0]).toBe(YEREL_GUN(21));
    expect(haftalar[1]).toEqual([YEREL_GUN(28), YEREL_GUN(29), null, null, null, null, null]);
    expect(takvimHaftalari(YEREL_GUN(1), YEREL_GUN(29), 2)).toHaveLength(5);
  });

  it("shade a day by the others, so that a huge one does not hide them", () => {
    const seviye = seviyeleyici(new Map([10, 20, 30, 1_000_000].map((token, gun) => [gun, token])));
    expect([0, 10, 20, 30, 1_000_000].map(seviye)).toEqual([0, 1, 2, 3, 4]);
  });

  it("count the days in a row, also while today is still empty", () => {
    const gunler = new Map([1, 2, 3, 27, 28].map((gun) => [YEREL_GUN(gun), 5]));
    expect(seriler(gunler, YEREL_GUN(29))).toEqual({ simdiki: 2, enUzun: 3 });
    expect(seriler(gunler, YEREL_GUN(30)).simdiki).toBe(0);
  });

  it("show the day that is touched, and lead to its chats", async () => {
    const bugun = gunBasi(Date.now());
    const dun = gunBasi(bugun, -1);
    kabuk.sohbetler = [sohbet("a", { running: false })];
    kabuk.kullanim = {
      kind: "statistics",
      turns: [tur("a", bugun, 4_997), tur("a", dun, 7_997), tur("gizli", dun, 997)],
      decisions: [],
    };
    const kullanici = ac();
    await screen.findByText("Sohbet a");
    await kullanici.click(sekme(m.istatistik));
    const gun = within(
      (await screen.findByRole("heading", { level: 3 })).closest("section") as HTMLElement,
    );
    expect(gun.getByText("5k", { selector: "b" })).toBeTruthy();
    expect(kabuk.cagrilar).toContainEqual({ do: "statistics", from_ms: 0 });

    await kullanici.click(gun.getByRole("button", { name: /: 9k/ }));
    expect(gun.getByText("9k", { selector: "b" })).toBeTruthy();
    expect(gun.getByText(m.gizliSohbet(1))).toBeTruthy();
    // The first day anything was done on has none before it.
    expect(gun.getByRole<HTMLButtonElement>("button", { name: m.oncekiGun }).disabled).toBe(true);

    await kullanici.click(gun.getByRole("button", { name: /Sohbet a/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Sohbet a" })).toBeTruthy();
  });

  const ILK_KAYIT = /^İlk kayıt/;

  /** Opens the page over one turn on each of the days before today. */
  async function donemler(gunOnce: readonly number[]) {
    const bugun = gunBasi(Date.now());
    kabuk.kullanim = {
      kind: "statistics",
      turns: gunOnce.map((fark) => tur("a", gunBasi(bugun, -fark), 7)),
      decisions: [],
    };
    kabuk.sohbetler = [sohbet("a", { running: false })];
    const kullanici = ac();
    await screen.findByText("Sohbet a");
    await kullanici.click(sekme(m.istatistik));
    await screen.findByText(m.etkinGun);
    const etkinGun = () =>
      screen.getByText(m.etkinGun, { selector: "dt" }).nextSibling?.textContent;
    const secim = screen.queryByRole("group", { name: m.donem });
    return {
      etkinGun,
      sunulan: secim
        ? within(secim)
            .getAllByRole("button")
            .map((biri) => biri.textContent)
        : [],
      sec: async (ad: string) => {
        await kullanici.click(screen.getByRole("button", { name: ad }));
        return etkinGun();
      },
    };
  }

  it("count only what was done in the period that is picked", async () => {
    const { sec } = await donemler([0, 6, 7, 29, 30]);
    expect(await sec(m.donemler.yediGun)).toBe("2");
    expect(await sec(m.donemler.otuzGun)).toBe("4");
    expect(await sec(m.donemler.hepsi)).toBe("5");
    expect(screen.queryByText(ILK_KAYIT)).toBeNull();
  });

  it("offer no period that would count the same as the whole, and say why", async () => {
    const { etkinGun, sunulan } = await donemler([0, 6]);
    expect(etkinGun()).toBe("2");
    expect(sunulan).toEqual([]);
    const gun = new Intl.DateTimeFormat("tr", { dateStyle: "long" }).format(
      gunBasi(Date.now(), -6),
    );
    expect(screen.getByText(ILK_KAYIT).textContent).toContain(gun);
  });

  it("offer the last seven days as soon as there is something before them", async () => {
    const { sec, sunulan } = await donemler([0, 7]);
    expect(sunulan).toEqual([m.donemler.hepsi, m.donemler.yediGun]);
    expect(await sec(m.donemler.yediGun)).toBe("1");
    expect(screen.getByText(ILK_KAYIT)).toBeTruthy();
  });

  it("say nothing of a beginning while there is no record", async () => {
    const { sunulan } = await donemler([]);
    expect(sunulan).toEqual([]);
    expect(screen.queryByText(ILK_KAYIT)).toBeNull();
  });
});

describe("what Phoenix does on the phone itself", () => {
  const { buTelefon: b, vault: v } = m;
  let durum = {
    notices: false,
    mayNotify: true,
    hasHands: true,
    hands: false,
    handsRun: false,
  };
  const telefon = {
    state: () => JSON.stringify(durum),
    setNotices: vi.fn((notices: boolean) => {
      durum = { ...durum, notices };
    }),
    setHands: vi.fn((hands: boolean) => {
      durum = { ...durum, hands };
    }),
    openHandsSettings: vi.fn(),
    takeChat: vi.fn(() => ""),
    words: vi.fn(),
  };

  beforeEach(() => {
    durum = {
      notices: false,
      mayNotify: true,
      hasHands: true,
      hands: false,
      handsRun: false,
    };
    window.PhoenixAway = telefon;
  });
  afterEach(() => {
    delete window.PhoenixAway;
    delete window.PhoenixNotes;
  });

  async function ayarlar() {
    const kullanici = ac();
    await kullanici.click(await screen.findByRole("button", { name: m.ayarlar }));
    await screen.findByRole("heading", { name: b.baslik });
    return kullanici;
  }
  const anahtar = (ad: string) => screen.getByRole("switch", { name: ad });

  it("is off until the user switches it on, each for itself", async () => {
    kabuk.yetki = HEPSI;
    const kullanici = await ayarlar();
    expect(anahtar(b.bildirim).ariaChecked).toBe("false");
    expect(anahtar(b.eller).ariaChecked).toBe("false");

    await kullanici.click(anahtar(b.bildirim));

    expect(anahtar(b.bildirim).ariaChecked).toBe("true");
    expect(anahtar(b.eller).ariaChecked).toBe("false");
    expect(telefon.setNotices).toHaveBeenLastCalledWith(true);
  });

  it("offers no hands where the build has none", async () => {
    durum = { ...durum, hasHands: false };
    await ayarlar();
    expect(anahtar(b.bildirim)).toBeTruthy();
    expect(screen.queryByRole("switch", { name: b.eller })).toBeNull();
  });

  it("says what is still missing before agents can work on the phone", async () => {
    const kullanici = await ayarlar();
    await kullanici.click(anahtar(b.eller));

    expect(screen.getByText(b.ellerYetki)).toBeTruthy();
    await kullanici.click(screen.getByRole("button", { name: b.ayarAc }));
    expect(telefon.openHandsSettings).toHaveBeenCalledOnce();

    durum = { ...durum, handsRun: true };
    act(() => void window.dispatchEvent(new Event("phoenix-network")));
    expect(screen.queryByText(b.ellerAndroid)).toBeNull();
  });

  it("opens the chat whose notice the user came by", async () => {
    kabuk.sohbetler = [sohbet("a")];
    ac();
    await screen.findByText("Sohbet a");
    telefon.takeChat.mockReturnValueOnce("a");

    act(() => void window.dispatchEvent(new Event("phoenix-network")));

    expect(await screen.findByRole("heading", { level: 1, name: "Sohbet a" })).toBeTruthy();
  });

  it("says so when Android shows no notices of the app", async () => {
    durum = { ...durum, notices: true, mayNotify: false };
    await ayarlar();
    expect(screen.getByText(b.bildirimKapali)).toBeTruthy();
  });

  it("reads no note without the right, and says where that is given", async () => {
    const kullanici = await ayarlar();
    await kullanici.click(screen.getByRole("button", { name: v.baslik }));

    expect(screen.getByText(v.yetkiYok)).toBeTruthy();
    expect(kabuk.cagrilar.some((cagri) => cagri.do === "vault_notes")).toBe(false);
  });

  it("finds a note and shows it without its header", async () => {
    kabuk.yetki = HEPSI;
    kabuk.notlar = {
      "Fikirler/ada.md": "---\ndate: 1\n---\nAda **küçük** dursun.",
      "gunluk.md": "x",
    };
    const kullanici = await ayarlar();
    await kullanici.click(screen.getByRole("button", { name: v.baslik }));
    await kullanici.type(await screen.findByRole("searchbox", { name: v.ara }), "ADA");
    expect(screen.queryByRole("button", { name: /gunluk/ })).toBeNull();

    await kullanici.click(screen.getByRole("button", { name: /^ada/ }));

    const not = await screen.findByRole("dialog", { name: "ada" });
    await waitFor(() => expect(not.textContent).toContain("Ada küçük dursun."));
    expect(not.textContent).not.toContain("date:");
  });

  it("copies every note into the folder the user picks and counts what was not written", async () => {
    kabuk.yetki = HEPSI;
    kabuk.notlar = { "a.md": "bir", "b/c.md": "iki" };
    const yazilan: [string, string][] = [];
    window.PhoenixNotes = {
      pick: () =>
        void window.dispatchEvent(new CustomEvent("phoenix-notes", { detail: { picked: true } })),
      write: (yol, metin) => {
        yazilan.push([yol, metin]);
        return yol === "a.md";
      },
    };
    const kullanici = await ayarlar();
    await kullanici.click(screen.getByRole("button", { name: v.baslik }));
    await kullanici.click(await screen.findByRole("button", { name: v.kopyala }));

    expect(await screen.findByText(v.kopyalanamadi(1))).toBeTruthy();
    expect(yazilan).toEqual([
      ["a.md", "bir"],
      ["b/c.md", "iki"],
    ]);
  });

  it("gives the notices their words in the page's language", () => {
    renderHook(() => useBildirimSozleri());
    expect(JSON.parse(telefon.words.mock.lastCall?.[0] ?? "{}")).toEqual(m.bildirimSozleri);
  });
});
