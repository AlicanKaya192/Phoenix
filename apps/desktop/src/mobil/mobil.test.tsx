import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { PhoneAnswer } from "../protokol/uretilen/PhoneAnswer";
import type { PhoneCall } from "../protokol/uretilen/PhoneCall";
import type { PhoneRights } from "../protokol/uretilen/PhoneRights";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { Haber, Hat, MobilKabuk, Sorun } from "./kabuk";
import { kayitlariBirlestir, projelereAyir, sonSira } from "./kayitlar";
import { kullanimOzeti } from "./kullanim";
import { MobilUygulama } from "./MobilUygulama";
import { ceviriler } from "./metinler";

const m = ceviriler.tr;
const AN = new Date(2026, 11, 29, 10, 0).getTime();
const EVET = /Evet, bir kez/;
const HAYIR = /Hayır, /;
const HEPSI: PhoneRights = { writes: true, answers: true };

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
  yetki: PhoneRights = { writes: false, answers: false };
  sohbetler: SessionSummary[] = [];
  kayitlar: Record<string, Event[]> = {};
  cagrilar: PhoneCall[] = [];
  sahibi = true;
  soruldu = 0;
  uyandirildi = 0;
  eslesme: { kod: string } | Sorun = { kod: "123456" };
  onaylandi = true;
  yazilan: string[] = [];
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
      case "begin":
        this.sohbetler = [...this.sohbetler, sohbet("yeni", { title: cagri.text })];
        return { kind: "begun", session_id: "yeni" };
      case "statistics":
        return { kind: "statistics", turns: [], decisions: [] };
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
      (cagri) => !["hello", "chats", "record", "statistics"].includes(cagri.do),
    );
  }
}

let kabuk: SahteKabuk;

beforeEach(() => {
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
    ac();
    await screen.findByText(m.sohbetYok);
    kabuk.haberVer({ kind: "line", state: "sent_away" });
    expect((await screen.findByRole("alert")).textContent).toContain(m.cikarildi);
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

describe("the chats", () => {
  it("stand by their project and say which one waits", async () => {
    kabuk.sohbetler = [sohbet("a"), sohbet("b", { cwd: "C:/kod/site", running: false })];
    kabuk.kayitlar = { a: kayit("a", { type: "user_message", text: "Dene" }, izin("i-1")) };
    ac();
    expect(await screen.findByRole("heading", { name: "odyssey" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "site" })).toBeTruthy();
    expect(await screen.findByText(m.onayBekliyor)).toBeTruthy();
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
    await onaylar({ writes: true, answers: false });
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
    expect(await screen.findByRole("heading", { name: m.baglan })).toBeTruthy();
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

describe("the statistics", () => {
  const tur = (session_id: string, at_ms: number, input_tokens: number) => ({
    session_id,
    at_ms,
    models: [
      {
        model: "x",
        input_tokens,
        cache_read_tokens: 9_999,
        cache_write_tokens: 1,
        output_tokens: 2,
        cost_micro_usd: null,
      },
    ],
    timing: { first_token_ms: null, model_ms: null },
  });

  it("count what was used, by its time and its agent", () => {
    const ozet = kullanimOzeti(
      [tur("a", 0, 7), tur("a", 1_200, 7), tur("b", 600, 17), tur("gizli", 600, 97)],
      [
        { at_ms: 1, allowed: true },
        { at_ms: 2, allowed: false },
        { at_ms: 3, allowed: true },
      ],
      [sohbet("a"), sohbet("b", { agent: "codex" })],
      [0, 1_200],
    );
    expect(ozet).toMatchObject({ token: 140, sohbet: 3, onay: 2, ret: 1 });
    expect(ozet.sutunlar).toEqual([10, 0, 0, 0, 0, 0, 120, 0, 0, 0, 0, 10]);
    expect(ozet.ajanlar).toEqual([
      { ajan: "claude", token: 20 },
      { ajan: "codex", token: 20 },
    ]);
  });
});
