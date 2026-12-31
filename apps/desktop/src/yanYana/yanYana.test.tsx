import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliUygulama, type Cekirdek } from "../uygulama/CanliUygulama";
import type { Kabuk } from "../uygulama/kabuk";

const SIMDI = new Date(2026, 11, 22, 10, 0);
const PROJE = "C:/kod/odyssey";

/** The core with a few sessions; it records every request. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  oturumlar: SessionSummary[] = [];
  kayitlar: Record<string, Event[]> = {};
  gecmis: AgentHistoryEntry[] = [];
  dokumler: Record<string, EventKind[]> = {};
  baslatilamaz = false;
  /** Holds back the answer to `start_session` until it is let go. */
  baslatmaKapisi: Promise<void> = Promise.resolve();
  #dinleyici: ((olay: Event) => void) | null = null;
  readonly #verilenler = new Set<Event>();

  baslat = async () => {};

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "list_sessions":
        return { type: "sessions", sessions: this.oturumlar };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [{ agent: "claude", state: { status: "ready" }, version: null }],
        };
      case "agent_quota":
        return { type: "agent_quota", quotas: [] };
      case "list_agent_history":
        return { type: "agent_history", entries: this.gecmis };
      case "read_agent_history":
        return {
          type: "agent_transcript",
          events: this.dokumler[istek.params.agent_session_id] ?? [],
        };
      case "start_session":
        await this.baslatmaKapisi;
        if (this.baslatilamaz) {
          throw new IstekHatasi({ code: "internal", message: "olmadı", agent_state: null });
        }
        return { type: "session_started", session_id: "s-yeni" };
      default:
        return { type: "accepted" };
    }
  };

  olaylariDinle(dinleyici: (olay: Event) => void): () => void {
    this.#dinleyici = dinleyici;
    return () => {
      this.#dinleyici = null;
    };
  }

  olaylariTamamla = vi.fn(async (oturum: string) => {
    for (const olay of this.kayitlar[oturum] ?? []) {
      if (!this.#verilenler.has(olay)) {
        this.#verilenler.add(olay);
        this.#dinleyici?.(olay);
      }
    }
  });

  yayinla(...olaylar: Event[]): void {
    act(() => {
      for (const olay of olaylar) {
        this.#dinleyici?.(olay);
      }
    });
  }

  gonderilen<Y extends Request["method"]>(yontem: Y): Extract<Request, { method: Y }>[] {
    return this.istekler.filter(
      (istek): istek is Extract<Request, { method: Y }> => istek.method === yontem,
    );
  }
}

function sahteKabuk(): Kabuk {
  return {
    cekirdekBaglantisi: async () => ({ port: 1, token: "t" }),
    klasorSec: vi.fn(async () => PROJE),
    disaridaAc: async () => {},
    acilistaBaslat: async () => false,
    acilistaBaslatAyarla: async () => {},
    girisTerminaliAc: async () => {},
    discordDurumu: async () => {},
    pencereDurumu: async () => ({ kendiCercevesi: true, kaplamis: false }),
    pencereyiKucult: async () => {},
    pencereyiKapla: async () => {},
    pencereyiKapat: vi.fn(async () => {}),
  };
}

let seq = 0;
function olay(oturum: string, govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: oturum, at_ms: SIMDI.getTime(), ...govde } as Event;
}

function oturum(kimlik: string, baslik: string, dakikaOnce: number): SessionSummary {
  const an = SIMDI.getTime() - dakikaOnce * 60_000;
  return {
    session_id: kimlik,
    title: baslik,
    cwd: PROJE,
    agent: "claude",
    started_at_ms: an,
    last_event_at_ms: an,
    running: true,
  };
}

const basladi = (kimlik: string) =>
  olay(kimlik, { type: "session_started", agent: "claude", model: "opus", cwd: PROJE });
const cevap = (kimlik: string, text: string) => olay(kimlik, { type: "assistant_text", text });
const izinIstegi = (kimlik: string, istek: string, komut: string) =>
  olay(kimlik, {
    type: "permission_requested",
    request_id: istek,
    fingerprint: `iz-${istek}`,
    tool_use_id: null,
    tool: "Bash",
    input: { command: komut },
    risk: "normal",
  });
const izinCevabi = (istek: string, karar: string) => ({
  method: "answer_permission",
  params: { request_id: istek, fingerprint: `iz-${istek}`, decision: karar },
});

