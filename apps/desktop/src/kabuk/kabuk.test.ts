import { beforeEach, describe, expect, it, vi } from "vitest";

const tauri = vi.hoisted(() => ({ invoke: vi.fn(), isTauri: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => tauri);

import {
  acilistaBaslat,
  acilistaBaslatAyarla,
  cekirdekBaglantisi,
  disaridaAc,
  girisTerminaliAc,
  KabukYokHatasi,
  klasorSec,
  tanilamaKaydet,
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

  it("seçilen klasörün yolunu verir", async () => {
    tauri.invoke.mockResolvedValue("C:\\projeler\\phoenix");

    await expect(klasorSec()).resolves.toBe("C:\\projeler\\phoenix");
    expect(tauri.invoke).toHaveBeenCalledWith("pick_folder", undefined);
  });

  it("klasör seçilmezse null verir", async () => {
    tauri.invoke.mockResolvedValue(null);

    await expect(klasorSec()).resolves.toBeNull();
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
