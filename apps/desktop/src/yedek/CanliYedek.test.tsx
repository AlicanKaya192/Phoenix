import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import { IstekHatasi } from "../protokol/istemci";
import type { BackupClosed } from "../protokol/uretilen/BackupClosed";
import type { BackupEntry } from "../protokol/uretilen/BackupEntry";
import type { BackupKeyExport } from "../protokol/uretilen/BackupKeyExport";
import type { BackupListing } from "../protokol/uretilen/BackupListing";
import type { BackupOpening } from "../protokol/uretilen/BackupOpening";
import type { BackupPlaceProblem } from "../protokol/uretilen/BackupPlaceProblem";
import type { BackupPreview } from "../protokol/uretilen/BackupPreview";
import type { BackupRemoteProblem } from "../protokol/uretilen/BackupRemoteProblem";
import type { BackupRestore } from "../protokol/uretilen/BackupRestore";
import type { BackupSecrets } from "../protokol/uretilen/BackupSecrets";
import type { BackupSending } from "../protokol/uretilen/BackupSending";
import type { BackupWrite } from "../protokol/uretilen/BackupWrite";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { CanliYedek, type YedekKabugu } from "./CanliYedek";

const SIMDI = new Date(2026, 11, 22, 14, 54);
const an = (gun: number, saat: number) => new Date(2026, 11, gun, saat).getTime();

const yedek = (ek: Partial<BackupEntry> = {}): BackupEntry => ({
  file: "phoenix-1.phoenix-backup",
  at_ms: an(22, 9),
  size_bytes: 42e6,
  sessions: 12,
  state: "ready",
  scanned: true,
  encrypted: true,
  before_restore: false,
  ...ek,
});

const SIRLAR: BackupSecrets = {
  places: [
    { kind: "event", session_id: "s-1", title: "kurulum", event: 3, at_ms: an(20, 8) },
    { kind: "setting", part: "guidelines" },
  ],
  total: 5,
};

const onizleme = (ek: Partial<BackupPreview> = {}): BackupPreview => ({
  at_ms: an(22, 9),
  version: "0.1.0",
  sessions: 12,
  added_sessions: 3,
  missing_sessions: 1,
  changes: [
    { part: "permissions", before: null, after: null },
    { part: "agent_limits", before: 2, after: 4 },
  ],
  closed: [{ kind: "shell_commands" }, { kind: "allow_rules", count: 2 }],
  fingerprint: "iz-1",
  ...ek,
});

/** A core with a folder in memory; it records what it is asked. */
class SahteCekirdek {
  readonly istekler: Request[] = [];
  liste: BackupListing = {
    folder: "D:\\Yedek",
    problem: null,
    backups: [yedek()],
    restore_waits: false,
    key_exported_at_ms: null,
    care: { keeps_secrets: false, unencrypted: false },
    remote: { address: null, on: false, sent_at_ms: null },
  };
  adresSorunu: BackupRemoteProblem | null = null;
  gonderim: BackupSending = { outcome: "sent", branch: "phoenix-backup/yeni" };
  klasorSorunu: BackupPlaceProblem | null = null;
  /** What each answers in turn; the last one stays. */
  yazimlar: BackupWrite[] = [{ outcome: "written", file: "yeni.phoenix-backup" }];
  acilislar: BackupOpening[] = [{ outcome: "ready", preview: onizleme() }];
  donusler: BackupRestore[] = [{ outcome: "prepared", kept_as: "once.phoenix-backup" }];
  anahtar: BackupKeyExport = { outcome: "written", file: "phoenix.phoenix-key" };
  duser = false;
  /** Holds the answers back until it is settled. */
  bekle: Promise<void> = Promise.resolve();