let cekirdek: SahteCekirdek;
let kabuk: Kabuk;

beforeEach(() => {
  localStorage.clear();
  window.innerWidth = 1440;
  kabuk = sahteKabuk();
  cekirdek = new SahteCekirdek();
  cekirdek.oturumlar = [
    oturum("s-a", "Alfa işi", 1),
    oturum("s-b", "Beta işi", 2),
    oturum("s-c", "Gama işi", 3),
    oturum("s-d", "Delta işi", 4),
  ];
  for (const { session_id } of cekirdek.oturumlar) {
    cekirdek.kayitlar[session_id] = [basladi(session_id), cevap(session_id, `yanıt ${session_id}`)];
  }
});

const kenar = () => within(screen.getByRole("complementary"));
const satir = (ad: string) => kenar().getByRole("button", { name: new RegExp(ad) });
const bolmeOgesi = (no: number) =>
  screen.getByRole("region", { name: new RegExp(`^${no}\\. bölme:`) });
const bolme = (no: number) => within(bolmeOgesi(no));
const bolmeAdlari = () =>
  screen
    .queryAllByRole("region", { name: /^\d\. bölme:/ })
    .map((oge) => oge.getAttribute("aria-label"));
const odaktakiler = () =>
  screen
    .queryAllByRole("region", { name: /^\d\. bölme:/ })
    .filter((oge) => oge.getAttribute("aria-current") === "true")
    .map((oge) => oge.getAttribute("aria-label"));
const yazmaKutusu = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });
const duzenSec = (sayi: number) =>
  userEvent.click(screen.getByRole("button", { name: `${sayi} bölme` }));
const gonder = () => userEvent.keyboard("{Control>}{Enter}{/Control}");
const gonderilenler = () =>
  cekirdek.gonderilen("send_message").map(({ params }) => [params.session_id, params.text]);

async function ac(): Promise<void> {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  await kenar().findByRole("button", { name: /Alfa işi/ });
}

/** The first sessions side by side, the last of them focused. */
async function yanYana(...adlar: string[]): Promise<void> {
  await ac();
  await userEvent.click(satir(adlar[0] ?? ""));
  await duzenSec(adlar.length > 2 ? 4 : 2);
  for (const [sira, ad] of adlar.slice(1).entries()) {
    await userEvent.click(satir(ad));
    if (sira < adlar.length - 2) {
      await userEvent.keyboard(`{Control>}${sira + 3}{/Control}`);
    }
  }
}

