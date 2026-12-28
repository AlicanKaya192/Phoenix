import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import {
  BASLIK,
  durul,
  IKINCI,
  kenar,
  oturumuAc,
  SahteCekirdek,
  uygulamayiAc,
  yazmaKutusu,
} from "../komutlar/sahteUygulama";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { ORNEK_LISTE } from "../rutin/ornekRutinler";

const KIP_KAYDI = "phoenix.anaKip";
const DAL = "fix/geri-tusu";

/** The first chat has no project here, the second has one. */
class IkiTurluCekirdek extends SahteCekirdek {
  oneriler: string[] = [];

  constructor() {
    super();
    this.oturumlar = this.oturumlar.map((biri) =>
      biri.title === BASLIK ? { ...biri, cwd: "C:/gecici/phoenix-session-1", scratch: true } : biri,
    );
    const temel = this.istek;
    this.istek = async (istek: Request): Promise<ResponseBody> => {
      const cevap = await temel(istek);
      switch (istek.method) {
        case "project_changes":
          return {
            type: "project_changes",
            changes: {
              root: "C:/kod/odyssey",
              branch: DAL,
              base: null,
              ahead: null,
              behind: null,
              files: [],
            },
          };
        case "suggest_sessions":
          return {
            type: "suggestions",
            suggestions: this.oneriler.map((session_id) => ({ session_id, reason: "unfinished" })),
          };
        case "start_scratch_session":
          return { type: "session_started", session_id: "s-yeni" };
        default:
          return cevap;
      }
    };
  }

  ekle(ek: Partial<SessionSummary> & Pick<SessionSummary, "session_id" | "title">): void {
    const [ornek] = this.oturumlar;
    if (ornek) {
      this.oturumlar = [...this.oturumlar, { ...ornek, scratch: undefined, ...ek }];
    }
  }
}

const GENISLIK = window.innerWidth;

beforeEach(() => {
  localStorage.clear();
  window.innerWidth = GENISLIK;
});

const ac = (cekirdek = new IkiTurluCekirdek()) => uygulamayiAc("tr", undefined, cekirdek);
const kipi = (ad: "Sohbet" | "Kod") => screen.getByRole<HTMLInputElement>("radio", { name: ad });
const kipiSec = (ad: "Sohbet" | "Kod") => userEvent.click(kipi(ad));
const satir = (ad: string | RegExp) => kenar().getByRole("button", { name: ad });
const listede = (ad: string) => kenar().queryByRole("button", { name: new RegExp(`^${ad}`) });
const baslik = () => document.querySelector(".top :is(.ttl, .ttl-yazi)")?.textContent;
const acilis = () => screen.findByRole("region", { name: "Yeni sohbet" });

/** What the island does when a chat is opened from it. */
function adadanAc(oturum: string): void {
  act(() => {
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "phoenix.ada.ac",
        newValue: JSON.stringify({ oturum, anMs: 1 }),
      }),
    );
  });
}

async function digerleri(): Promise<string[]> {
  await userEvent.click(satir("Diğer"));
  const adlar = screen.getAllByRole("menuitem").map((oge) => oge.textContent ?? "");
  await userEvent.keyboard("{Escape}");
  return adlar;
}

describe("the scheduled tasks", () => {
  const RUTINLER = "Zamanlanmış görevler";
  const sayfa = () => screen.queryByRole("heading", { level: 1, name: RUTINLER });
  const zamanliCekirdek = () => {
    const cekirdek = new IkiTurluCekirdek();
    const { istek: asil } = cekirdek;
    cekirdek.istek = async (istek) =>
      istek.method === "routines"
        ? { type: "routines", reply: { kind: "listing", listing: ORNEK_LISTE } }
        : asil(istek);
    return cekirdek;
  };

  it("stand right after the library, with how many wait for the user", async () => {
    await ac(zamanliCekirdek());
    const satirlar = kenar()
      .getAllByRole("button")
      .map((dugme) => dugme.textContent ?? "");

    const kitaplik = satirlar.findIndex((metin) => metin.startsWith("Kitaplık"));
    expect(satirlar[kitaplik + 1]).toContain(RUTINLER);
    expect(kenar().getByRole("img", { name: "2 görev seni bekliyor" }).textContent).toBe("2");
  });

  it("open beside the list and give way to the chat that is picked", async () => {
    await ac(zamanliCekirdek());
    await userEvent.click(satir(new RegExp(`^${RUTINLER}`)));
    expect(sayfa()).toBeTruthy();
    expect(satir(new RegExp(`^${RUTINLER}`)).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("textbox", { name: "Mesaj" })).toBeNull();

    await oturumuAc(IKINCI);
    expect(sayfa()).toBeNull();
    expect(baslik()).toBe(IKINCI);
  });

  it("keep the runs that are over out of the list, for the history has them", async () => {
    const cekirdek = zamanliCekirdek();
    cekirdek.ekle({ session_id: "s-biten", title: "Biten koşu", routine: "gece" });
    cekirdek.ekle({
      session_id: "s-suren",
      title: "Süren koşu",
      routine: "gece",
      running: true,
    });
    await ac(cekirdek);

    expect(listede("Süren koşu")).toBeTruthy();
    expect(listede("Biten koşu")).toBeNull();
  });
});

