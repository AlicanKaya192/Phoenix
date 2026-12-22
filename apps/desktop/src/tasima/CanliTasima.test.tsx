import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import { IstekHatasi } from "../protokol/istemci";
import type { ErrorCode } from "../protokol/uretilen/ErrorCode";
import type { MovePreview } from "../protokol/uretilen/MovePreview";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { CanliTasima } from "./CanliTasima";
import { ceviriler } from "./metinler";

const METIN = "[Phoenix] taşındı\nphoenix-1 begin\nUser:\nBaşa sarıyor.\nphoenix-1 end";

const onizleme = (ek: Partial<MovePreview> = {}): MovePreview => ({
  text: METIN,
  fingerprint: "p-1",
  opening: [
    { from: { kind: "user" }, text: "Başa sarıyor." },
    { from: { kind: "agent", agent: "claude" }, text: "Sorun burada." },
    { from: { kind: "agent", agent: "codex" }, text: "Düzelttim." },
  ],
  messages: 12,
  approx_tokens: 8_200,
  masked_lines: 1,
  left_out: 0,
  shortened: 0,
  ...ek,
});

const ret = (code: ErrorCode) => new IstekHatasi({ code, message: "no", agent_state: null });

/** The core, with the previews it gives in turn; the last one stays. */
class SahteCekirdek {
  readonly istekler: Request[] = [];
  onizlemeler: (MovePreview | IstekHatasi)[] = [onizleme()];
  tasimaHatasi: IstekHatasi | null = null;
  /** Holds the answer to the move back until it is settled. */
  tasimaBekler: Promise<void> = Promise.resolve();

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    if (istek.method === "preview_move") {
      const [ilk, ...kalan] = this.onizlemeler;
      this.onizlemeler = kalan.length > 0 ? kalan : this.onizlemeler;
      if (!ilk || ilk instanceof IstekHatasi) {
        throw ilk;
      }
      return { type: "move_preview", preview: ilk };
    }
    await this.tasimaBekler;
    if (this.tasimaHatasi) {
      throw this.tasimaHatasi;
    }
    return { type: "session_started", session_id: "s-yeni" };
  };

  gonderilen(method: Request["method"]) {
    return this.istekler.filter((istek) => istek.method === method);
  }
}

let cekirdek: SahteCekirdek;
const onTasindi = vi.fn();
const onKapat = vi.fn();

beforeEach(() => {
  cekirdek = new SahteCekirdek();
  onTasindi.mockClear();
  onKapat.mockClear();
});

function ac() {
  return render(
    <CanliTasima
      cekirdek={cekirdek}
      oturum="s-1"
      hedef="codex"
      onTasindi={onTasindi}
      onKapat={onKapat}
    />,
  );
}

const pencere = () => within(screen.getByRole("dialog", { name: "Sohbeti Codex'e taşı" }));
const tasi = () => pencere().findByRole("button", { name: "Taşı" });