  gonderilen<Y extends Request["method"]>(yontem: Y): Extract<Request, { method: Y }>[] {
    return this.istekler.filter(
      (istek): istek is Extract<Request, { method: Y }> => istek.method === yontem,
    );
  }

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    await this.bekle;
    if (this.duser) {
      throw new IstekHatasi({ code: "internal", message: "the core fell", agent_state: null });
    }
    switch (istek.method) {
      case "list_backups":
        return { type: "backups", listing: this.liste };
      case "set_backup_folder":
        if (this.klasorSorunu === null) {
          this.liste = { ...this.liste, folder: istek.params.folder, problem: null };
        }
        return { type: "backup_folder", problem: this.klasorSorunu };
      case "set_backup_care":
        this.liste = { ...this.liste, care: istek.params.care };
        return { type: "accepted" };
      case "set_backup_remote":
        if (this.adresSorunu === null) {
          this.liste = { ...this.liste, remote: { ...istek.params, sent_at_ms: null } };
        }
        return { type: "backup_remote", problem: this.adresSorunu };
      case "send_backup":
        return { type: "backup_sent", sending: this.gonderim };
      case "make_backup":
        return { type: "backup_write", write: siradaki(this.yazimlar) };
      case "preview_backup":
        return { type: "backup_preview", opening: siradaki(this.acilislar) };
      case "restore_backup":
        return { type: "backup_restore", restore: siradaki(this.donusler) };
      case "export_backup_key":
        return { type: "backup_key_export", export: this.anahtar };
      default:
        throw new Error(`unexpected request: ${istek.method}`);
    }
  };
}

function siradaki<T>(cevaplar: T[]): T {
  const [ilk] = cevaplar;
  if (ilk === undefined) {
    throw new Error("no answer is left");
  }
  if (cevaplar.length > 1) {
    cevaplar.shift();
  }
  return ilk;
}

const tamKabuk = () => ({
  klasorSec: vi.fn(async (): Promise<string | null> => "E:\\kasa"),
  anahtarDosyasiSec: vi.fn(async (): Promise<string | null> => "E:\\kasa\\a.phoenix-key"),
  yenidenBaslat: vi.fn(async () => {}),
});

async function ac(cekirdek: SahteCekirdek, kabuk: YedekKabugu = tamKabuk()) {
  const cikti = render(<CanliYedek cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  await waitFor(() => expect(screen.queryByText("Yedeklere bakılıyor…")).toBeNull());
  return cikti;
}

const dugme = (ad: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name: ad });
const bas = (ad: string | RegExp) => userEvent.click(dugme(ad));
const pencere = (ad: string | RegExp) => screen.findByRole("dialog", { name: ad });

