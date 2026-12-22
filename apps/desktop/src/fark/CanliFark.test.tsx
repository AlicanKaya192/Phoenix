import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { ChangedFile } from "../protokol/uretilen/ChangedFile";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { CanliFark } from "./CanliFark";
import type { Degisiklikler } from "./useDegisiklikler";
import type { FarkYorumu } from "./yorum";

const SIMDI = new Date(2026, 11, 22, 14, 56);

function dosya(path: string, ustune: Partial<ChangedFile> = {}): ChangedFile {
  return {
    path,
    old_path: null,
    kind: "modified",
    added: 1,
    removed: 1,
    binary: false,
    hidden: false,
    ...ustune,
  };
}

function hazir(...files: ChangedFile[]): Degisiklikler {
  return {
    durum: "hazir",
    proje: { root: "C:/kod", branch: "main", base: null, ahead: null, behind: null, files },
  };
}

/** Answers with one removed and one added line that say the file's name. */
function cekirdek() {
  return {
    istek: vi.fn(async (istek: Request): Promise<ResponseBody> => {
      if (istek.method !== "file_difference") {
        throw new Error(istek.method);
      }
      const { path } = istek.params;
      return {
        type: "file_difference",
        difference: {
          file: dosya(path),
          truncated: false,
          hunks: [
            {
              old_start: 1,
              old_count: 1,
              new_start: 1,
              new_count: 1,
              heading: "",
              lines: [
                { old_line: 88, new_line: null, kind: "removed", text: `eski ${path}` },
                { old_line: null, new_line: 88, kind: "added", text: `yeni ${path}` },
              ],
            },
          ],
        },
      };
    }),
  };
}

interface DenemeProps {
  istemci: ReturnType<typeof cekirdek>;
  degisiklikler: Degisiklikler;
  onGonder?: (mesaj: string) => Promise<void>;
}

/** Keeps the comments as the app does. */
function Deneme({ istemci, ...gerisi }: DenemeProps) {
  const [yorumlar, setYorumlar] = useState<readonly FarkYorumu[]>([]);
  return (
    <CanliFark
      cekirdek={istemci}
      klasor="C:/kod"
      ajan="codex"
      yorumlar={yorumlar}
      onYorumlar={setYorumlar}
      simdi={() => SIMDI}
      {...gerisi}
    />
  );
}

function ciz(degisiklikler: Degisiklikler, onGonder?: (mesaj: string) => Promise<void>) {
  const istemci = cekirdek();
  render(<Deneme istemci={istemci} degisiklikler={degisiklikler} onGonder={onGonder} />);
  return istemci;
}

const satir = (ad: string) => screen.findByRole("button", { name: ad });

async function yorumYaz(satirAdi: string, metin: string): Promise<void> {
  await userEvent.click(await satir(satirAdi));
  await userEvent.type(screen.getByRole("textbox", { name: "Bu satıra yorum yaz" }), metin);
  await userEvent.click(screen.getByRole("button", { name: "Yorumu ekle" }));
}

describe("CanliFark", () => {
  it("shows the first file, and another one when its tab is chosen", async () => {
    ciz(hazir(dosya("a.py"), dosya("b.py")));

    expect(await screen.findByText("yeni a.py")).toBeTruthy();
    expect(screen.getByText("2 dosya · +2 −2")).toBeTruthy();
    await userEvent.click(screen.getByRole("tab", { name: /b\.py/ }));

    expect(await screen.findByText("yeni b.py")).toBeTruthy();
    expect(screen.queryByText("yeni a.py")).toBeNull();
  });

  it("opens with a file that has lines to show", async () => {
    ciz(hazir(dosya(".env", { hidden: true }), dosya("b.py")));
    expect(await screen.findByText("yeni b.py")).toBeTruthy();
  });

  it("never asks for what a key file holds", async () => {
    const istemci = ciz(hazir(dosya(".env", { hidden: true })));

    expect(screen.getByText(/içeriği gösterilmez/)).toBeTruthy();
    expect(istemci.istek).not.toHaveBeenCalled();
  });

  it.each([
    [{ durum: "depoYok" }, /git deposu değil/],
    [{ durum: "okunamadi" }, /okunamadı/],
    [hazir(), /değişen dosya yok/],
  ] as const)("says why there is nothing to show (%#)", (degisiklikler, metin) => {
    ciz(degisiklikler);
    expect(screen.getByText(metin)).toBeTruthy();
  });

  it("sends the user's comments with their places, and nothing of the difference", async () => {
    const onGonder = vi.fn(async () => {});
    ciz(hazir(dosya("a.py"), dosya("b.py")), onGonder);
    const gonder = () => screen.getByRole("button", { name: "Yorumları Codex'e gönder" });
    expect(await satir("88. satıra yorum yaz")).toBeTruthy();
    expect(gonder()).toHaveProperty("disabled", true);

    await yorumYaz("88. satıra yorum yaz", "son değeri kullan");
    await yorumYaz("Silinen 88. satıra yorum yaz", "bu niye gitti?");
    await userEvent.click(screen.getByRole("tab", { name: /b\.py/ }));
    await screen.findByText("yeni b.py");
    // The comments belong to the other file.
    expect(screen.queryByText("son değeri kullan")).toBeNull();
    expect(screen.getByText("2 yorum")).toBeTruthy();
    await userEvent.click(gonder());

    expect(onGonder).toHaveBeenCalledExactlyOnceWith(
      [
        "Kullanıcı yorumu (değişen satırlara):",
        '"a.py", 88. satır:\nson değeri kullan',
        '"a.py", silinen 88. satır:\nbu niye gitti?',
      ].join("\n\n"),
    );
  });

  it("changes and deletes a comment", async () => {
    ciz(hazir(dosya("a.py")), async () => {});
    await yorumYaz("88. satıra yorum yaz", "ilk");

    await userEvent.click(screen.getByRole("button", { name: "Düzenle" }));
    const alan = screen.getByRole("textbox", { name: "Bu satıra yorum yaz" });
    expect(alan).toHaveProperty("value", "ilk");
    await userEvent.type(alan, " hâli");
    fireEvent.keyDown(alan, { key: "Enter", ctrlKey: true });
    expect(await screen.findByText("ilk hâli")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Sil" }));
    expect(screen.queryByText("ilk hâli")).toBeNull();
    expect(screen.getByText("Yorum yok")).toBeTruthy();
  });

  it("keeps the comments when they could not be sent", async () => {
    ciz(hazir(dosya("a.py")), async () => {
      throw new Error("gone");
    });
    await yorumYaz("88. satıra yorum yaz", "kalsın");
    await userEvent.click(screen.getByRole("button", { name: /gönder/ }));

    const uyari = await screen.findByRole("alert");
    expect(within(uyari).getByText(/gönderilemedi/)).toBeTruthy();
    expect(screen.getByText("kalsın")).toBeTruthy();
  });

  it("only shows the lines of a session that cannot be written to", async () => {
    ciz(hazir(dosya("a.py")));

    await waitFor(() => expect(screen.getByText("yeni a.py")).toBeTruthy());
    expect(screen.queryByRole("button", { name: /yorum yaz|gönder/ })).toBeNull();
  });
});
