import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { SorTusuDurumu } from "../uygulama/kabuk";
import { AdaAyarlari } from "./AdaAyarlari";
import { AdaSaglayici } from "./AdaSaglayici";
import { AdaUygulama } from "./AdaUygulama";
import { type AdaAyari, adayiKaydet, kayitliAda, VARSAYILAN_ADA } from "./adaAyari";
import { useAdadanAcilan, useAdaninKaldirdigi } from "./sohbetteAc";

const SIMDI = 1_700_000_000_000;
const OTURUM: SessionSummary = {
  session_id: "s-1",
  title: "Geri tuşu",
  cwd: "C:\\kod\\odyssey",
  agent: "claude",
  started_at_ms: SIMDI,
  last_event_at_ms: SIMDI,
  running: true,
};

let dinleyici: (olay: Event) => void;
let seq: number;
const istek = vi.fn<(istek: Request) => Promise<ResponseBody>>();
const kabuk = {
  adaYerlestir: vi.fn(async (_: { width: number; height: number } | null, _s: string) => {}),
  adaSorulunca: async () => {},
  anaPencereyiGoster: vi.fn(async () => {}),
};
const cekirdek = {
  baslat: async () => {},
  olaylariDinle: (yeni: (olay: Event) => void) => {
    dinleyici = yeni;
    return () => {};
  },
  olaylariTamamla: async () => {},
  istek,
};

const olay = (govde: Record<string, unknown>) => {
  seq += 1;
  const olan = { seq, session_id: "s-1", at_ms: Date.now(), ...govde } as Event;
  act(() => dinleyici(olan));
};
const izinIste = (command: string, ek: Record<string, unknown> = {}) =>
  olay({
    type: "permission_requested",
    request_id: `i-${command.length}`,
    fingerprint: "iz",
    tool_use_id: null,
    tool: "Bash",
    input: { command },
    risk: "normal",
    ...ek,
  });
const ADIM_MS = 100;
/** In small steps: what one timer changes starts the next only once it is drawn. */
async function gecir(ms: number) {
  for (let kalan = ms; kalan >= 0; kalan -= ADIM_MS) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(kalan, ADIM_MS)));
  }
}

async function ac(ayar: Partial<AdaAyari> = {}) {
  adayiKaydet({ ...VARSAYILAN_ADA, ...ayar });
  render(<AdaUygulama cekirdek={cekirdek} kabuk={kabuk} />);
  await gecir(0);
}

const cevaplar = () =>
  istek.mock.calls.flatMap(([biri]) => (biri.method === "answer_permission" ? [biri.params] : []));
const dugme = (ad: string) => screen.queryByRole<HTMLButtonElement>("button", { name: ad });
const izinVer = () => dugme("Basılı tut: izin ver") as HTMLButtonElement;
const ada = () => document.querySelector<HTMLElement>(".ada");