describe("the switch between chats and code", () => {
  it("starts on the code, with its sessions and the project", async () => {
    await ac();

    expect(screen.getByRole("radiogroup", { name: "Kenar çubuğunun içeriği" })).toBeTruthy();
    expect(kipi("Kod").checked).toBe(true);
    expect(kipi("Sohbet").closest("label")?.title).toBe("Sohbet");
    expect(listede(IKINCI)).toBeTruthy();
    // A chat without a project is on the other side only.
    expect(listede(BASLIK)).toBeNull();
    expect(satir(/Klasör seç/)).toBeTruthy();
  });

  it("shows only the chats without a project, and each side what was open on it", async () => {
    await ac();
    await oturumuAc(IKINCI);
    await kipiSec("Sohbet");

    expect(listede(BASLIK)).toBeTruthy();
    expect(listede(IKINCI)).toBeNull();
    expect(kenar().queryByRole("button", { name: /Klasör seç/ })).toBeNull();
    // Nothing was open here yet, so a new chat begins.
    await acilis();
    expect(baslik()).toBe("Yeni sohbet");

    await oturumuAc(BASLIK);
    await kipiSec("Kod");
    expect(baslik()).toBe(IKINCI);
    await kipiSec("Sohbet");
    expect(baslik()).toBe(BASLIK);
  });

  it("keeps the panes and the words being written of each side apart", async () => {
    window.innerWidth = 1600;
    await ac();
    await userEvent.type(yazmaKutusu(), "kodda");
    await userEvent.click(screen.getByRole("button", { name: "2 bölme" }));
    await kipiSec("Sohbet");
    await acilis();
    expect(yazmaKutusu().value).toBe("");
    await userEvent.type(yazmaKutusu(), "sohbette");

    await kipiSec("Kod");
    expect(screen.getAllByRole("region", { name: /^\d\. bölme/ })).toHaveLength(2);
    await kipiSec("Sohbet");
    expect(yazmaKutusu().value).toBe("sohbette");
  });

  it("puts a chat that starts late on the side it was started from", async () => {
    const cekirdek = await ac();
    await kipiSec("Sohbet");
    await waitFor(() => expect(yazmaKutusu().disabled).toBe(false));
    const { istek: asil } = cekirdek;
    let birak = () => {};
    const kapi = new Promise<void>((coz) => {
      birak = coz;
    });
    cekirdek.istek = async (istek) => {
      if (istek.method === "start_scratch_session") {
        await kapi;
      }
      return asil(istek);
    };
    await userEvent.type(yazmaKutusu(), "merhaba{Enter}");
    await kipiSec("Kod");
    birak();
    await durul();

    expect(kipi("Kod").checked).toBe(true);
    expect(baslik()).toBe("Yeni oturum");
    await kipiSec("Sohbet");
    expect(screen.queryByRole("region", { name: "Yeni sohbet" })).toBeNull();
  });

  it("leaves out what belongs to code, such as the branch, and keeps the control room", async () => {
    await ac();
    await oturumuAc(IKINCI);
    expect(await screen.findByText(DAL)).toBeTruthy();
    await kipiSec("Sohbet");
    await oturumuAc(BASLIK);

    expect(screen.queryByText(DAL)).toBeNull();
    expect(screen.getByRole("button", { name: "Kontrol odası" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: BASLIK, expanded: false }));
    expect(screen.queryByRole("menuitem", { name: "Değişiklikler" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: "Listeden kaldır" })).toBeTruthy();
  });

  it("says so when there is no chat without a project yet", async () => {
    const cekirdek = new IkiTurluCekirdek();
    cekirdek.oturumlar = cekirdek.oturumlar.map((biri) => ({ ...biri, scratch: undefined }));
    await ac(cekirdek);
    await kipiSec("Sohbet");

    expect(kenar().getByText("Henüz sohbet yok")).toBeTruthy();
  });

  it("suggests only chats that stand in the list", async () => {
    const cekirdek = new IkiTurluCekirdek();
    cekirdek.oneriler = ["s-1", "s-2"];
    await ac(cekirdek);
    expect(await screen.findByRole("button", { name: `Sürdür: ${IKINCI}` })).toBeTruthy();
    await kipiSec("Sohbet");

    expect(screen.getByRole("button", { name: `Sürdür: ${BASLIK}` })).toBeTruthy();
    expect(screen.queryByRole("button", { name: `Sürdür: ${IKINCI}` })).toBeNull();
  });

  it("is there again at the next start, with what each side had open", async () => {
    await ac();
    await oturumuAc(IKINCI);
    await kipiSec("Sohbet");
    await oturumuAc(BASLIK);
    cleanup();

    await ac();
    await waitFor(() => expect(baslik()).toBe(BASLIK));
    expect(kipi("Sohbet").checked).toBe(true);
    await kipiSec("Kod");
    expect(baslik()).toBe(IKINCI);
  });

  it("finds the open chat of the time when both sides were one", async () => {
    window.innerWidth = 1600;
    localStorage.setItem("phoenix.bolmeler", '{"oturumlar":["s-1","s-2"],"odak":1}');
    await ac();
    expect(await screen.findByRole("region", { name: `2. bölme: ${IKINCI}` })).toBeTruthy();
    expect(screen.queryByRole("region", { name: `1. bölme: ${BASLIK}` })).toBeNull();
    await kipiSec("Sohbet");
    expect(baslik()).toBe(BASLIK);
  });

  it("takes what it cannot read for the code", async () => {
    localStorage.setItem(KIP_KAYDI, "baska");
    await ac();
    expect(kipi("Kod").checked).toBe(true);
  });

  it("shares the title bar's line: the menu, the mark, the name and then the switch", async () => {
    await ac();
    const serit = document.querySelector<HTMLElement>(".pencere-sol") as HTMLElement;
    const sira = [
      within(serit).getByRole("button", { name: "Menü" }),
      serit.querySelector("svg.logo, img, .logo") ?? within(serit).getByText("Phoenix"),
      within(serit).getByText("Phoenix"),
      within(serit).getByRole("radiogroup"),
    ];
    for (const [yer, oge] of sira.slice(1).entries()) {
      const onceki = sira[yer] as Element;
      expect(oge === onceki || onceki.compareDocumentPosition(oge) & 4).toBeTruthy();
    }
    expect(kenar().queryByRole("radiogroup")).toBeNull();
  });

  it("moves with the arrow keys and keeps the focus", async () => {
    await ac();
    act(() => kipi("Kod").focus());
    await userEvent.keyboard("{ArrowLeft}");
    await acilis();
    await durul();

    expect(kipi("Sohbet").checked).toBe(true);
    expect(document.activeElement).toBe(kipi("Sohbet"));
  });
});

