import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Ayarlar } from "../ayarlar/Ayarlar";
import { DilBaglami } from "../dil/dil";
import { IstekHatasi } from "../protokol/istemci";
import type { LibraryEntry } from "../protokol/uretilen/LibraryEntry";
import type { LibraryListing } from "../protokol/uretilen/LibraryListing";
import type { LibraryPreview } from "../protokol/uretilen/LibraryPreview";
import type { LibraryProblem } from "../protokol/uretilen/LibraryProblem";
import type { LibrarySave } from "../protokol/uretilen/LibrarySave";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { CanliBeceriler } from "./CanliBeceriler";

function dosya(ek: Partial<LibraryEntry> & Pick<LibraryEntry, "id" | "name">): LibraryEntry {
  return {
    kind: "skill",
    agents: ["claude"],
    own: false,
    project: null,
    description: "",
    path: `C:/ev/.claude/skills/${ek.name}/SKILL.md`,
    problem: null,
    ...ek,
  };
}

const TEMIZ = dosya({ id: "1", name: "temiz-kod", description: "Kod yazarken uyulacak kurallar" });
const PROJENIN = dosya({
  id: "2",
  name: "temiz-kod",
  project: "C:/kod/odyssey",
  path: "C:/kod/odyssey/.claude/skills/temiz-kod/SKILL.md",
});
const CODEX = dosya({
  id: "3",
  name: "inceleme",
  agents: ["codex"],
  path: "C:/ev/.codex/skills/inceleme/SKILL.md",
});
const KOMUT = dosya({
  id: "4",
  name: "yayinla",
  kind: "command",
  path: "C:/ev/.claude/commands/yayinla.md",
});

/** A core with one file in memory; it records what it is asked. */
class SahteKutuphane {
  readonly istekler: Request[] = [];
  liste: LibraryListing = {
    folders: [
      {
        path: "C:/ev/.claude/skills",
        agents: ["claude"],
        own: false,
        kind: "skill",
        entries: 1,
        problem: null,
      },
    ],
    entries: [TEMIZ, PROJENIN, CODEX, KOMUT],
    ready: [],
    shortened: false,
    looked_at_ms: Date.now(),
  };
  metin = "bir\niki";
  surum = 1;
  saltOkunur = false;
  kapali: LibraryProblem | null = null;
  sirSatiri: number | null = null;
  eksik = 0;
  /** What the next one answers instead. */
  onizleme: LibraryPreview | null = null;
  kayit: LibrarySave | null = null;
  duser = false;

  gonderilen<Y extends Request["method"]>(yontem: Y): Extract<Request, { method: Y }>[] {
    return this.istekler.filter(
      (istek): istek is Extract<Request, { method: Y }> => istek.method === yontem,
    );
  }

  /** Another program writes the file. */
  disaridanYaz(metin: string): void {
    this.metin = metin;
    this.surum += 1;
  }

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    if (this.duser) {
      throw new IstekHatasi({ code: "internal", message: "the core fell", agent_state: null });
    }
    switch (istek.method) {
      case "list_library":
        return { type: "library", listing: this.liste };
      case "open_library_file":
        return {
          type: "library_file",
          opening: this.kapali
            ? { outcome: "closed", problem: this.kapali }
            : {
                outcome: "opened",
                text: this.metin,
                version: String(this.surum),
                read_only: this.saltOkunur,
              },
        };
      case "preview_library_file":
        return { type: "library_preview", preview: this.#onizle(istek.params) };
      case "save_library_file":
        return { type: "library_save", save: this.#kaydet(istek.params) };
      default:
        return { type: "accepted" };
    }
  };

  #onizle({ text, version }: { text: string; version: string }): LibraryPreview {
    if (this.onizleme) {
      return this.onizleme;
    }
    if (version !== String(this.surum)) {
      return { outcome: "changed" };
    }
    const satir = (metin: string, kind: "added" | "removed") => ({
      old_line: kind === "removed" ? 1 : null,
      new_line: kind === "added" ? 1 : null,
      kind,
      text: metin,
    });
    return {
      outcome: "ready",
      hunks: [
        {
          old_start: 1,
          old_count: 1,
          new_start: 1,
          new_count: 1,
          heading: "",
          lines: [satir(this.metin, "removed"), satir(text, "added")],
        },
      ],
      added: 1,
      removed: 1,
      left_out: this.eksik,
      secret_line: this.sirSatiri,
      fingerprint: `${version}|${text}`,
    };
  }