describe("the page of the backups", () => {
  it("writes nothing and says so until a folder is picked", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.liste = { ...cekirdek.liste, folder: null, backups: [] };
    await ac(cekirdek);

    expect(dugme("Şimdi yedekle").disabled).toBe(true);
    expect(screen.getByText("Seçilmedi. Klasör seçmeden hiçbir şey yazılmaz.")).toBeTruthy();
    expect(screen.getByText("Henüz yedek yok")).toBeTruthy();
    expect(cekirdek.istekler.map((istek) => istek.method)).toEqual(["list_backups"]);

    await bas("Klasör seç");

    expect(cekirdek.gonderilen("set_backup_folder")[0]?.params).toEqual({ folder: "E:\\kasa" });
    expect(dugme("Klasörü değiştir: E:\\kasa")).toBeTruthy();
    expect(dugme("Şimdi yedekle").disabled).toBe(false);
    expect(cekirdek.gonderilen("make_backup")).toEqual([]);
  });

  it("changes nothing when the user picks no folder", async () => {
    const cekirdek = new SahteCekirdek();
    const kabuk = tamKabuk();
    kabuk.klasorSec.mockResolvedValue(null);
    await ac(cekirdek, kabuk);

    await bas("Klasörü değiştir: D:\\Yedek");

    expect(cekirdek.gonderilen("set_backup_folder")).toEqual([]);
  });

  it.each([
    ["phoenix_data", /Phoenix'in kendi klasörü/],
    ["git_folder", /\.git klasörünün içine/],
    ["vault", /vault'un içi/],
    ["holds_key", /dışa aktarılmış bir anahtar/],
  ] as const)("says why a folder was not taken: %s", async (sorun, metin) => {
    const cekirdek = new SahteCekirdek();
    cekirdek.klasorSorunu = sorun;
    await ac(cekirdek);

    await bas("Klasörü değiştir: D:\\Yedek");

    const uyari = await screen.findByRole("alert");
    expect(uyari.textContent).toContain("Bu klasör kullanılamaz");
    expect(uyari.textContent).toMatch(metin);
    expect(dugme("Klasörü değiştir: D:\\Yedek")).toBeTruthy();
  });

  it("names a stick that was taken out and makes no backup meanwhile", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.liste = { ...cekirdek.liste, problem: "missing", backups: [] };
    await ac(cekirdek);

    expect(screen.getByText(/USB bellekteyse belleği tak/)).toBeTruthy();
    expect(dugme("Şimdi yedekle").disabled).toBe(true);
  });

  it("lists the backups with their number, size and state", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.liste.backups = [
      yedek({ file: "a", before_restore: true }),
      yedek({ file: "b", at_ms: an(17, 9), state: "damaged", sessions: null, size_bytes: 8e6 }),
      yedek({ file: "c", at_ms: an(16, 9), state: "newer" }),
      yedek({ file: "d", at_ms: new Date(2025, 4, 3, 7, 5).getTime(), state: "other_key" }),
    ];
    await ac(cekirdek);

    expect(screen.getByText("Son yedek: bugün 09:00 · 4 yedek, 134 MB")).toBeTruthy();
    const satirlar = within(screen.getByRole("list", { name: "Anlık görüntüler" }))
      .getAllByRole("listitem")
      .map((satir) => satir.textContent);
    expect(satirlar[0]).toContain(
      "Bugün 09:0042 MBtemizSır taraması temiz · 12 oturum · Geri yüklemeden önceki durum",
    );
    expect(satirlar[1]).toContain("17 Aralık 09:008 MBaçılmıyorDosya bozuk");
    expect(satirlar[2]).toContain("Daha yeni bir Phoenix ile alınmış");
    expect(satirlar[3]).toContain("3 Mayıs 2025 07:05");
    // A broken one or a newer one cannot be restored; one with another key can.
    expect(
      screen.getAllByRole("button", { name: /^Geri yükle: / }).map((d) => d.ariaLabel),
    ).toEqual(["Geri yükle: Bugün 09:00", "Geri yükle: 3 Mayıs 2025 07:05"]);
  });

  it("says what is in a backup and what is not", async () => {
    await ac(new SahteCekirdek());

    const girmeyenler = screen.getByRole("region", { name: "Girmeyenler" }).textContent;
    for (const parca of ["Anahtarlıktaki değerler", "CLI giriş", "Proje dosyaları", "Vault"]) {
      expect(girmeyenler).toContain(parca);
    }
    expect(screen.getByRole("region", { name: "Girenler" }).textContent).toContain("oturumların");
  });

  it("can be looked at again after the core fell", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.duser = true;
    await ac(cekirdek);
    expect((await screen.findByRole("alert")).textContent).toContain("the core fell");

    cekirdek.duser = false;
    await bas("Yeniden dene");

    expect(await screen.findByText("Anlık görüntüler")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("a new backup", () => {
  it("is made with the scan as it is and told by its name", async () => {
    const cekirdek = new SahteCekirdek();
    await ac(cekirdek);

    await bas("Şimdi yedekle");

    expect((await screen.findByRole("status")).textContent).toBe(
      "Yedek yazıldı: yeni.phoenix-backup",
    );
    expect(cekirdek.gonderilen("make_backup").map((istek) => istek.params)).toEqual([
      { hide_secrets: false },
    ]);
    expect(cekirdek.gonderilen("list_backups")).toHaveLength(2);
  });

  it("keeps the other buttons back while it is made", async () => {
    const cekirdek = new SahteCekirdek();
    await ac(cekirdek);
    let birak = () => {};
    cekirdek.bekle = new Promise((coz) => {
      birak = coz;
    });

    await bas("Şimdi yedekle");

    expect(dugme("Yedekleniyor…").disabled).toBe(true);
    expect(dugme(/^Geri yükle: /).disabled).toBe(true);
    expect(dugme("Anahtarı dışa aktar").disabled).toBe(true);
    birak();
    await waitFor(() => expect(dugme("Şimdi yedekle").disabled).toBe(false));
  });

  it("that holds a secret is not written; the places are shown and the ways out", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.yazimlar = [
      { outcome: "holds_secret", secrets: SIRLAR },
      { outcome: "written", file: "gizli.phoenix-backup" },
    ];
    await ac(cekirdek);
    await bas("Şimdi yedekle");

    const metin = (await pencere("Yedek yazılmadı")).textContent;
    for (const parca of [
      "kurulum3. olay · 20 Aralık 08:00",
      "KurallarAyar",
      "3 yer daha",
      "onu aldığın yerde yenisiyle değiştir",
      "Phoenix'teki kayıt değişmez",
    ]) {
      expect(metin).toContain(parca);
    }
    await bas("İptal");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Yazılmadı · sır taraması: 5 yerde bulgu")).toBeTruthy();
    expect(cekirdek.gonderilen("make_backup")).toHaveLength(1);

    await bas("Bulguyu gör");
    await bas("Gizleyerek yedekle");

    expect((await screen.findByRole("status")).textContent).toContain("gizli.phoenix-backup");
    expect(cekirdek.gonderilen("make_backup")[1]?.params).toEqual({ hide_secrets: true });
    expect(screen.queryByText(/^Yazılmadı/)).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("that could not be written says why", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.yazimlar = [{ outcome: "refused", problem: "unwritable" }];
    await ac(cekirdek);

    await bas("Şimdi yedekle");

    expect((await screen.findByRole("alert")).textContent).toContain("Klasöre yazılamadı");
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("a restore", () => {
  const geriAc = async () => {
    await bas(/^Geri yükle: Bugün/);
    return pencere("Geri yükle · bugün 09:00");
  };
  const onayla = () => bas("Geri yükle");

  it("shows first what it does and what comes back closed", async () => {
    const cekirdek = new SahteCekirdek();
    await ac(cekirdek);

    const metin = (await geriAc()).textContent;

    await screen.findByText("Değişecekler");
    expect(metin).toBeTruthy();
    const acik = screen.getByRole("dialog").textContent;
    for (const parca of [
      "Şu anki durumun yedeği alınır",
      "Hiçbir dosya silinmez",
      "Oturumlar3 oturum eklenir",
      "1 oturum listeden çıkar",
      "İzin ayarlarıdeğişir",
      "Aynı anda çalışan ajan2 → 4",
      "Kabuk komutlarını sormadan çalıştırmakapalı",
      "İzin veren 2 komut kuralıkapalı",
      "Phoenix 0.1.0 ile alındı, 12 oturum",
      "Phoenix yeniden başlar",
    ]) {
      expect(acik).toContain(parca);
    }
    expect(cekirdek.gonderilen("preview_backup")[0]?.params).toEqual({
      file: "phoenix-1.phoenix-backup",
      key_file: null,
    });
    expect(cekirdek.gonderilen("restore_backup")).toEqual([]);
  });

  it("is done as it was shown and starts Phoenix anew", async () => {
    const cekirdek = new SahteCekirdek();
    const kabuk = tamKabuk();
    await ac(cekirdek, kabuk);
    await geriAc();
    await screen.findByText("Değişecekler");

    await onayla();

    await waitFor(() => expect(kabuk.yenidenBaslat).toHaveBeenCalledOnce());
    expect(cekirdek.gonderilen("restore_backup").map((istek) => istek.params)).toEqual([
      {
        file: "phoenix-1.phoenix-backup",
        key_file: null,
        fingerprint: "iz-1",
        hide_secrets: false,
      },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cannot be agreed to before the backup was looked through", async () => {
    const cekirdek = new SahteCekirdek();
    await ac(cekirdek);
    cekirdek.bekle = new Promise(() => {});

    await geriAc();

    expect(screen.getByText("Yedeğin tamamı denetleniyor…")).toBeTruthy();
    expect(dugme("Geri yükle").disabled).toBe(true);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.gonderilen("restore_backup")).toEqual([]);
  });

  it("says that it waits when Phoenix did not start anew", async () => {
    const cekirdek = new SahteCekirdek();
    const kabuk = tamKabuk();
    kabuk.yenidenBaslat.mockRejectedValue(new Error("olmadı"));
    await ac(cekirdek, kabuk);
    await geriAc();
    await screen.findByText("Değişecekler");
    cekirdek.liste = { ...cekirdek.liste, restore_waits: true };

    await onayla();

    expect((await screen.findByRole("alert")).textContent).toContain("Tepsi simgesinden çık");
    expect(screen.getByRole("status").textContent).toContain("Geri yükleme hazır");
    await bas("Yeniden başlat");
    expect(kabuk.yenidenBaslat).toHaveBeenCalledTimes(2);
  });

  it("shows the new state and asks again when something changed meanwhile", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.acilislar = [
      { outcome: "ready", preview: onizleme() },
      { outcome: "ready", preview: onizleme({ fingerprint: "iz-2", added_sessions: 9 }) },
    ];
    cekirdek.donusler = [
      { outcome: "changed" },
      { outcome: "prepared", kept_as: "once.phoenix-backup" },
    ];
    const kabuk = tamKabuk();
    await ac(cekirdek, kabuk);
    await geriAc();
    await screen.findByText("Değişecekler");

    await onayla();

    expect((await screen.findByRole("alert")).textContent).toContain("bu arada değişti");
    expect(screen.getByRole("dialog").textContent).toContain("9 oturum eklenir");
    expect(kabuk.yenidenBaslat).not.toHaveBeenCalled();
    await onayla();
    expect(cekirdek.gonderilen("restore_backup")[1]?.params.fingerprint).toBe("iz-2");
  });

  it.each<[BackupRestore, RegExp]>([
    [{ outcome: "busy" }, /Bir ajan çalışıyor/],
    [{ outcome: "not_kept", problem: "unwritable" }, /yedeği alınamadı.*Klasöre yazılamadı/],
    [{ outcome: "refused", problem: "damaged" }, /Dosya bozuk/],
  ])("does nothing and says why: %j", async (cevap, metin) => {
    const cekirdek = new SahteCekirdek();
    cekirdek.donusler = [cevap];
    const kabuk = tamKabuk();
    await ac(cekirdek, kabuk);
    await geriAc();
    await screen.findByText("Değişecekler");

    await onayla();

    expect((await screen.findByRole("alert")).textContent).toMatch(metin);
    expect(kabuk.yenidenBaslat).not.toHaveBeenCalled();
  });

  it("goes on with the secrets hidden once the user has seen the places", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.donusler = [
      { outcome: "holds_secret", secrets: SIRLAR },
      { outcome: "prepared", kept_as: "once.phoenix-backup" },
    ];
    const kabuk = tamKabuk();
    await ac(cekirdek, kabuk);
    await geriAc();
    await screen.findByText("Değişecekler");

    await onayla();
    await pencere("Yedek yazılmadı");
    expect(kabuk.yenidenBaslat).not.toHaveBeenCalled();
    await bas("Gizleyerek yedekle ve geri yükle");

    await waitFor(() => expect(kabuk.yenidenBaslat).toHaveBeenCalledOnce());
    expect(cekirdek.gonderilen("restore_backup")[1]?.params).toMatchObject({
      fingerprint: "iz-1",
      hide_secrets: true,
    });
  });

  it("asks for the key's file where another computer made the backup", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.liste.backups = [yedek({ state: "other_key", sessions: null })];
    cekirdek.acilislar = [
      { outcome: "refused", problem: "not_a_key_file" },
      { outcome: "ready", preview: onizleme() },
    ];
    const kabuk = tamKabuk();
    await ac(cekirdek, kabuk);
    await geriAc();

    expect(cekirdek.gonderilen("preview_backup")).toEqual([]);
    expect(dugme("Geri yükle").disabled).toBe(true);
    await bas("Anahtar dosyasını seç");
    expect((await screen.findByRole("alert")).textContent).toContain("bir Phoenix anahtarı değil");
    await bas("Anahtar dosyasını seç");
    await screen.findByText("Değişecekler");
    await onayla();

    await waitFor(() => expect(kabuk.yenidenBaslat).toHaveBeenCalledOnce());
    const anahtar = "E:\\kasa\\a.phoenix-key";
    expect(cekirdek.gonderilen("preview_backup").map((i) => i.params.key_file)).toEqual([
      anahtar,
      anahtar,
    ]);
    expect(cekirdek.gonderilen("restore_backup")[0]?.params.key_file).toBe(anahtar);
  });

  it("does not ask for another key when the file itself is broken", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.acilislar = [{ outcome: "refused", problem: "damaged" }];
    await ac(cekirdek);
    await geriAc();

    expect((await screen.findByRole("alert")).textContent).toContain("sonradan değiştirilmiş");
    expect(screen.queryByRole("button", { name: "Anahtar dosyasını seç" })).toBeNull();
    expect(dugme("Geri yükle").disabled).toBe(true);
  });
});

describe("the key", () => {
  it("is written only after the warning, into a folder the user picks", async () => {
    const cekirdek = new SahteCekirdek();
    const kabuk = tamKabuk();
    await ac(cekirdek, kabuk);

    await bas("Anahtarı dışa aktar");

    const metin = (await pencere("Anahtarı dışa aktar")).textContent;
    expect(metin).toContain("ele geçiren herkes bütün oturumlarını okuyabilir");
    expect(kabuk.klasorSec).not.toHaveBeenCalled();
    cekirdek.liste = { ...cekirdek.liste, key_exported_at_ms: an(22, 14) };
    await bas("Klasör seç ve yaz");

    expect((await screen.findByRole("status")).textContent).toBe(
      "Anahtar yazıldı: phoenix.phoenix-key",
    );
    expect(cekirdek.gonderilen("export_backup_key").map((istek) => istek.params)).toEqual([
      { folder: "E:\\kasa" },
    ]);
    expect(screen.getByText(/Son dışa aktarma: bugün 14:00\./)).toBeTruthy();
  });

  it("is not written when the user turns back", async () => {
    const cekirdek = new SahteCekirdek();
    const kabuk = tamKabuk();
    kabuk.klasorSec.mockResolvedValue(null);
    await ac(cekirdek, kabuk);

    await bas("Anahtarı dışa aktar");
    await bas("Klasör seç ve yaz");
    await bas("İptal");

    expect(cekirdek.gonderilen("export_backup_key")).toEqual([]);
  });

  it.each([
    ["holds_backups", /yedekler var/],
    ["project", /Ajanlar bu projede/],
  ] as const)("is refused with the reason: %s", async (problem, metin) => {
    const cekirdek = new SahteCekirdek();
    cekirdek.anahtar = { outcome: "refused", problem };
    await ac(cekirdek);

    await bas("Anahtarı dışa aktar");
    await bas("Klasör seç ve yaz");

    expect((await screen.findByRole("alert")).textContent).toMatch(metin);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

const KAPANANLAR: BackupClosed[] = [
  { kind: "shell_commands" },
  { kind: "file_changes" },
  { kind: "codex" },
  { kind: "allow_rules", count: 1 },
  { kind: "keeping_answers" },
  { kind: "secret_files" },
  { kind: "spoken_harm" },
  { kind: "kept_answers", count: 2 },
  { kind: "agent_permissions", count: 1 },
  { kind: "role_limits", count: 1 },
  { kind: "vault_for_agents" },
  { kind: "memory_for_agents" },
  { kind: "memories", count: 2 },
  { kind: "rooms", count: 1 },
  { kind: "moving_chats" },
  { kind: "skill_suggestions" },
  { kind: "local_models" },
  { kind: "model_routing" },
  { kind: "mcp_servers", count: 2 },
  { kind: "unknown", count: 3 },
];

it("does not call a backup clean that nobody looked through", async () => {
  const cekirdek = new SahteCekirdek();
  cekirdek.liste = {
    ...cekirdek.liste,
    backups: [yedek({ scanned: false, encrypted: false })],
  };
  await ac(cekirdek);

  expect(screen.getByText("taranmadı").className).toContain("yed-uyarili");
  expect(screen.getByText(/^Sır taraması kapalıyken alındı · şifresiz/)).toBeTruthy();
  expect(screen.queryByText("temiz")).toBeNull();
});

it("scans and locks the backups until the user turns that off, each for itself", async () => {
  const cekirdek = new SahteCekirdek();
  await ac(cekirdek);
  const secenek = (name: string) => screen.getByRole("switch", { name });
  expect(secenek("Sır taraması").ariaChecked).toBe("true");
  expect(secenek("Şifreleme").ariaChecked).toBe("true");
  expect(screen.queryByText("Gevşetildi")).toBeNull();

  await userEvent.click(secenek("Şifreleme"));
  await waitFor(() => expect(secenek("Şifreleme").ariaChecked).toBe("false"));
  await userEvent.click(secenek("Sır taraması"));
  await waitFor(() => expect(screen.getAllByText("Gevşetildi")).toHaveLength(2));

  expect(cekirdek.gonderilen("set_backup_care").map(({ params }) => params.care)).toEqual([
    { keeps_secrets: false, unencrypted: true },
    { keeps_secrets: true, unencrypted: true },
  ]);
});

it.each(DILLER)("has a line for each thing that comes back closed in %s", async (dil) => {
  const cekirdek = new SahteCekirdek();
  cekirdek.acilislar = [{ outcome: "ready", preview: onizleme({ closed: KAPANANLAR }) }];
  const { container } = render(
    <DilBaglami value={dil}>
      <CanliYedek cekirdek={cekirdek} kabuk={tamKabuk()} simdi={() => SIMDI} />
    </DilBaglami>,
  );
  await waitFor(() => expect(container.querySelector("li button")).toBeTruthy());
  await userEvent.click(container.querySelector("li button") as HTMLElement);

  await waitFor(() =>
    expect(container.querySelectorAll(".yed-uyarili")).toHaveLength(KAPANANLAR.length),
  );
  const adlar = [...container.querySelectorAll(".yed-uyarili")].map(
    (isaret) => isaret.parentElement?.firstElementChild?.textContent,
  );
  expect(new Set(adlar).size).toBe(KAPANANLAR.length);
  expect(adlar.every((ad) => ad && !ad.includes("undefined"))).toBe(true);
});

describe("a repository on the network", () => {
  const ADRES = "https://github.com/ben/yedek.git";
  const alan = () => screen.getByRole("textbox", { name: "Depo adresi" });
  const anahtar = () => screen.getByRole("switch", { name: "Uzak depoya gönder" });

  it("is written down first, and nothing goes there until it is switched on", async () => {
    const cekirdek = new SahteCekirdek();
    await ac(cekirdek);
    expect(anahtar().hasAttribute("disabled")).toBe(true);

    await userEvent.type(alan(), ` ${ADRES}{Enter}`);
    await waitFor(() => expect(anahtar().hasAttribute("disabled")).toBe(false));
    await userEvent.click(screen.getByRole("button", { name: "Şimdi yedekle" }));
    await screen.findByText(/^Yedek yazıldı:/);
    expect(cekirdek.gonderilen("send_backup")).toEqual([]);

    await userEvent.click(anahtar());
    await waitFor(() => expect(anahtar().ariaChecked).toBe("true"));
    await userEvent.click(screen.getByRole("button", { name: "Şimdi yedekle" }));

    expect(await screen.findByText(/depoya gönderildi: phoenix-backup\/yeni/)).toBeTruthy();
    expect(cekirdek.gonderilen("set_backup_remote").map(({ params }) => params)).toEqual([
      { address: ADRES, on: false },
      { address: ADRES, on: true },
    ]);
    expect(cekirdek.gonderilen("send_backup").map(({ params }) => params.file)).toEqual([
      "yeni.phoenix-backup",
    ]);
  });

  it("says why an address is not taken and keeps what was written", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.adresSorunu = "holds_sign_in";
    await ac(cekirdek);

    await userEvent.type(alan(), "https://ben:x@ornek.example/a{Enter}");

    expect((await screen.findByRole("alert")).textContent).toContain("Adreste kullanıcı adı");
    expect((alan() as HTMLInputElement).value).toBe("https://ben:x@ornek.example/a");
  });

  it("says that the backup is there although it was not sent", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.liste = {
      ...cekirdek.liste,
      remote: { address: ADRES, on: true, sent_at_ms: null },
    };
    cekirdek.gonderim = { outcome: "refused", problem: "not_taken" };
    await ac(cekirdek);

    await userEvent.click(screen.getByRole("button", { name: "Şimdi yedekle" }));

    const uyari = await screen.findByRole("alert");
    expect(uyari.textContent).toContain("Yedek yazıldı ama depoya gönderilmedi");
    expect(uyari.textContent).toContain("Depo yanıt vermedi");
  });
});