describe("a chat opened from elsewhere", () => {
  it("turns the switch to where the chat stands, both ways", async () => {
    await ac();
    await kipiSec("Sohbet");
    adadanAc("s-2");
    expect(baslik()).toBe(IKINCI);
    expect(kipi("Kod").checked).toBe(true);

    adadanAc("s-1");
    expect(baslik()).toBe(BASLIK);
    expect(kipi("Sohbet").checked).toBe(true);
  });

  it("does so for the chat that is open already", async () => {
    await ac();
    await oturumuAc(IKINCI);
    await kipiSec("Sohbet");
    adadanAc("s-2");
    expect(kipi("Kod").checked).toBe(true);
  });

  it("waits for the list where the chat is newer than it", async () => {
    const cekirdek = await ac();
    await kipiSec("Sohbet");
    adadanAc("s-3");
    expect(kipi("Sohbet").checked).toBe(true);

    cekirdek.ekle({ session_id: "s-3", title: "Adadan", cwd: "C:/kod/odyssey" });
    cekirdek.yayinla("s-3", { type: "user_message", text: "Adadan" });
    await waitFor(() => expect(kipi("Kod").checked).toBe(true));
  });

  it("leaves the switch alone when the user picked it since", async () => {
    const cekirdek = await ac();
    adadanAc("s-3");
    await kipiSec("Sohbet");
    cekirdek.ekle({ session_id: "s-3", title: "Adadan", cwd: "C:/kod/odyssey" });
    cekirdek.yayinla("s-3", { type: "user_message", text: "Adadan" });
    await durul();
    expect(kipi("Sohbet").checked).toBe(true);
  });

  it("is not one picked in the list, which stays under the pointer", async () => {
    await ac();
    await oturumuAc(IKINCI);
    expect(baslik()).toBe(IKINCI);
    expect(kipi("Kod").checked).toBe(true);
  });
});