  #kaydet(istek: { text: string; version: string; fingerprint: string }): LibrarySave {
    if (this.kayit) {
      return this.kayit;
    }
    if (istek.version !== String(this.surum)) {
      return { outcome: "changed" };
    }
    if (istek.fingerprint !== `${istek.version}|${istek.text}`) {
      return { outcome: "not_shown" };
    }
    this.disaridanYaz(istek.text);
    return { outcome: "saved", version: String(this.surum), kept_at: "C:/veri/eski.md" };
  }
}

const dugme = (ad: string | RegExp) => screen.findByRole<HTMLButtonElement>("button", { name: ad });
const alan = () => screen.findByRole<HTMLTextAreaElement>("textbox", { name: /metni$/ });

async function satirlar(ad: "Beceriler" | "Komutlar"): Promise<HTMLElement[]> {
  return within(await screen.findByRole("list", { name: ad })).getAllByRole("listitem");
}

/** Opens the user's own skill and writes `metin` in its place. */
async function yaz(metin: string): Promise<void> {
  const satir = (await satirlar("Beceriler"))[0];
  await userEvent.click(within(satir as HTMLElement).getByRole("button"));
  await userEvent.clear(await alan());
  await userEvent.type(await alan(), metin);
}

const ayarlar = (kutuphane: SahteKutuphane, onKapat = () => {}) => (
  <Ayarlar
    cekirdek={kutuphane}
    kabuk={{
      acilistaBaslat: async () => false,
      acilistaBaslatAyarla: async () => {},
      tanilamaKaydet: async () => true,
    }}
    ajanRaporlari={[]}
    kotalar={new Map()}
    onYenidenTara={() => {}}
    onGiris={() => {}}
    onSayfaAc={() => {}}
    tema="phoenix"
    onTema={() => {}}
    onKapat={onKapat}
  />
);

/** The settings in a window that leaves them. */
function Pencere({ kutuphane }: { kutuphane: SahteKutuphane }) {
  const [acik, setAcik] = useState(true);
  return acik ? ayarlar(kutuphane, () => setAcik(false)) : <p>kapandı</p>;
}

