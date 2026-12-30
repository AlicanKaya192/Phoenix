import { beforeEach, describe, expect, it, vi } from "vitest";

const tauri = vi.hoisted(() => ({ invoke: vi.fn(), isTauri: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => tauri);

import {
  acilistaBaslat,
  acilistaBaslatAyarla,
  anahtarDosyasiSec,
  cekirdekBaglantisi,
  disaridaAc,
  dosyaEkle,
  girisTerminaliAc,
  KabukYokHatasi,
  klasorSec,
  tanilamaKaydet,
  tepsiyiAdlandir,
  yenidenBaslat,
  zilOku,
  zilSec,
} from "./kabuk";

beforeEach(() => {
  tauri.invoke.mockReset();
  tauri.isTauri.mockReset().mockReturnValue(true);
});

describe("uygulamanın içinde", () => {
  it("çekirdeğin portunu ve belirtecini verir", async () => {
    tauri.invoke.mockResolvedValue({ port: 50123, token: "0a1b" });

    await expect(cekirdekBaglantisi()).resolves.toEqual({ port: 50123, token: "0a1b" });
    expect(tauri.invoke).toHaveBeenCalledWith("core_connection", undefined);
  });

  it("çekirdek başlamadıysa kabuğun hata metniyle reddeder", async () => {
    tauri.invoke.mockRejectedValue("Çekirdek başlatılamadı");

    await expect(cekirdekBaglantisi()).rejects.toBe("Çekirdek başlatılamadı");
  });

  it("names the menu beside the clock through the shell", async () => {
    tauri.invoke.mockResolvedValue(undefined);

    await tepsiyiAdlandir({ show: "Göster", quit: "Çık" });

    expect(tauri.invoke).toHaveBeenCalledWith("name_tray", {
      labels: { show: "Göster", quit: "Çık" },
    });
  });

  it("seçilen klasörün yolunu verir", async () => {
    tauri.invoke.mockResolvedValue("C:\\projeler\\phoenix");

    await expect(klasorSec()).resolves.toBe("C:\\projeler\\phoenix");
    expect(tauri.invoke).toHaveBeenCalledWith("pick_folder", undefined);
  });

  it("klasör seçilmezse null verir", async () => {
    tauri.invoke.mockResolvedValue(null);

    await expect(klasorSec()).resolves.toBeNull();
  });

  it("dosyaları seçtirirken kabuğa yalnızca klasörün adını söyler", async () => {
    tauri.invoke.mockResolvedValue({ names: ["notlar.csv"], refused: [] });

    await expect(dosyaEkle("phoenix-session-1")).resolves.toEqual({
      names: ["notlar.csv"],
      refused: [],
    });
    expect(tauri.invoke).toHaveBeenCalledWith("add_session_files", { folder: "phoenix-session-1" });
  });

  it("adresi açması için kabuğa gönderir", async () => {
    tauri.invoke.mockResolvedValue(null);

    await disaridaAc("https://example.com");
    expect(tauri.invoke).toHaveBeenCalledWith("open_external", { url: "https://example.com" });
  });

  it("ajanın giriş ekranını terminalde açtırır", async () => {
    tauri.invoke.mockResolvedValue(null);

    await girisTerminaliAc("codex");
    expect(tauri.invoke).toHaveBeenCalledWith("open_sign_in_terminal", { agent: "codex" });
  });

  it("tanılama paketini kabuğa verir ve kaydedilip kaydedilmediğini söyler", async () => {
    tauri.invoke.mockResolvedValue(false);

    await expect(tanilamaKaydet("{}")).resolves.toBe(false);
    expect(tauri.invoke).toHaveBeenCalledWith("save_diagnostics", { text: "{}" });
  });

  it("anahtar dosyasının yalnızca yerini öğrenir", async () => {
    tauri.invoke.mockResolvedValue("E:\\kasa\\phoenix.phoenix-key");

    await expect(anahtarDosyasiSec()).resolves.toBe("E:\\kasa\\phoenix.phoenix-key");
    expect(tauri.invoke).toHaveBeenCalledWith("pick_key_file", undefined);
  });

  it("uygulamayı yeniden başlattırır, başlamazsa reddeder", async () => {
    tauri.invoke.mockResolvedValueOnce(null).mockRejectedValueOnce("olmadı");

    await yenidenBaslat();
    expect(tauri.invoke).toHaveBeenCalledWith("restart_app", undefined);
    await expect(yenidenBaslat()).rejects.toBe("olmadı");
  });

  it("zil sesini hiçbir yol söylemeden seçtirir ve baytlarıyla alır", async () => {
    tauri.invoke.mockResolvedValue({ status: "stored" });
    await expect(zilSec()).resolves.toEqual({ status: "stored" });

    const baslik = { status: "ready", name: "zil.wav", media_type: "audio/wav" };
    const cevap = [...new TextEncoder().encode(`${JSON.stringify(baslik)}\n`), 82, 73, 10, 70];
    tauri.invoke.mockResolvedValue(new Uint8Array(cevap).buffer);
    const sonuc = await zilOku();

    expect(sonuc).toMatchObject({ status: "ready", name: "zil.wav" });
    const { dosya } = sonuc as { dosya: Blob };
    expect(dosya.type).toBe("audio/wav");
    expect([...new Uint8Array(await dosya.arrayBuffer())]).toEqual([82, 73, 10, 70]);
    expect(tauri.invoke.mock.calls).toEqual([
      ["pick_ringtone", undefined],
      ["ringtone", undefined],
    ]);
  });

  it("açılışta başlatma durumunu okur", async () => {
    tauri.invoke.mockResolvedValue(true);

    await expect(acilistaBaslat()).resolves.toBe(true);
    expect(tauri.invoke).toHaveBeenCalledWith("autostart_enabled", undefined);
  });

  it("açılışta başlatmayı açar ya da kapatır", async () => {
    tauri.invoke.mockResolvedValue(null);

    await acilistaBaslatAyarla(false);
    expect(tauri.invoke).toHaveBeenCalledWith("set_autostart", { enabled: false });
  });
});

describe("tarayıcıda, uygulamanın dışında", () => {
  beforeEach(() => {
    tauri.isTauri.mockReturnValue(false);
  });

  it("anlaşılır bir hatayla reddeder ve kabuğu çağırmaz", async () => {
    await expect(cekirdekBaglantisi()).rejects.toBeInstanceOf(KabukYokHatasi);
    await expect(disaridaAc("https://example.com")).rejects.toThrow("masaüstü uygulamasında");
    expect(tauri.invoke).not.toHaveBeenCalled();
  });
});