beforeEach(() => {
  vi.useFakeTimers({ now: SIMDI });
  localStorage.clear();
  localStorage.setItem("phoenix.dil", "tr");
  seq = 0;
  istek
    .mockReset()
    .mockImplementation(async ({ method }) =>
      method === "list_sessions" ? { type: "sessions", sessions: [OTURUM] } : { type: "accepted" },
    );
  kabuk.adaYerlestir.mockClear();
  kabuk.anaPencereyiGoster.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("the island's window", () => {
  it("takes no room and runs no clock while there is nothing to show", async () => {
    await ac();

    await gecir(1000);

    expect(ada()).toBeNull();
    expect(kabuk.adaYerlestir).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("comes with the work, says when it is done and goes", async () => {
    await ac();
    olay({ type: "user_message", text: "başla" });
    expect(screen.getByText("Claude düşünüyor")).toBeTruthy();
    expect(kabuk.adaYerlestir).toHaveBeenLastCalledWith({ width: 340 + 48, height: 28 }, "none");

    olay({ type: "turn_finished", is_error: false, context: null });
    expect(screen.getByText("Bitti")).toBeTruthy();
    expect(screen.getByText("Geri tuşu")).toBeTruthy();

    await gecir(6100);
    // Sliding away; the window goes only after that.
    expect(document.querySelector(".kapaniyor")).toBeTruthy();
    expect(kabuk.adaYerlestir).not.toHaveBeenLastCalledWith(null, "none");
    await gecir(400);
    expect(ada()).toBeNull();
    expect(kabuk.adaYerlestir).toHaveBeenLastCalledWith(null, "none");
  });

  it("names the step the agent is at, in a program as well", async () => {
    await ac();
    olay({ type: "user_message", text: "ev çiz" });
    const steps = [
      { text: "Duvarlar", state: "done" },
      { text: "Çatı", state: "running" },
    ];
    olay({ type: "progress_updated", steps, done: 1, total: 2 });
    expect(screen.getByText("2/2 Çatı")).toBeTruthy();

    olay({ type: "computer_apps", apps: ["mspaint"], stop_key: true, only_shown: [] });
    expect(screen.getByText("mspaint · 2/2 Çatı")).toBeTruthy();
  });

  it("says each step in plain words, and shows the last ones once it is opened", async () => {
    await ac();
    olay({ type: "user_message", text: "ödevimi yap" });
    const adim = (tool_use_id: string, tool: string, input: object) =>
      olay({ type: "tool_started", tool_use_id, tool, input });
    adim("a", "Read", { file_path: "odev.docx" });
    expect(screen.getByText("Okuma: odev.docx")).toBeTruthy();
    olay({ type: "tool_finished", tool_use_id: "a", is_error: false, output: "" });
    adim("b", "Bash", { command: "py say.py", description: "Kelimeleri say" });
    // The code is seen as it is written, and what it is for stands there after it.
    expect(document.querySelector(".ada-kod")?.textContent).toBe("py say.py");
    await gecir(1600);
    expect(document.querySelector(".ada-kod")).toBeNull();
    expect(screen.getByText("Kelimeleri say")).toBeTruthy();
    expect(screen.queryByText("Okuma: odev.docx")).toBeNull();

    fireEvent.pointerEnter(document.querySelector(".ada-alan") as Element);
    await gecir(200);
    expect(screen.getByText("2. adım")).toBeTruthy();
    const adimlar = [...document.querySelectorAll(".ada-adimlar li")];
    expect(adimlar.map((biri) => [biri.textContent, biri.className])).toEqual([
      ["Okuma: odev.docx", "bitti"],
      ["Kelimeleri say", "simdi"],
    ]);
  });

  it("shows three steps of a list at a time, and the next three once it reaches them", async () => {
    await ac();
    olay({ type: "user_message", text: "ödevimi yap" });
    fireEvent.pointerEnter(document.querySelector(".ada-alan") as Element);
    await gecir(200);
    const adimda = (kacinci: number) =>
      olay({
        type: "progress_updated",
        steps: Array.from({ length: 10 }, (_, sira) => ({
          text: `Adım ${sira + 1}`,
          state: sira + 1 < kacinci ? "done" : sira + 1 === kacinci ? "running" : "pending",
        })),
        done: kacinci - 1,
        total: 10,
      });
    const gorunen = () => [
      document.querySelector(".ada-kacinci")?.textContent,
      ...[...document.querySelectorAll(".ada-adimlar li:not([aria-hidden])")].map(
        (biri) => biri.textContent,
      ),
    ];
    adimda(2);
    expect(gorunen()).toEqual(["2/10", "Adım 1", "Adım 2", "Adım 3"]);
    expect(document.querySelectorAll(".ada-adimlar .bitti")).toHaveLength(1);
    adimda(4);
    expect(gorunen()).toEqual(["4/10", "Adım 4", "Adım 5", "Adım 6"]);
    const cubuk = screen.getByRole("progressbar");
    expect([cubuk.textContent, cubuk.getAttribute("aria-valuenow")]).toEqual(["%30", "30"]);
    adimda(10);
    expect(gorunen()).toEqual(["10/10", "Adım 8", "Adım 9", "Adım 10"]);
  });

  it("grows its window before it grows and shrinks it after it has shrunk", async () => {
    await ac();
    olay({ type: "user_message", text: "başla" });
    kabuk.adaYerlestir.mockClear();

    izinIste("pytest -q");
    expect(kabuk.adaYerlestir.mock.calls.map(([boyut]) => boyut?.width)).toEqual([568]);

    olay({ type: "permission_resolved", request_id: "i-9", decision: "deny", source: "desktop" });
    expect(kabuk.adaYerlestir.mock.lastCall?.[0]?.width).toBe(568);
    await gecir(700);
    expect(kabuk.adaYerlestir.mock.lastCall?.[0]?.width).toBe(340 + 48);
  });

  it("opens when the pointer rests on it, and leads to the chat", async () => {
    await ac();
    olay({ type: "user_message", text: "başla" });
    const alan = document.querySelector(".ada-alan") as Element;

    fireEvent.pointerEnter(alan);
    // Passing over it opens nothing; staying opens it at once.
    await gecir(100);
    expect(dugme("Sohbette aç")).toBeNull();
    await gecir(100);
    fireEvent.click(dugme("Sohbette aç") as Element);

    expect(kabuk.anaPencereyiGoster).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("phoenix.ada.ac")).toContain('"s-1"');
    fireEvent.pointerLeave(alan);
    await gecir(400);
    expect(dugme("Sohbette aç")).toBeNull();
  });

  it("comes back closed after it went away under the pointer", async () => {
    await ac();
    olay({ type: "user_message", text: "başla" });
    fireEvent.pointerEnter(document.querySelector(".ada-alan") as Element);
    await gecir(600);
    olay({ type: "turn_finished", is_error: false, context: null });
    await gecir(7500);
    expect(ada()).toBeNull();

    olay({ type: "user_message", text: "yine" });
    await gecir(1000);

    expect(dugme("Sohbette aç")).toBeNull();
  });

  it("does not open any more once it slides away", async () => {
    await ac();
    olay({ type: "user_message", text: "başla" });
    olay({ type: "turn_finished", is_error: false, context: null });
    await gecir(5950);
    fireEvent.pointerEnter(document.querySelector(".ada-alan") as Element);
    kabuk.adaYerlestir.mockClear();

    await gecir(200);
    expect(document.querySelector(".kapaniyor")).toBeTruthy();
    expect(document.querySelector(".ada-acik")).toBeNull();
    await gecir(1000);

    expect(kabuk.adaYerlestir.mock.calls).toEqual([[null, "none"]]);
  });

  it("draws back to a strip when it always stands there and nothing happens", async () => {
    await ac({ neZaman: "her" });
    expect(ada()?.className).not.toContain("ada-serit");

    await gecir(8100);
    expect(ada()?.className).toContain("ada-serit");

    fireEvent.pointerEnter(document.querySelector(".ada-alan") as Element);
    expect(ada()?.className).not.toContain("ada-serit");
  });

  it("follows a choice made in the main window", async () => {
    await ac();
    olay({ type: "user_message", text: "başla" });

    adayiKaydet({ ...VARSAYILAN_ADA, neZaman: "olay" });
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "phoenix.ada" })));
    await gecir(400);

    expect(ada()).toBeNull();
  });
});

