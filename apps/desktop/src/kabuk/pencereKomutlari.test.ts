import { clearMocks, mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  pencereDurumu,
  pencereyiKapat,
  pencereyiKapla,
  pencereyiKucult,
  yakinlastir,
} from "./kabuk";

// The real Tauri client runs here; only the channel to the shell is replaced,
// so these are the commands the capability file has to allow.
describe("pencere komutları", () => {
  const cevaplar: Record<string, unknown> = {
    "plugin:window|is_decorated": false,
    "plugin:window|is_maximized": true,
  };
  let cagrilar: string[];

  beforeEach(() => {
    vi.stubGlobal("isTauri", true);
    cagrilar = [];
    mockWindows("main");
    mockIPC((komut) => {
      cagrilar.push(komut);
      return cevaplar[komut];
    });
  });

  afterEach(() => {
    clearMocks();
    vi.unstubAllGlobals();
  });

  it("çerçeveyi kimin çizdiğini ve ekranın kaplanıp kaplanmadığını okur", async () => {
    await expect(pencereDurumu()).resolves.toEqual({ kendiCercevesi: true, kaplamis: true });
  });

  it("küçültür, kaplar ya da geri alır, kapatır", async () => {
    await pencereyiKucult();
    await pencereyiKapla();
    await pencereyiKapat();

    expect(cagrilar).toEqual([
      "plugin:window|minimize",
      "plugin:window|toggle_maximize",
      "plugin:window|close",
    ]);
  });

  it("yazı boyutunu pencerenin tamamına uygular", async () => {
    await yakinlastir(1.15);

    expect(cagrilar).toEqual(["plugin:webview|set_webview_zoom"]);
  });

  it("tarayıcıda kabuğa hiç gitmeden reddeder", async () => {
    vi.stubGlobal("isTauri", false);

    await expect(pencereDurumu()).rejects.toThrow("masaüstü uygulamasında");
    await expect(pencereyiKapat()).rejects.toThrow("masaüstü uygulamasında");
    await expect(yakinlastir(1.15)).rejects.toThrow("masaüstü uygulamasında");
    expect(cagrilar).toEqual([]);
  });
});