describe("a new chat", () => {
  it.each([
    ["the menu", () => userEvent.click(satir(/^Yeni/))],
    ["the shortcut", () => userEvent.keyboard("{Control>}n{/Control}")],
  ])("begins without a project from %s", async (_yol, basla) => {
    const cekirdek = await ac();
    await kipiSec("Sohbet");
    await oturumuAc(BASLIK);
    await basla();
    await acilis();
    await waitFor(() => expect(yazmaKutusu().disabled).toBe(false));
    await userEvent.type(yazmaKutusu(), "merhaba{Enter}");

    const baslatanlar = cekirdek.istekler.filter(({ method }) => method.startsWith("start_"));
    expect(baslatanlar.map(({ method }) => method)).toEqual(["start_scratch_session"]);
    expect(kipi("Sohbet").checked).toBe(true);
  });

  it("goes back to the page with the project when the switch does", async () => {
    await ac();
    await kipiSec("Sohbet");
    await acilis();
    await kipiSec("Kod");
    expect(screen.queryByRole("region", { name: "Yeni sohbet" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Projesiz başla" }));
    await acilis();
    expect(kipi("Sohbet").checked).toBe(true);
  });
});

it("keeps the drawer of a narrow window open while its switch and its last row are used", async () => {
  await ac();
  window.innerWidth = 700;
  fireEvent(window, new Event("resize"));
  await userEvent.click(screen.getByRole("button", { name: "Kenar çubuğunu aç" }));
  await kipiSec("Sohbet");
  await userEvent.click(satir("Diğer"));
  await userEvent.keyboard("{Escape}");

  expect(screen.queryByRole("menu")).toBeNull();
  expect(listede(BASLIK)).toBeTruthy();
});

describe("the main menu", () => {
  const satirlar = () =>
    within(kenar().getByRole("navigation", { name: "Ana menü" }))
      .getAllByRole("button")
      .map((dugme) => dugme.textContent);

  it("has a row for each screen there is, and tells its shortcut only when pointed at", async () => {
    await ac();
    // It comes once the core has said that the vault is on.
    await kenar().findByRole("button", { name: "Vault" });
    expect(satirlar()).toEqual([
      "Yeni",
      "Ara",
      "Projeler",
      "Kitaplık",
      "Zamanlanmış görevler",
      "Vault",
      "Eklentiler",
      "Diğer",
    ]);
    expect(satir("Yeni").title).toBe("Ctrl N");
    expect(satir("Projeler").title).toBe("");
    await kipiSec("Sohbet");
    expect(satirlar()).toEqual([
      "Yeni",
      "Ara",
      "Kitaplık",
      "Zamanlanmış görevler",
      "Vault",
      "Eklentiler",
      "Diğer",
    ]);
  });

  it("opens the search, the choice of a project, the library and the services", async () => {
    await ac();
    await userEvent.click(satir(/^Ara/));
    expect(screen.getByRole("dialog", { name: "Ara" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(satir("Projeler"));
    expect(await kenar().findByText("yeni-klasor")).toBeTruthy();

    await userEvent.click(satir("Kitaplık"));
    expect(screen.getByRole("heading", { name: "Komutlar ve beceriler" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));

    await userEvent.click(satir("Eklentiler"));
    expect(screen.getByRole("heading", { name: "Eklentiler" })).toBeTruthy();
  });

  it("keeps the rest of the sidebar's rows under the last one", async () => {
    await ac();
    expect(await digerleri()).toEqual(["AjanlarCtrl Shift K", "Hesaplar ve modeller"]);
    await kipiSec("Sohbet");
    expect(await digerleri()).toEqual(["AjanlarCtrl Shift K", "Hesaplar ve modeller"]);
  });

  it("is used with the keyboard, and gives the focus back", async () => {
    await ac();
    act(() => satir("Diğer").focus());
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement?.textContent).toContain("Ajanlar");
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toBe("Hesaplar ve modeller");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(satir("Diğer"));

    await userEvent.keyboard("{Enter}{Enter}");
    expect(screen.getByRole("main", { name: "Kontrol odası" })).toBeTruthy();
  });
});