describe("the list of commands and skills", () => {
  it("looks at the folders once when it opens and again only when asked", async () => {
    const kutuphane = new SahteKutuphane();
    const { rerender } = render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await satirlar("Beceriler");
    rerender(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await userEvent.click(await dugme("Komutlar"));
    expect(kutuphane.istekler).toEqual([{ method: "list_library" }]);

    await userEvent.click(await dugme("Yeniden tara"));
    await waitFor(() => expect(kutuphane.gonderilen("list_library")).toHaveLength(2));
    expect(kutuphane.istekler).toHaveLength(2);
  });

  it("does not look again because the language changed", async () => {
    const kutuphane = new SahteKutuphane();
    const sayfa = (dil: "tr" | "en") => (
      <DilBaglami value={dil}>
        <CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />
      </DilBaglami>
    );
    const { rerender } = render(sayfa("tr"));
    await satirlar("Beceriler");
    rerender(sayfa("en"));
    await dugme("Scan again");

    expect(kutuphane.gonderilen("list_library")).toHaveLength(1);
  });

  it("is not looked for while another settings page is open", async () => {
    const kutuphane = new SahteKutuphane();
    render(ayarlar(kutuphane));
    await userEvent.click(await dugme("Görünüm"));
    await userEvent.click(await dugme("Hakkında"));
    expect(kutuphane.gonderilen("list_library")).toEqual([]);

    await userEvent.click(await dugme("Komutlar ve beceriler"));
    expect(await satirlar("Beceriler")).toHaveLength(3);
    expect(kutuphane.gonderilen("list_library")).toHaveLength(1);
  });

  it("says of every file whose it is, for whom and where", async () => {
    render(<CanliBeceriler cekirdek={new SahteKutuphane()} onSayfaAc={() => {}} />);
    const [ilk, projenin, codex] = await satirlar("Beceriler");

    expect(ilk?.textContent).toContain("temiz-kod");
    expect(ilk?.textContent).toContain("Kod yazarken uyulacak kurallar");
    expect(ilk?.textContent).toContain("C:/ev/.claude/skills/temiz-kod/SKILL.md");
    expect(ilk?.textContent).toContain("Claude CodeKullanıcı");
    // The same name once more, for one project.
    expect(projenin?.textContent).toContain("temiz-kod");
    expect(projenin?.textContent).toContain("Claude Codeodyssey");
    expect(codex?.textContent).toContain("CodexKullanıcı");
    expect(screen.getByText("1 komut · 3 beceri")).toBeTruthy();

    await userEvent.click(await dugme("Komutlar"));
    expect(await satirlar("Komutlar")).toHaveLength(1);
  });

  it("finds a file by its name, description or path", async () => {
    render(<CanliBeceriler cekirdek={new SahteKutuphane()} onSayfaAc={() => {}} />);
    await satirlar("Beceriler");
    const ara = screen.getByRole("searchbox", { name: "Komut ve becerilerde ara" });
    for (const [aranan, sayi] of [
      ["KURALLAR kod", 1],
      ["odyssey", 1],
      ["temiz", 2],
    ] as const) {
      await userEvent.clear(ara);
      await userEvent.type(ara, aranan);
      expect(await satirlar("Beceriler"), aranan).toHaveLength(sayi);
    }
    await userEvent.clear(ara);
    await userEvent.type(ara, "yok böyle");
    expect(screen.getByText("“yok böyle” ile eşleşen yok.")).toBeTruthy();
  });

  it("draws what a file says as text, never as markup", async () => {
    const kutuphane = new SahteKutuphane();
    const html = '<img src="https://example.com/x.png" onerror="alert(1)"> [bağ](https://a.b)';
    kutuphane.liste.entries = [{ ...TEMIZ, name: "<b>ad</b>", description: html }];
    const { container } = render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);

    expect((await satirlar("Beceriler"))[0]?.textContent).toContain(html);
    expect(container.querySelectorAll("img, a, script")).toHaveLength(0);
  });

  it("names a file it cannot open, says why and does not offer it", async () => {
    const kutuphane = new SahteKutuphane();
    kutuphane.liste.entries = [{ ...TEMIZ, problem: "link" }];
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    const [satir] = await satirlar("Beceriler");

    expect(satir?.textContent).toContain("Phoenix bağlantıları izlemez");
    expect(within(satir as HTMLElement).queryByRole("button")).toBeNull();
  });

  it("says when the list is cut, a folder cannot be read or there is nothing", async () => {
    const kutuphane = new SahteKutuphane();
    kutuphane.liste = {
      folders: [
        {
          path: "C:/ev/.claude/skills",
          agents: ["claude"],
          own: false,
          kind: "skill",
          entries: 0,
          problem: "unreadable",
        },
      ],
      entries: [],
      ready: [],
      shortened: true,
      looked_at_ms: Date.now(),
    };
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);

    expect(await screen.findByText("Komut ya da beceri bulunamadı")).toBeTruthy();
    expect(screen.getByText(/^Liste kısaltıldı/)).toBeTruthy();
    expect(screen.getByText(/^Okunamıyor\./)).toBeTruthy();
  });

  it("shows the commands first when there are no skills", async () => {
    const kutuphane = new SahteKutuphane();
    kutuphane.liste.entries = [KOMUT];
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    expect(await satirlar("Komutlar")).toHaveLength(1);

    await userEvent.click(await dugme("Beceriler"));
    expect(screen.getByText("Hiç beceri yok.")).toBeTruthy();
  });

  it("can be tried again when the core did not answer", async () => {
    const kutuphane = new SahteKutuphane();
    kutuphane.duser = true;
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);

    expect((await screen.findByRole("alert")).textContent).toContain("Klasörlere bakılamadı");
    kutuphane.duser = false;
    await userEvent.click(await dugme("Yeniden tara"));
    expect(await satirlar("Beceriler")).toHaveLength(3);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("offers no way to delete a file of a program or to bring one in there", async () => {
    render(<CanliBeceriler cekirdek={new SahteKutuphane()} onSayfaAc={() => {}} />);
    await satirlar("Beceriler");
    const liste = screen.getAllByRole("button").map((oge) => oge.textContent ?? "");
    await yaz("x");
    const duzenleme = screen.getAllByRole("button").map((oge) => oge.textContent ?? "");

    // A copy goes to Phoenix; the file itself stays as it is.
    const hepsi = [...liste, ...duzenleme].filter((ad) => ad !== "Phoenix'e ekle");
    for (const ad of hepsi) {
      expect(ad).not.toMatch(/\bsil|kaldır|indir|içe aktar|yükle|ekle/i);
    }
  });
});