describe("side by side: opening panes", () => {
  it("is one pane without numbers until the user asks for more", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));

    expect(bolmeAdlari()).toEqual([]);
    expect(screen.getByRole("region", { name: "Sohbet" })).toBeTruthy();
    expect(kenar().queryByRole("img", { name: "1. bölme" })).toBeNull();
    expect(yazmaKutusu().placeholder).toBe("Phoenix'e yaz");
  });

  it("keeps the open session in the first pane and goes on in the empty second one", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);

    expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: boş"]);
    expect(bolme(1).getByText("yanıt s-a")).toBeTruthy();
    expect(odaktakiler()).toEqual(["2. bölme: boş"]);
    expect(document.activeElement).toBe(bolme(2).getByRole("textbox", { name: "Oturum ara" }));
    expect(screen.getByText("yazarsan yeni oturum başlar")).toBeTruthy();
  });

  it("opens a session from the sidebar in the focused pane and numbers it there", async () => {
    await yanYana("Alfa işi", "Beta işi");

    expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: Beta işi"]);
    expect(bolme(2).getByText("yanıt s-b")).toBeTruthy();
    expect(within(satir("Alfa işi")).getByRole("img", { name: "1. bölme" })).toBeTruthy();
    expect(within(satir("Beta işi")).getByRole("img", { name: "2. bölme" })).toBeTruthy();
    expect(within(satir("Gama işi")).queryByRole("img")).toBeNull();
    expect(satir("Beta işi").getAttribute("aria-current")).toBe("true");
  });

  it("does not open a session twice; its pane gets the focus", async () => {
    await yanYana("Alfa işi", "Beta işi");
    await userEvent.click(satir("Alfa işi"));

    expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: Beta işi"]);
    expect(odaktakiler()).toEqual(["1. bölme: Alfa işi"]);
  });

  it("finds a session in the empty pane and opens it with Enter", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);
    const liste = () =>
      bolme(2)
        .getAllByRole("listitem")
        .map((oge) => oge.textContent);
    expect(liste()).toHaveLength(3);

    await userEvent.keyboard("gama");
    expect(liste()).toHaveLength(1);
    await userEvent.keyboard("{Enter}");

    expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: Gama işi"]);
    expect(document.activeElement).toBe(yazmaKutusu());
  });

  it("walks the empty pane's list with the arrow keys", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(bolmeAdlari()[1]).toBe("2. bölme: Gama işi");
  });

  it("says when no session matches, or none is left", async () => {
    await ac();
    await duzenSec(2);
    await userEvent.type(bolme(1).getByRole("textbox"), "yok böyle bir şey");
    expect(bolme(1).getByText("Eşleşen oturum yok")).toBeTruthy();
  });

  it("goes back to the session when the empty pane is given up", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);
    await duzenSec(1);

    expect(bolmeAdlari()).toEqual([]);
    expect(screen.getByText("yanıt s-a")).toBeTruthy();
  });

  it("opens a pane on its own, or gives it to another session, from its menu", async () => {
    await yanYana("Alfa işi", "Beta işi");
    await userEvent.click(bolme(1).getByRole("button", { name: "Bölme menüsü" }));
    // The menu of a pane beside the one written in leaves the writing where it is.
    expect(odaktakiler()).toEqual(["2. bölme: Beta işi"]);
    await userEvent.click(screen.getByRole("menuitem", { name: "Başka oturumla değiştir" }));
    expect(bolmeAdlari()).toEqual(["1. bölme: boş", "2. bölme: Beta işi"]);
    expect(odaktakiler()).toEqual(["1. bölme: boş"]);

    await userEvent.click(bolme(2).getByRole("button", { name: "Bölme menüsü" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Tek başına aç" }));
    expect(bolmeAdlari()).toEqual([]);
    expect(screen.getByText("yanıt s-b")).toBeTruthy();
  });

  it("shows what each session does", async () => {
    await yanYana("Alfa işi", "Beta işi");
    expect(bolme(1).getByText("Boşta")).toBeTruthy();

    cekirdek.yayinla(olay("s-a", { type: "user_message", text: "başla" }));
    expect(bolme(1).getByText("Çalışıyor")).toBeTruthy();
    expect(bolme(2).getByText("Boşta")).toBeTruthy();

    cekirdek.yayinla(izinIstegi("s-a", "p", "ls"));
    expect(bolme(1).getByText("Onay bekliyor")).toBeTruthy();
  });
});

describe("side by side: dragging a session", () => {
  function surukle(ad: string): void {
    const baslangic = satir(ad);
    fireEvent.pointerDown(baslangic, { button: 0, clientX: 100, clientY: 300 });
    fireEvent.pointerMove(baslangic, { clientX: 140, clientY: 300 });
  }
  function birak(hedef: Element): void {
    fireEvent.pointerMove(hedef, { clientX: 900, clientY: 300 });
    fireEvent.pointerUp(hedef, { clientX: 900, clientY: 300 });
  }

  it("opens it side by side when dropped on the right", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    surukle("Beta işi");
    expect(screen.getByText("Açık oturum burada kalır")).toBeTruthy();
    birak(screen.getByText("Buraya bırak: yan yana aç"));

    expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: Beta işi"]);
    expect(odaktakiler()).toEqual(["2. bölme: Beta işi"]);
    expect(await bolme(2).findByText("yanıt s-b")).toBeTruthy();
    expect(screen.queryByText("Buraya bırak: yan yana aç")).toBeNull();
  });

  it("changes nothing when dropped on the left, or given up with Escape", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    surukle("Beta işi");
    birak(screen.getByText("Açık oturum burada kalır"));
    expect(bolmeAdlari()).toEqual([]);

    surukle("Beta işi");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Buraya bırak: yan yana aç")).toBeNull();
    expect(bolmeAdlari()).toEqual([]);
    expect(screen.getByText("yanıt s-a")).toBeTruthy();
  });

  it("gives a pane the session dropped on it", async () => {
    await yanYana("Alfa işi", "Beta işi");
    surukle("Gama işi");
    birak(bolme(1).getByText("yanıt s-a"));

    expect(bolmeAdlari()).toEqual(["1. bölme: Gama işi", "2. bölme: Beta işi"]);
    expect(odaktakiler()).toEqual(["1. bölme: Gama işi"]);
  });

  it("stays a click while the pointer hardly moves", async () => {
    await ac();
    const hedef = satir("Alfa işi");
    fireEvent.pointerDown(hedef, { button: 0, clientX: 100, clientY: 300 });
    fireEvent.pointerMove(hedef, { clientX: 103, clientY: 301 });
    fireEvent.pointerUp(hedef, { clientX: 103, clientY: 301 });
    fireEvent.click(hedef);

    expect(await screen.findByText("yanıt s-a")).toBeTruthy();
  });

  it("does not open what a drag happens to end on", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    surukle("Beta işi");
    const hedef = satir("Beta işi");
    fireEvent.pointerUp(hedef);
    fireEvent.click(hedef);

    expect(screen.getByText("yanıt s-a")).toBeTruthy();
  });
});

