import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { PhoneAnswer } from "../protokol/uretilen/PhoneAnswer";
import type { PhoneCall } from "../protokol/uretilen/PhoneCall";
import type { PhoneRights } from "../protokol/uretilen/PhoneRights";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { TurnSpend } from "../protokol/uretilen/TurnSpend";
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
  kullanim: PhoneAnswer = { kind: "statistics", turns: [], decisions: [] };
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

describe("the computer", () => {
  it("is told what the phone is called, so that its user can tell two apart", async () => {
    vi.stubGlobal("PhoenixDevice", { name: () => "Galaxy S24 (SM-S921B)" });
    ac();
    await screen.findByText(m.sohbetYok);
    expect(kabuk.cagrilar).toContainEqual({
      do: "hello",
      version: 1,
      name: "Galaxy S24 (SM-S921B)",
    });
  });
});

describe("the chats", () => {
  it("stand by their project, and what goes on now above them", async () => {
    kabuk.sohbetler = [
      sohbet("calisan", { last_event_at_ms: AN + 9 }),
      sohbet("bekleyen"),
      sohbet("duran", { cwd: "C:/kod/site", running: false }),
    ];
    kabuk.kayitlar = {
      calisan: kayit("calisan", { type: "user_message", text: "Dene" }),
      bekleyen: kayit("bekleyen", { type: "user_message", text: "Dene" }, izin("i-1")),
    };
    ac();
    expect(await screen.findByRole("heading", { name: "site" })).toBeTruthy();
    await screen.findByText(m.onayBekliyor);
    const suren = screen.getByRole("heading", { name: m.suruyor }).closest("section");
    // The one that waits for the user is first, though the other was used later.
    expect(
      within(suren as HTMLElement)
        .getAllByRole("button")
        .map((dugme) => dugme.querySelector("b")?.textContent),
    ).toEqual(["Sohbet bekleyen", "Sohbet calisan"]);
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

describe("a new chat", () => {
  const yeniDugmesi = () => screen.findByRole("button", { name: m.yeniSohbet });

  it("is begun with the agent and in the folder the user picks", async () => {
    kabuk.yetki = HEPSI;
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
    await kullanici.click(screen.getByRole("button", { name: `${m.ajan}: Claude` }));
    await kullanici.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Codex" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await kullanici.type(screen.getByRole("textbox"), "Testleri koş");
    await kullanici.click(screen.getByRole("button", { name: /gönder/i }));
    await waitFor(() =>
      expect(kabuk.isler).toEqual([
        { do: "begin", agent: "codex", text: "Testleri koş", beside: "b" },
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
    await kullanici.click(await screen.findByRole("button", { name: `${m.ajan}: Claude` }));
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
    kabuk.sohbetler = ["a", "b", "c", "d", "e"].map((ad) => sohbet(ad, { running: false }));
    kabuk.sohbetler.push(sohbet("f", { cwd: "C:/kod/site", running: false }));
    const kullanici = ac();
    const kutu = await screen.findByRole("searchbox", { name: m.ara });
    await kullanici.type(kutu, "SITE");
    expect(screen.getByText("Sohbet f")).toBeTruthy();
    expect(screen.queryByText("Sohbet a")).toBeNull();
    await kullanici.type(kutu, "x");
    expect(screen.getByText(m.bulunamadi)).toBeTruthy();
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
});