describe("the dialog that moves a chat", () => {
  it("warns, and shows what goes at a glance, before anything is sent", async () => {
    ac();

    await tasi();
    const metin = screen.getByRole("dialog").textContent;
    for (const parca of [
      "Seçilen sohbet geçmişi başka sağlayıcının servisine gönderilir.",
      "SenBaşa sarıyor.",
      "ClaudeSorun burada.",
      "CodexDüzelttim.",
      "9 mesaj daha",
      "12 mesaj · yaklaşık 8 bin token",
      "Sır taraması1 satır maskelendi",
      "Akıl yürütme izi ve araç durumu taşınmaz",
    ]) {
      expect(metin).toContain(parca);
    }
    expect(metin).not.toContain("Sohbet uzun");
    expect(cekirdek.istekler).toEqual([
      { method: "preview_move", params: { session_id: "s-1", agent: "codex" } },
    ]);
  });

  it("shows the text to the letter when asked for all of it", async () => {
    ac();
    const daha = await pencere().findByRole("button", { name: "9 mesaj daha" });
    expect(daha.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("region")).toBeNull();

    await userEvent.click(daha);

    expect(pencere().getByRole("region", { name: "Gidecek metnin tamamı" }).textContent).toBe(
      METIN,
    );
    await userEvent.click(pencere().getByRole("button", { name: "Daha az göster" }));
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("offers the whole text of a short chat too", async () => {
    cekirdek.onizlemeler = [onizleme({ messages: 3, masked_lines: 0 })];
    ac();

    await userEvent.click(await pencere().findByRole("button", { name: "Tamamını göster" }));

    expect(pencere().getByRole("region").textContent).toBe(METIN);
    expect(screen.getByRole("dialog").textContent).toContain("maskelenecek satır bulunmadı");
  });

  it("says so when the chat was too long for all of it to go", async () => {
    cekirdek.onizlemeler = [onizleme({ left_out: 14, shortened: 2 })];
    ac();
    await tasi();

    const metin = screen.getByRole("dialog").textContent;
    expect(metin).toContain("en eski 14 mesaj gitmiyor");
    expect(metin).toContain("2 uzun mesajın yalnızca başı gidiyor");
  });

  it("moves exactly the text that was shown and hands on the new session", async () => {
    ac();
    await userEvent.click(await tasi());

    expect(cekirdek.gonderilen("move_session")).toEqual([
      {
        method: "move_session",
        params: { session_id: "s-1", agent: "codex", fingerprint: "p-1" },
      },
    ]);
    await waitFor(() => expect(onTasindi).toHaveBeenCalledWith("s-yeni"));
  });

  it("sends nothing when the user cancels, closes or presses Escape", async () => {
    ac();
    await tasi();
    await userEvent.click(pencere().getByRole("button", { name: "İptal" }));
    await userEvent.click(pencere().getByRole("button", { name: "Kapat" }));
    await userEvent.keyboard("{Escape}");

    expect(onKapat).toHaveBeenCalledTimes(3);
    expect(cekirdek.gonderilen("move_session")).toEqual([]);
  });

  it("shows the new text and asks again when the chat changed meanwhile", async () => {
    cekirdek.onizlemeler = [onizleme(), onizleme({ text: "yeni metin", fingerprint: "p-2" })];
    cekirdek.tasimaHatasi = ret("conversation_changed");
    ac();
    await userEvent.click(await tasi());

    expect((await pencere().findByRole("alert")).textContent).toContain(
      "Sohbet bu arada değişti, hiçbir şey gönderilmedi.",
    );
    expect(onTasindi).not.toHaveBeenCalled();
    cekirdek.tasimaHatasi = null;
    await userEvent.click(await tasi());

    expect(cekirdek.gonderilen("move_session").at(-1)).toMatchObject({
      params: { fingerprint: "p-2" },
    });
    await waitFor(() => expect(onTasindi).toHaveBeenCalledWith("s-yeni"));
  });

  it("stays open and says so when the other agent cannot start", async () => {
    cekirdek.tasimaHatasi = ret("agent_not_ready");
    ac();
    await userEvent.click(await tasi());

    expect((await pencere().findByRole("alert")).textContent).toContain(
      "Codex başlatılamadı. Hiçbir şey gönderilmedi.",
    );
    expect(cekirdek.gonderilen("preview_move")).toHaveLength(1);
    expect(onTasindi).not.toHaveBeenCalled();
  });

  it("cannot be agreed to while there is nothing to look at", async () => {
    cekirdek.onizlemeler = [ret("invalid_request")];
    ac();

    expect(((await tasi()) as HTMLButtonElement).disabled).toBe(true);
    expect((await pencere().findByRole("alert")).textContent).toContain(
      "Gidecek metin hazırlanamadı.",
    );
    expect(((await tasi()) as HTMLButtonElement).disabled).toBe(true);
  });

  it("moves once, however often the button is pressed, and stays until it is done", async () => {
    let bitir = () => {};
    cekirdek.tasimaBekler = new Promise((coz) => {
      bitir = coz;
    });
    ac();
    await userEvent.dblClick(await tasi());
    await userEvent.click(pencere().getByRole("button", { name: "Taşınıyor…" }));
    await userEvent.keyboard("{Escape}");

    expect(cekirdek.gonderilen("move_session")).toHaveLength(1);
    expect(onKapat).not.toHaveBeenCalled();
    bitir();
    await waitFor(() => expect(onTasindi).toHaveBeenCalledTimes(1));
  });
});

describe("the keyboard in the dialog", () => {
  it("starts on the way out, goes round inside and never leaves", async () => {
    render(<button type="button">dışarıda</button>);
    screen.getByRole("button", { name: "dışarıda" }).focus();
    const { unmount } = ac();
    await tasi();
    expect(document.activeElement?.textContent).toBe("İptal");

    const gezilenler = new Set<string>();
    for (let adim = 0; adim < 9; adim += 1) {
      await userEvent.tab({ shift: adim > 4 });
      expect(document.activeElement?.closest("[role=dialog]"), `step ${adim}`).toBeTruthy();
      gezilenler.add(
        document.activeElement?.getAttribute("aria-label") ??
          document.activeElement?.textContent ??
          "",
      );
    }

    expect([...gezilenler].sort()).toEqual(["9 mesaj daha", "Kapat", "Taşı", "İptal"].sort());
    unmount();
    expect(document.activeElement?.textContent).toBe("dışarıda");
  });

  it("reaches the whole text, which is long enough to scroll", async () => {
    ac();
    await userEvent.click(await pencere().findByRole("button", { name: "9 mesaj daha" }));

    const metin = pencere().getByRole("region");
    expect(metin.tabIndex).toBe(0);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(metin);
  });
});

it.each(DILLER)("the warning is there in %s", async (dil) => {
  render(
    <DilBaglami value={dil}>
      <CanliTasima
        cekirdek={cekirdek}
        oturum="s-1"
        hedef="codex"
        onTasindi={onTasindi}
        onKapat={onKapat}
      />
    </DilBaglami>,
  );
  const { uyari, tasi: tasiAdi } = ceviriler[dil];

  await screen.findByRole("button", { name: tasiAdi });
  expect(uyari.length).toBeGreaterThan(10);
  expect(screen.getByText(uyari)).toBeTruthy();
});