describe("side by side: writing", () => {
  it("sends to the focused pane's session and to no other", async () => {
    await yanYana("Alfa işi", "Beta işi");
    expect(screen.getByText("bölmesine yazıyorsun")).toBeTruthy();
    await userEvent.type(yazmaKutusu(), "beta için");
    await gonder();

    await userEvent.click(bolme(1).getByText("yanıt s-a"));
    await userEvent.type(yazmaKutusu(), "alfa için");
    await gonder();

    expect(gonderilenler()).toEqual([
      ["s-b", "beta için"],
      ["s-a", "alfa için"],
    ]);
  });

  it("keeps each pane's unfinished text, also while another one sends", async () => {
    await yanYana("Alfa işi", "Beta işi");
    await userEvent.type(yazmaKutusu(), "beta yarım");
    await userEvent.keyboard("{Control>}1{/Control}");
    expect(yazmaKutusu().value).toBe("");
    await userEvent.type(yazmaKutusu(), "alfa tamam");
    await gonder();
    expect(yazmaKutusu().value).toBe("");

    await userEvent.keyboard("{Control>}2{/Control}");
    expect(yazmaKutusu().value).toBe("beta yarım");
    expect(gonderilenler()).toEqual([["s-a", "alfa tamam"]]);
  });

  it("does not take a text along when its pane shows another session", async () => {
    await yanYana("Alfa işi", "Beta işi");
    await userEvent.type(yazmaKutusu(), "beta yarım");
    await userEvent.click(satir("Gama işi"));

    expect(yazmaKutusu().value).toBe("");
    await userEvent.click(satir("Beta işi"));
    expect(yazmaKutusu().value).toBe("beta yarım");
  });

  it("keeps the text in the composer while there is one pane, as before", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await userEvent.type(yazmaKutusu(), "yarım");
    await userEvent.click(satir("Beta işi"));

    expect(yazmaKutusu().value).toBe("yarım");
  });

  it("interrupts only the session it was chosen for", async () => {
    await yanYana("Alfa işi", "Beta işi");
    cekirdek.yayinla(
      olay("s-a", { type: "user_message", text: "çalış" }),
      olay("s-b", { type: "user_message", text: "çalış" }),
    );
    await userEvent.click(screen.getByRole("button", { name: /^Gönderim biçimi/ }));
    await userEvent.click(screen.getByRole("option", { name: "Kes ve yeniden başlat" }));
    await userEvent.click(bolme(1).getByText("yanıt s-a"));
    await userEvent.type(yazmaKutusu(), "devam");
    await gonder();

    expect(cekirdek.gonderilen("send_message").map(({ params }) => params)).toEqual([
      { session_id: "s-a", text: "devam", delivery: "queue" },
    ]);
  });

  it("starts a new session in the empty pane, even if the user has moved on", async () => {
    let birak = () => {};
    cekirdek.baslatmaKapisi = new Promise((coz) => {
      birak = coz;
    });
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);
    await userEvent.click(bolme(2).getByRole("button", { name: "Yeni oturum" }));
    expect(kabuk.klasorSec).toHaveBeenCalledOnce();
    await waitFor(() => expect(document.activeElement).toBe(yazmaKutusu()));
    await waitFor(() => expect(yazmaKutusu().disabled).toBe(false));
    await userEvent.type(yazmaKutusu(), "yeni iş");
    await gonder();
    await userEvent.click(bolme(1).getByText("yanıt s-a"));
    await act(async () => birak());

    await waitFor(() => expect(bolmeAdlari()[1]).toBe("2. bölme: Yeni oturum"));
    expect(odaktakiler()).toEqual(["1. bölme: Alfa işi"]);
    expect(cekirdek.gonderilen("start_session")).toHaveLength(1);
    expect(gonderilenler()).toEqual([]);
  });

  it("turns the pane from the list to the new session, and back", async () => {
    await ac();
    await userEvent.click(kenar().getByRole("button", { name: /Klasör seç/ }));
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);
    await userEvent.click(bolme(2).getByRole("button", { name: "Yeni oturum" }));

    expect(bolmeAdlari()[1]).toBe("2. bölme: Yeni oturum");
    expect(bolme(2).getByText(/^İlk mesajını aşağıya yaz/)).toBeTruthy();
    expect(bolme(2).queryByRole("textbox", { name: "Oturum ara" })).toBeNull();
    expect(document.activeElement).toBe(yazmaKutusu());

    await userEvent.click(bolme(2).getByRole("button", { name: "Başka oturum aç" }));
    expect(bolmeAdlari()[1]).toBe("2. bölme: boş");
    expect(bolme(2).getByRole("button", { name: /Beta işi/ })).toBeTruthy();
  });

  it("offers the sessions again once the one started there is taken out", async () => {
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);
    await userEvent.click(bolme(2).getByRole("button", { name: "Yeni oturum" }));
    await userEvent.click(satir("Beta işi"));
    await userEvent.click(bolme(2).getByRole("button", { name: "Bölme menüsü" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Başka oturumla değiştir" }));

    expect(bolme(2).getByRole("textbox", { name: "Oturum ara" })).toBeTruthy();
  });

  it("says in the pane that its session could not start, and keeps the text", async () => {
    cekirdek.baslatilamaz = true;
    await ac();
    await userEvent.click(kenar().getByRole("button", { name: /Klasör seç/ }));
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);
    await userEvent.type(yazmaKutusu(), "yeni iş");
    await gonder();

    expect(await bolme(2).findByRole("alert")).toBeTruthy();
    expect(bolme(1).queryByRole("alert")).toBeNull();
    expect(yazmaKutusu().value).toBe("yeni iş");
  });
});

