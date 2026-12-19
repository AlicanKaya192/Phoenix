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
});