describe("changing a file", () => {
  it("shows the difference first and writes exactly that", async () => {
    const kutuphane = new SahteKutuphane();
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await yaz("yeni");
    expect(screen.queryByRole("button", { name: "Kaydet" })).toBeNull();

    await userEvent.click(await dugme("Farkı gör"));
    const fark = await screen.findByRole("region", { name: "Kaydetmeden önce fark" });
    expect(fark.textContent).toContain("+yeni");
    expect(kutuphane.gonderilen("save_library_file")).toEqual([]);

    await userEvent.click(await dugme("Kaydet"));
    expect((await screen.findByRole("status")).textContent).toBe(
      "Kaydedildi. Eski hâli burada duruyor: C:/veri/eski.md",
    );
    expect(kutuphane.gonderilen("save_library_file")[0]?.params).toEqual({
      id: "1",
      text: "yeni",
      version: "1",
      fingerprint: "1|yeni",
    });
    expect(kutuphane.metin).toBe("yeni");
    expect((await dugme("Farkı gör")).disabled).toBe(true);
  });

  it("asks for the difference again once the text is another one", async () => {
    render(<CanliBeceriler cekirdek={new SahteKutuphane()} onSayfaAc={() => {}} />);
    await yaz("yeni");
    await userEvent.click(await dugme("Farkı gör"));
    await dugme("Kaydet");

    await userEvent.type(await alan(), "!");

    expect(screen.queryByRole("button", { name: "Kaydet" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Kaydetmeden önce fark" })).toBeNull();
  });

  it.each(["before the difference", "after it"])(
    "keeps the user's text when the file changed on disk %s",
    async (ne) => {
      const kutuphane = new SahteKutuphane();
      render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
      await yaz("benim");
      if (ne === "after it") {
        await userEvent.click(await dugme("Farkı gör"));
        await dugme("Kaydet");
      }
      kutuphane.disaridanYaz("onun");
      await userEvent.click(await dugme(ne === "after it" ? "Kaydet" : "Farkı gör"));

      expect((await screen.findByRole("alert")).textContent).toContain("diskte değişti");
      expect((await alan()).value).toBe("benim");
      expect(kutuphane.metin).toBe("onun");

      await userEvent.click(await dugme("Yeni hâliyle karşılaştır"));
      const fark = await screen.findByRole("region", { name: "Kaydetmeden önce fark" });
      expect(fark.textContent).toContain("-onun");
      expect((await alan()).value).toBe("benim");
      await userEvent.click(await dugme("Kaydet"));
      await waitFor(() => expect(kutuphane.metin).toBe("benim"));
    },
  );

  it("warns of a secret and of lines it does not show, and leaves the choice to the user", async () => {
    const kutuphane = new SahteKutuphane();
    kutuphane.sirSatiri = 3;
    kutuphane.eksik = 12;
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await yaz("yeni");
    await userEvent.click(await dugme("Farkı gör"));

    expect((await screen.findByRole("alert")).textContent).toMatch(/^3\. satırda anahtar/);
    expect(screen.getByText("Farkın 12 satırı gösterilmiyor.")).toBeTruthy();
    expect((await dugme("Kaydet")).disabled).toBe(false);
  });

  it("says why nothing was written and keeps the text", async () => {
    const kutuphane = new SahteKutuphane();
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await yaz("yeni");
    for (const kayit of [
      { outcome: "refused", problem: "unwritable" },
      { outcome: "not_shown" },
    ] satisfies LibrarySave[]) {
      kutuphane.kayit = kayit;
      await userEvent.click(await dugme("Farkı gör"));
      await userEvent.click(await dugme("Kaydet"));
      expect((await screen.findByRole("alert")).textContent).toContain("Kaydedilemedi");
      expect((await alan()).value).toBe("yeni");
      expect(screen.queryByRole("status")).toBeNull();
    }
    kutuphane.onizleme = { outcome: "refused", problem: "too_large" };
    await userEvent.click(await dugme("Farkı gör"));
    expect((await screen.findByRole("alert")).textContent).toContain("çok büyük");
  });

  it("asks before it lets go of what the user wrote", async () => {
    render(<CanliBeceriler cekirdek={new SahteKutuphane()} onSayfaAc={() => {}} />);
    await yaz("yeni");
    await userEvent.click(await dugme("Komutlar ve beceriler"));

    expect(screen.getByRole("alert").textContent).toContain("Kaydedilmemiş değişiklik var.");
    await userEvent.click(await dugme("Düzenlemeye dön"));
    expect((await alan()).value).toBe("yeni");

    await userEvent.click(await dugme("İptal"));
    await userEvent.click(await dugme("Değişiklikleri bırak"));
    expect(await satirlar("Beceriler")).toHaveLength(3);
  });

  it.each([
    ["another settings page", "Genel", () => screen.getByRole("heading", { name: "Genel" })],
    ["the chat", "Sohbete dön", () => screen.getByText("kapandı")],
  ])("asks before the user goes to %s, and then goes there", async (_, dugmeAdi, varis) => {
    const kutuphane = new SahteKutuphane();
    render(<Pencere kutuphane={kutuphane} />);
    await userEvent.click(await dugme("Komutlar ve beceriler"));
    const [ilk] = await satirlar("Beceriler");
    await userEvent.click(within(ilk as HTMLElement).getByRole("button"));
    const alan = await screen.findByRole<HTMLTextAreaElement>("textbox");
    await userEvent.type(alan, "yarım");

    await userEvent.click(await dugme(dugmeAdi));
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toContain("yarım");
    await userEvent.click(await dugme("Değişiklikleri bırak"));

    expect(varis()).toBeTruthy();
    expect(kutuphane.gonderilen("save_library_file")).toHaveLength(0);
  });

  it("goes back at once when nothing was changed, without looking again", async () => {
    const kutuphane = new SahteKutuphane();
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await userEvent.click(
      within((await satirlar("Beceriler"))[0] as HTMLElement).getByRole("button"),
    );
    await alan();
    await userEvent.click(await dugme("İptal"));

    expect(await satirlar("Beceriler")).toHaveLength(3);
    expect(kutuphane.gonderilen("list_library")).toHaveLength(1);
  });

  it("does not let a read-only file be written in", async () => {
    const kutuphane = new SahteKutuphane();
    kutuphane.saltOkunur = true;
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await userEvent.click(
      within((await satirlar("Beceriler"))[0] as HTMLElement).getByRole("button"),
    );

    expect((await alan()).readOnly).toBe(true);
    expect(screen.getByRole("note").textContent).toContain("Salt okunur");
    expect((await dugme("Farkı gör")).disabled).toBe(true);
  });

  it("stays on the list when the file cannot be opened any more", async () => {
    const kutuphane = new SahteKutuphane();
    kutuphane.kapali = "gone";
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await userEvent.click(
      within((await satirlar("Beceriler"))[0] as HTMLElement).getByRole("button"),
    );

    expect((await screen.findByRole("alert")).textContent).toContain("Artık yerinde değil");
    expect(await satirlar("Beceriler")).toHaveLength(3);
  });

  it("sends the text to the core alone", async () => {
    const agaCik = vi.spyOn(globalThis, "fetch");
    const kutuphane = new SahteKutuphane();
    render(<CanliBeceriler cekirdek={kutuphane} onSayfaAc={() => {}} />);
    await yaz("https://example.com/x.png");
    await userEvent.click(await dugme("Farkı gör"));
    await userEvent.click(await dugme("Kaydet"));
    await screen.findByRole("status");

    expect(new Set(kutuphane.istekler.map(({ method }) => method))).toEqual(
      new Set(["list_library", "open_library_file", "preview_library_file", "save_library_file"]),
    );
    expect(agaCik).not.toHaveBeenCalled();
    agaCik.mockRestore();
  });
});