describe("side by side: approvals", () => {
  async function ikiKart(): Promise<void> {
    await yanYana("Alfa işi", "Beta işi");
    cekirdek.yayinla(
      izinIstegi("s-a", "p-a", "rm alfa.txt"),
      izinIstegi("s-b", "p-b", "echo beta"),
    );
  }

  it("answers with a number key only in the focused pane", async () => {
    await ikiKart();
    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard("1");
    expect(cekirdek.gonderilen("answer_permission")).toEqual([izinCevabi("p-b", "allow_once")]);

    await userEvent.click(bolme(1).getByText("yanıt s-a"));
    await userEvent.keyboard("2");
    expect(cekirdek.gonderilen("answer_permission")).toEqual([
      izinCevabi("p-b", "allow_once"),
      izinCevabi("p-a", "deny"),
    ]);
  });

  it("answers the first pane while a newer request waits in the second", async () => {
    await ikiKart();
    await userEvent.click(bolme(1).getByText("yanıt s-a"));
    await userEvent.keyboard("1");

    expect(cekirdek.gonderilen("answer_permission")).toEqual([izinCevabi("p-a", "allow_once")]);
  });

  it("leaves the other pane's request alone when the focused one asks nothing", async () => {
    await yanYana("Alfa işi", "Beta işi");
    cekirdek.yayinla(izinIstegi("s-a", "p-a", "rm alfa.txt"));
    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard("1");
    await userEvent.keyboard("2");

    expect(cekirdek.gonderilen("answer_permission")).toEqual([]);
    expect(bolme(1).getByText(/rakam tuşları yalnızca yazdığın bölmede çalışır/)).toBeTruthy();
    expect(bolme(2).queryByText(/rakam tuşları/)).toBeNull();
  });

  it("answers nothing while a message is written or a dialog is open", async () => {
    await ikiKart();
    await userEvent.type(yazmaKutusu(), "12");
    expect(yazmaKutusu().value).toBe("12");

    await userEvent.click(screen.getByRole("button", { name: "Menü" }));
    await userEvent.click(
      screen.getByRole("menuitem", { name: /Başka uygulamalardan sohbet aktar/ }),
    );
    const pencere = screen.getByRole("dialog");
    within(pencere).getByRole("button", { name: "İptal" }).focus();
    await userEvent.keyboard("1");
    fireEvent.keyDown(document.body, { key: "1" });

    expect(cekirdek.gonderilen("answer_permission")).toEqual([]);
  });

  it("does not let a held key run on into the next request", async () => {
    await yanYana("Alfa işi", "Beta işi");
    cekirdek.yayinla(izinIstegi("s-b", "p-1", "echo bir"), izinIstegi("s-b", "p-2", "echo iki"));
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: "1" });
    await act(async () => {});
    fireEvent.keyDown(document.body, { key: "1", repeat: true });
    await act(async () => {});

    expect(cekirdek.gonderilen("answer_permission")).toEqual([izinCevabi("p-2", "allow_once")]);
  });

  it("answers the request that is clicked, by its own id, from any pane", async () => {
    await ikiKart();
    await userEvent.click(bolme(1).getByRole("button", { name: /Evet, bir kez/ }));

    expect(cekirdek.gonderilen("answer_permission")).toEqual([izinCevabi("p-a", "allow_once")]);
  });

  it("gives a value to the session that asked for it", async () => {
    await yanYana("Alfa işi", "Beta işi");
    const sirIstegi = (kimlik: string, istek: string) =>
      olay(kimlik, {
        type: "secret_requested",
        request_id: istek,
        fingerprint: `iz-${istek}`,
        command: "npm publish",
        names: ["ANAHTAR"],
      });
    cekirdek.yayinla(sirIstegi("s-a", "g-a"), sirIstegi("s-b", "g-b"));
    await userEvent.type(bolme(1).getByLabelText("ANAHTAR"), "deneme-1");
    await userEvent.click(bolme(1).getByRole("button", { name: "Değeri ver" }));

    expect(cekirdek.gonderilen("answer_secret").map(({ params }) => params)).toEqual([
      { request_id: "g-a", fingerprint: "iz-g-a", values: { ANAHTAR: "deneme-1" } },
    ]);
  });

  it.each([
    ["side by side", 2],
    ["with one pane", 1],
  ])("never carries a typed value over to another session's card, %s", async (_yer, sayi) => {
    // Both records number their events alike, as every session's does.
    for (const kimlik of ["s-a", "s-b"]) {
      cekirdek.kayitlar[kimlik] = [
        { ...basladi(kimlik), seq: 1 },
        {
          ...olay(kimlik, {
            type: "secret_requested",
            request_id: `g-${kimlik}`,
            fingerprint: "f",
            command: "npm publish",
            names: ["ANAHTAR"],
          }),
          seq: 2,
        },
      ];
    }
    await ac();
    await userEvent.click(satir("Alfa işi"));
    if (sayi === 2) {
      await duzenSec(2);
      await userEvent.click(bolme(1).getByText("Alfa işi"));
    }
    await userEvent.type(await screen.findByLabelText("ANAHTAR"), "alfa-degeri");
    await userEvent.click(satir("Beta işi"));

    await screen.findByLabelText("ANAHTAR");
    expect(screen.getByLabelText<HTMLInputElement>("ANAHTAR").value).toBe("");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Değeri ver" }).disabled).toBe(
      true,
    );
  });

  it("stops and hands over the session of the pane it was asked in", async () => {
    await yanYana("Alfa işi", "Beta işi");
    cekirdek.yayinla(
      olay("s-a", { type: "turn_finished", is_error: false, context: null }),
      olay("s-b", { type: "repeated_tool_call", tool: "Bash", count: 5, stop_suggested: true }),
    );
    await userEvent.click(bolme(2).getByRole("button", { name: "Durdur" }));
    expect(cekirdek.gonderilen("stop_session").map(({ params }) => params.session_id)).toEqual([
      "s-b",
    ]);

    await userEvent.click(bolme(1).getByRole("button", { name: "Devret" }));
    const pencere = within(screen.getByRole("dialog"));
    expect(pencere.queryByText("Alfa işi")).toBeNull();
    expect(pencere.getByText("Beta işi")).toBeTruthy();
  });
});