describe("a permission on the island", () => {
  it("is given only by holding the button, which wakes after a second", async () => {
    await ac();
    izinIste("pytest -q");
    expect(screen.getByText("Claude izin istiyor")).toBeTruthy();
    expect(screen.getByText("odyssey · Geri tuşu")).toBeTruthy();
    expect(document.querySelector(".ada-komut")?.textContent).toBe("$ pytest -q");
    expect(izinVer().disabled).toBe(true);

    await gecir(1000);
    expect(izinVer().disabled).toBe(false);
    fireEvent.click(izinVer());
    fireEvent.pointerDown(izinVer(), { button: 0 });
    await gecir(900);
    fireEvent.pointerUp(izinVer());
    await gecir(2000);
    expect(cevaplar()).toEqual([]);

    fireEvent.pointerDown(izinVer(), { button: 0 });
    await gecir(1000);
    expect(cevaplar()).toEqual([{ request_id: "i-9", fingerprint: "iz", decision: "allow_once" }]);
    expect(izinVer()).toBeNull();
  });

  it("names no folder for a chat that has no project", async () => {
    istek.mockImplementation(async () => ({
      type: "sessions",
      sessions: [{ ...OTURUM, scratch: true, cwd: "C:\\Temp\\phoenix-session-9203" }],
    }));
    await ac();
    izinIste("pytest -q");
    expect(screen.getByText("Geri tuşu")).toBeTruthy();
    expect(document.body.textContent).not.toContain("phoenix-session");
  });

  it("stops counting when the pointer leaves the button", async () => {
    await ac();
    izinIste("pytest -q");
    await gecir(1000);

    fireEvent.pointerDown(izinVer(), { button: 0 });
    await gecir(500);
    fireEvent.pointerLeave(izinVer());
    await gecir(2000);

    expect(cevaplar()).toEqual([]);
  });

  it("starts the wait again when another request takes its place", async () => {
    await ac();
    izinIste("pytest -q");
    await gecir(1000);
    olay({ type: "permission_resolved", request_id: "i-9", decision: "deny", source: "desktop" });
    izinIste("git push origin main");

    expect(izinVer().disabled).toBe(true);
  });

  it("can be refused with a click", async () => {
    await ac();
    izinIste("pytest -q");

    fireEvent.click(dugme("Reddet") as Element);

    expect(cevaplar()).toEqual([{ request_id: "i-9", fingerprint: "iz", decision: "deny" }]);
  });

  it.each([
    ["it does not fit", `echo ${"a".repeat(5_000)}`, {}, {}, /sığmıyor/],
    ["its text is hidden", "pytest -q", {}, { komut: false }, /adada gizli/],
  ])("is left to the chat when %s", async (_neden, komut, ek, ayar, aciklama) => {
    await ac(ayar);
    izinIste(komut, ek);
    await gecir(1500);

    expect(izinVer()).toBeNull();
    expect(screen.getByText(aciklama)).toBeTruthy();
    expect(dugme("Reddet")).toBeTruthy();
    expect(dugme("Sohbette aç")).toBeTruthy();
  });

  it("shows a long command whole, and warns of one that can destroy, before it is allowed", async () => {
    await ac();
    const betik = `cd resimler\n${"echo ev\n".repeat(60)}rm eski.png`;
    izinIste(betik, { risk: "destructive" });
    expect(document.querySelector(".ada-komut")?.textContent).toBe(`$ ${betik}`);
    expect(screen.getByText("Bu komut veri silebilir.")).toBeTruthy();
    await gecir(1000);

    fireEvent.pointerDown(izinVer(), { button: 0 });
    await gecir(1000);
    expect(cevaplar()).toHaveLength(1);
  });

  const adimIste = (input: Record<string, unknown>, ek: Record<string, unknown> = {}) =>
    izinIste("adim", { tool: "mcp__phoenix__use_computer", input, ...ek });

  it("says which program is meant, and that everything in its window is seen", async () => {
    await ac();
    adimIste({ action: "open", app: "mspaint", shown: { program: "C:\\Paint\\mspaint.exe" } });
    await gecir(1000);

    expect(screen.getByText("Claude, mspaint programını kullanmak istiyor")).toBeTruthy();
    expect(screen.getByText("C:\\Paint\\mspaint.exe")).toBeTruthy();
    expect(screen.getByText(/içinde görünen her şeyle/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("use_computer");
    expect(izinVer().disabled).toBe(false);
  });

  it("says that a step may be risky, and takes the yes all the same: the card holds all there is to it", async () => {
    await ac();
    adimIste(
      { action: "click", app: "chrome", shown: { element: "Gönder" } },
      { risk: "destructive" },
    );
    expect(screen.getByText("Riskli olabilir")).toBeTruthy();
    await gecir(1000);

    fireEvent.pointerDown(izinVer(), { button: 0 });
    await gecir(1000);
    expect(cevaplar()).toHaveLength(1);
  });

  it("says what is typed, and on what a step is taken", async () => {
    await ac();
    adimIste({ action: "type", app: "notepad", text: "merhaba", shown: { element: "Metin" } });
    expect(screen.getByText("Claude, notepad penceresine yazmak istiyor")).toBeTruthy();
    expect(screen.getByText("merhaba")).toBeTruthy();
    expect(screen.getByText("Metin")).toBeTruthy();
    expect(izinVer()).toBeTruthy();
  });

  it.each([
    [
      "the text does not fit",
      { action: "type", app: "a", text: "x".repeat(5_000) },
      {},
      {},
      /sığmıyor/,
    ],
    [
      "it is hidden",
      { action: "type", app: "a", text: "gizli-söz" },
      {},
      { komut: false },
      /adada gizli/,
    ],
  ])("leaves a step to the chat when %s", async (_neden, girdi, ek, ayar, aciklama) => {
    await ac(ayar);
    adimIste(girdi, ek);
    await gecir(1500);

    expect(izinVer()).toBeNull();
    expect(screen.getByText(aciklama)).toBeTruthy();
    expect(document.body.innerHTML).not.toContain("gizli-söz");
  });

  it("is left to the chat when the user wants it so", async () => {
    await ac({ onay: false });
    izinIste("pytest -q");

    expect(izinVer()).toBeNull();
  });

  it("does not show a hidden command anywhere", async () => {
    await ac({ komut: false });
    izinIste("curl https://example.com/gizli");

    expect(document.body.textContent).toContain("Komut çalıştırma izni");
    expect(document.body.innerHTML).not.toContain('gizli"');
    expect(document.body.innerHTML).not.toContain("example.com");
  });
});

describe("the main window's side", () => {
  const adaAyarla = vi.fn(async () => {});
  const adaSorTusu = vi.fn<(tus: string | null) => Promise<SorTusuDurumu>>();

  beforeEach(() => {
    vi.useRealTimers();
    adaAyarla.mockClear();
    adaSorTusu.mockReset().mockImplementation(async (tus) => (tus ? "held" : "off"));
  });

  function ayarlar(ilkAyar: AdaAyari = VARSAYILAN_ADA) {
    render(
      <AdaSaglayici kabuk={{ adaAyarla, adaSorTusu }} ilkAyar={ilkAyar} kaydet={adayiKaydet}>
        <AdaAyarlari />
      </AdaSaglayici>,
    );
  }

  it("opens the island hidden from captures and films, and closes it when unwanted", async () => {
    ayarlar();
    expect(adaAyarla.mock.calls).toEqual([
      [{ screen: "primary", hide_from_capture: true, hide_in_full_screen: true }],
    ]);

    await userEvent.click(screen.getByRole("switch", { name: "Ada penceresini göster" }));

    expect(adaAyarla).toHaveBeenLastCalledWith(null);
    expect(kayitliAda().goster).toBe(false);
  });

  it("holds the keys to ask with only while there is an island", async () => {
    ayarlar();
    expect(adaSorTusu.mock.calls).toEqual([["ctrl_shift"]]);
    expect(await screen.findByText(/Hangi programda olursan ol/)).toBeTruthy();

    await userEvent.click(screen.getByRole("switch", { name: "Ada penceresini göster" }));

    expect(adaSorTusu).toHaveBeenLastCalledWith(null);
    expect(screen.getByText("Ada penceresi kapalıyken çalışmaz.")).toBeTruthy();
  });

  it("says that another program has the keys", async () => {
    adaSorTusu.mockResolvedValue("taken");
    ayarlar();

    expect(await screen.findByText(/başka bir program kullanıyor/)).toBeTruthy();
  });

  it("keeps each choice where the island reads it", async () => {
    ayarlar();

    await userEvent.click(screen.getByRole("button", { name: "Yalnızca olay olunca" }));
    await userEvent.click(screen.getByRole("switch", { name: "Komut metnini adada göster" }));
    await userEvent.click(screen.getByRole("button", { name: "Hangi ekranda: Ana ekran" }));
    await userEvent.click(screen.getByRole("option", { name: "Farenin olduğu ekran" }));

    expect(kayitliAda()).toEqual({
      ...VARSAYILAN_ADA,
      neZaman: "olay",
      komut: false,
      ekran: "fare",
    });
  });

  it("opens the session the island asks for", () => {
    const acan = vi.fn();
    renderHook(() => useAdadanAcilan(acan));
    const haber = (key: string, newValue: string | null) =>
      window.dispatchEvent(new StorageEvent("storage", { key, newValue }));

    haber("phoenix.ada", "{}");
    haber("phoenix.ada.ac", null);
    haber("phoenix.ada.ac", JSON.stringify({ oturum: 7 }));
    expect(acan).not.toHaveBeenCalled();
    haber("phoenix.ada.ac", JSON.stringify({ oturum: "s-1", anMs: 1 }));

    expect(acan.mock.calls).toEqual([["s-1"]]);
  });

  it("reads the list again when the island takes a chat off it", () => {
    const kaldirilan = vi.fn();
    renderHook(() => useAdaninKaldirdigi(kaldirilan));
    const haber = (key: string, newValue: string | null) =>
      window.dispatchEvent(new StorageEvent("storage", { key, newValue }));

    haber("phoenix.ada.ac", JSON.stringify({ oturum: "s-1", anMs: 1 }));
    haber("phoenix.ada.kaldirilan", null);
    expect(kaldirilan).not.toHaveBeenCalled();
    haber("phoenix.ada.kaldirilan", JSON.stringify({ oturum: "s-1", anMs: 1 }));

    expect(kaldirilan).toHaveBeenCalledOnce();
  });
});
