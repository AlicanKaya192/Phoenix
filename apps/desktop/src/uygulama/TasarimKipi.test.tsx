import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TasarimKipi } from "./TasarimKipi";

function gorunur(...metinler: string[]): void {
  for (const metin of metinler) {
    expect(screen.getAllByText(metin).length, metin).toBeGreaterThan(0);
  }
}

describe("TasarimKipi", () => {
  it("draws the chat screen with the design's sample data", () => {
    render(<TasarimKipi ekran="sohbet" />);

    gorunur(
      "Geri tuşu derse dönerken konumu kaybediyor",
      "fix/derse-don-konumu",
      "Sabitlenenler",
      "Bugün",
      "Dün",
      "Önceki 7 gün",
      "3 araç kullandı",
      "· 1'i gizli",
      "· 4 sn",
      "Codex bir komut çalıştırmak istiyor",
      "telefona da gitti",
      "Evet, bir kez",
      "Evet, bu oturumda pytest için sorma",
      "Hayır, Codex'e ne yapacağını söyle",
      "41%",
      "Claude Opus 5.5",
      "Odyssey · izin: her seferinde sor · Ctrl Enter gönderir",
    );
    expect(screen.getByTitle("Bağlam: 82k / 200k")).toBeTruthy();
  });

  it("draws the first-run screen with no project and no sessions", () => {
    render(<TasarimKipi ekran="ilk-acilis" />);

    gorunur(
      "Henüz oturum yok",
      "Proje seçilmedi",
      "Bağlı ajanlar",
      "Giriş için terminali aç",
      "Proje klasörü",
      "Proje seçilmedi · izin: her seferinde sor · Ctrl Enter gönderir",
    );
    expect(screen.getAllByText("Klasör seç")).toHaveLength(2);
    expect(screen.queryByText("Kontrol odası")).toBeNull();
  });

  it("draws the four agent state cards", () => {
    render(<TasarimKipi ekran="ajan-durumlari" />);

    gorunur(
      "Codex CLI bu bilgisayarda bulunamadı",
      "Claude Code'a giriş yapılmamış",
      "Codex CLI sürümü desteklenmiyor",
      "Oturum başlatılmadı",
      "0.118.4",
      "0.130.0",
      "Codex sürümü tanınmıyor",
      "0.141.0 · denenen 0.136.2",
      "gpt-5-codex · uyarıyla çalışıyor",
    );
  });

  it("draws the import dialog over the chat screen with the design's sample", () => {
    render(<TasarimKipi ekran="ice-aktarma" />);

    gorunur(
      "Claude Code oturumlarını listele",
      "Ders listesinde arama kutusu",
      "~/code/odyssey-web",
      "Bugün 11:20",
      "Dün 18:05",
      "15 Ara",
      "listede",
      "2 seçili",
      "Oturumlar kopyalanmaz; yerinde ve yalnızca okunur.",
      "Listeye ekle",
    );
  });

  it("draws the queue, the goal and a side question", () => {
    render(<TasarimKipi ekran="kuyruk" />);

    gorunur(
      "Hedef",
      "Derse dönünce oynatıcı kaldığı satırdan sürsün; testler geçmeden birleştirme yok.",
      "2 araç kullandı",
      "· 38 sn",
      "yan soru",
      "ana işi bölmeden soruldu",
      "kaydirma alanı neden None gelebiliyor?",
      "gpt-5-codex · test çalışıyor",
      "Sırada 2 mesaj",
      "Testler geçince farkı İnceleyici'ye gönder",
      "CHANGELOG.md'ye 2.1.1 için tek satır ekle",
      "Tur bitince sırayla gider",
      "Kuyruğa al",
      "Araya sok",
      "Kes ve yeniden başlat",
      "Odyssey · tur sürüyor · Ctrl Enter kuyruğa alır",
    );
    expect(screen.getByRole("textbox", { name: "Mesaj" }).getAttribute("placeholder")).toBe(
      "Yazdığın mesaj kuyruğa girer",
    );
  });

  it("draws the destructive command, the loop warning and the sleep indicator", () => {
    render(<TasarimKipi ekran="uyarilar" />);

    gorunur(
      "Uyku engelleniyor",
      "ajan çalışırken bilgisayar uyumaz",
      "Dalı origin/main ile eşitle, sonra testleri yeniden çalıştır.",
      "Yıkıcı komut",
      "git reset --hard origin/main",
      "Kaydedilmemiş değişiklikler geri gelmez.",
      "Yıkıcı komutlar her seferinde sorulur",
      "Codex aynı komutu 3 kez çalıştırdı",
      "pytest tests/test_geri_tusu.py -q",
      "test_kaydirma_yok",
      "Devam etsin",
      "Durdur",
    );
  });

  it("draws a question, a request for a value and a composer with attachments", () => {
    render(<TasarimKipi ekran="soru-sir" />);

    gorunur(
      "Oynatıcının uçtan uca testini de çalıştır.",
      "Uygulayıcı",
      "gpt-5-codex · soru soruyor",
      "gpt-5-codex · komut hazırlıyor",
      "Uygulayıcı soruyor",
      "Codex · soru aracı",
      "Kayıtta kaydırma değeri yoksa oynatıcı nereye dönsün?",
      "Adımın başına",
      "Son okunan satıra",
      "Dersin başına",
      "Başka bir şey yaz",
      "Uygulayıcı bir değer istiyor",
      "npm run e2e",
      "ODYSSEY_E2E_TOKEN",
      "Değer sohbete ve kayda yazılmaz; yalnızca bu komutun sürecine verilir.",
      "hata-kaydi.txt",
      "4,8 KB",
      "Odyssey · izin: her seferinde sor · Ctrl Enter gönderir",
    );
    expect(screen.getAllByRole("group", { name: "Uygulayıcı soruyor" })).toHaveLength(1);
    expect(
      screen
        .getAllByRole("button")
        .filter((dugme) => dugme.className.startsWith("opt"))
        .map((dugme) => dugme.className),
    ).toEqual(["opt sel", "opt", "opt", "opt"]);
    // The design draws the field filled in, fourteen marks long.
    const alan = screen.getByLabelText("ODYSSEY_E2E_TOKEN") as HTMLInputElement;
    expect(alan.type).toBe("password");
    expect(alan.value).toHaveLength(14);
    expect((screen.getByRole("button", { name: "Ver" }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Verme" })).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Mesaj" }) as HTMLTextAreaElement).value).toBe(
      "Ekran görüntüsündeki hatayı da incele",
    );
    expect(screen.getAllByRole("button", { name: "Eki kaldır" })).toHaveLength(2);
  });
});