describe("side by side: shortcuts", () => {
  it("goes to a pane with Ctrl and its number", async () => {
    await yanYana("Alfa işi", "Beta işi");
    await userEvent.keyboard("{Control>}1{/Control}");
    expect(odaktakiler()).toEqual(["1. bölme: Alfa işi"]);
    expect(document.activeElement).toBe(yazmaKutusu());

    await userEvent.keyboard("{Control>}6{/Control}");
    expect(odaktakiler()).toEqual(["1. bölme: Alfa işi"]);
  });

  it("does not take AltGr, which writes characters, for Ctrl", async () => {
    await yanYana("Alfa işi", "Beta işi");
    fireEvent.keyDown(yazmaKutusu(), { key: "1", code: "Digit1", ctrlKey: true, altKey: true });
    expect(odaktakiler()).toEqual(["2. bölme: Beta işi"]);
  });

  it("finds the number on keyboards whose digits need Shift", async () => {
    await yanYana("Alfa işi", "Beta işi");
    fireEvent.keyDown(yazmaKutusu(), { key: "&", code: "Digit1", ctrlKey: true });
    expect(odaktakiler()).toEqual(["1. bölme: Alfa işi"]);
  });

  it("closes the focused pane with Ctrl W, never the session or the window", async () => {
    await yanYana("Alfa işi", "Beta işi");
    await userEvent.keyboard("{Control>}w{/Control}");
    expect(bolmeAdlari()).toEqual([]);
    expect(screen.getByText("yanıt s-a")).toBeTruthy();
    expect(satir("Beta işi")).toBeTruthy();

    const tekBolmede = fireEvent.keyDown(yazmaKutusu(), { key: "w", ctrlKey: true });
    expect(tekBolmede).toBe(false);
    expect(screen.getByText("yanıt s-a")).toBeTruthy();
    expect(kabuk.pencereyiKapat).not.toHaveBeenCalled();
    expect(cekirdek.gonderilen("stop_session")).toEqual([]);
  });

  it("closes the pane whose open menu shows the shortcut", async () => {
    await yanYana("Alfa işi", "Beta işi", "Gama işi");
    expect(odaktakiler()).toEqual(["3. bölme: Gama işi"]);
    await userEvent.click(bolme(1).getByRole("button", { name: "Bölme menüsü" }));
    await userEvent.keyboard("{Control>}w{/Control}");

    expect(bolmeAdlari()).toEqual(["1. bölme: Beta işi", "2. bölme: Gama işi", "3. bölme: boş"]);
    expect(odaktakiler()).toEqual(["2. bölme: Gama işi"]);
  });

  it("closes another pane from its button and keeps the writing where it is", async () => {
    await yanYana("Alfa işi", "Beta işi", "Gama işi");
    await userEvent.type(yazmaKutusu(), "yarım");
    await userEvent.click(bolme(1).getByRole("button", { name: "Bölmeyi kapat" }));

    expect(odaktakiler()).toEqual(["2. bölme: Gama işi"]);
    expect(yazmaKutusu().value).toBe("yarım");
  });

  it("leaves the panes alone behind a dialog and in the settings", async () => {
    await yanYana("Alfa işi", "Beta işi");
    await userEvent.keyboard("{Control>},{/Control}");
    await userEvent.keyboard("{Control>}w{/Control}{Control>}1{/Control}");
    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));

    expect(odaktakiler()).toEqual(["2. bölme: Beta işi"]);
  });
});

describe("side by side: a narrow window", () => {
  it("draws the panes that fit and keeps the others as tabs", async () => {
    window.innerWidth = 1000;
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(4);
    await userEvent.click(bolme(2).getByRole("button", { name: /Beta işi/ }));

    expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: Beta işi"]);
    const sekmeler = () =>
      within(screen.getByRole("navigation", { name: "Sekmedeki bölmeler" }))
        .getAllByRole("button")
        .map((oge) => oge.getAttribute("aria-label"));
    expect(sekmeler()).toEqual(["3. bölme: Boş bölme", "4. bölme: Boş bölme"]);

    await userEvent.click(screen.getByRole("button", { name: "4. bölme: Boş bölme" }));
    expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "4. bölme: boş"]);
    expect(odaktakiler()).toEqual(["4. bölme: boş"]);
    cekirdek.yayinla(izinIstegi("s-b", "p-b", "ls"));
    expect(sekmeler()).toEqual(["2. bölme: Beta işi · Onay bekliyor", "3. bölme: Boş bölme"]);
    expect(screen.getByRole("button", { name: /^2\. bölme/ }).textContent).toContain("onay");
  });

  it("keeps what is typed into a card while its pane is a tab", async () => {
    window.innerWidth = 1000;
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(4);
    await userEvent.click(bolme(2).getByRole("button", { name: /Beta işi/ }));
    cekirdek.yayinla(
      olay("s-b", {
        type: "secret_requested",
        request_id: "g",
        fingerprint: "f",
        command: "npm publish",
        names: ["ANAHTAR"],
      }),
    );
    await userEvent.type(bolme(2).getByLabelText("ANAHTAR"), "deneme");
    await userEvent.keyboard("{Control>}4{/Control}");
    expect(bolmeAdlari()).not.toContain("2. bölme: Beta işi");
    await userEvent.keyboard("{Control>}2{/Control}");

    expect(bolme(2).getByLabelText<HTMLInputElement>("ANAHTAR").value).toBe("deneme");
  });

  it("opens the hidden sidebar over the panes and closes it after a choice", async () => {
    window.innerWidth = 1000;
    await ac();
    await userEvent.click(satir("Alfa işi"));
    await duzenSec(2);
    expect(screen.queryByRole("complementary")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Kenar çubuğunu aç" }));
    await userEvent.click(satir("Beta işi"));
    expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: Beta işi"]);
    expect(screen.queryByRole("complementary")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Kenar çubuğunu aç" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("keeps the sidebar beside a single pane", async () => {
    window.innerWidth = 960;
    await ac();
    await userEvent.click(satir("Alfa işi"));

    expect(screen.getByRole("complementary")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kenar çubuğunu aç" })).toBeNull();
  });

  it("follows the window as its size changes", async () => {
    await yanYana("Alfa işi", "Beta işi");
    act(() => {
      window.innerWidth = 1050;
      window.dispatchEvent(new window.Event("resize"));
    });
    expect(screen.queryByRole("complementary")).toBeNull();
  });
});

describe("side by side: the next start", () => {
  it("brings back the panes, their sessions and the focus", async () => {
    await yanYana("Alfa işi", "Beta işi");
    await userEvent.keyboard("{Control>}1{/Control}");
    cleanup();

    const eski = cekirdek;
    cekirdek = new SahteCekirdek();
    cekirdek.oturumlar = eski.oturumlar;
    cekirdek.kayitlar = eski.kayitlar;
    await ac();

    await waitFor(() =>
      expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: Beta işi"]),
    );
    expect(odaktakiler()).toEqual(["1. bölme: Alfa işi"]);
    expect(await bolme(2).findByText("yanıt s-b")).toBeTruthy();
  });

  it("has an empty pane for a session that is gone", async () => {
    localStorage.setItem("phoenix.bolmeler", '{"oturumlar":["s-a","s-silinen"],"odak":0}');
    await ac();

    await waitFor(() => expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: boş"]));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not open a session again that was taken off the list", async () => {
    cekirdek.oturumlar = cekirdek.oturumlar.map((aday) =>
      aday.session_id === "s-b" ? { ...aday, removed: true } : aday,
    );
    localStorage.setItem("phoenix.bolmeler", '{"oturumlar":["s-a","s-b"],"odak":1}');
    await ac();

    await waitFor(() => expect(bolmeAdlari()).toEqual(["1. bölme: Alfa işi", "2. bölme: boş"]));
    expect(screen.queryByText("Beta işi")).toBeNull();
  });
});

describe("side by side: the CLI's own session", () => {
  beforeEach(() => {
    cekirdek.gecmis = [
      {
        agent: "claude",
        agent_session_id: "eski",
        title: "Eski CLI işi",
        cwd: PROJE,
        last_active_ms: SIMDI.getTime() - 3_600_000,
        in_list: true,
        taken_over: false,
      },
    ];
    cekirdek.dokumler = { eski: [{ type: "assistant_text", text: "eskiden yazıldı" }] };
  });

  it("is only read in a pane too", async () => {
    await yanYana("Alfa işi", "Eski CLI işi");

    expect(await bolme(2).findByText("eskiden yazıldı")).toBeTruthy();
    expect(yazmaKutusu().disabled).toBe(true);
    expect(yazmaKutusu().placeholder).toBe("Bu oturum yalnızca okunur; buradan yazılamaz");
    expect(screen.queryByText("buraya yazıyorsun")).toBeNull();
    expect(screen.queryByText("bölmesine yazıyorsun")).toBeNull();

    await userEvent.click(bolme(1).getByText("yanıt s-a"));
    expect(yazmaKutusu().disabled).toBe(false);
  });

  it("comes back read-only at the next start", async () => {
    localStorage.setItem("phoenix.bolmeler", '{"oturumlar":["s-a","cli:eski"],"odak":1}');
    await ac();

    expect(await screen.findByText("eskiden yazıldı")).toBeTruthy();
    expect(yazmaKutusu().disabled).toBe(true);
  });
});
