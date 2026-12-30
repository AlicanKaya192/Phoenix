import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import type { DikteHaberi, KulakDurumu } from "../sesli/kabuk";
import { SesliBaglami, type SesliSecimi } from "../sesli/SesliSaglayici";
import { ORNEK_SESLI } from "../sesli/SesliTasarimi";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { DikteAyari } from "./DikteAyari";
import { ceviriler } from "./metinler";

let duy: (haber: DikteHaberi) => void;
let durum: KulakDurumu;
const kabuk = {
  dikteBaslat: vi.fn(async (_dil: string, haber: typeof duy): Promise<KulakDurumu> => {
    duy = haber;
    return durum;
  }),
  dikteBitir: vi.fn(async () => {}),
};
const onIndir = vi.fn();
const gonderilen = vi.fn();

/** Two chats and one composer, as in the window. */
function Pencere({ ilk = "", sesli }: { ilk?: string; sesli: SesliSecimi | null }) {
  const [taslaklar, setTaslaklar] = useState<Record<string, string>>({ a: ilk, b: "" });
  const [acik, setAcik] = useState("a");
  const [kutuVar, setKutuVar] = useState(true);
  const metin = taslaklar[acik] ?? "";
  return (
    <SesliBaglami value={sesli}>
      <button type="button" onClick={() => setAcik("b")}>
        öteki sohbet
      </button>
      <button
        type="button"
        onClick={() => {
          setTaslaklar({ a: "", b: metin });
          setAcik("b");
        }}
      >
        metinle geç
      </button>
      <button type="button" onClick={() => setKutuVar(false)}>
        kutuyu kaldır
      </button>
      <output aria-label="taslaklar">{JSON.stringify(taslaklar)}</output>
      {kutuVar && (
        <YazmaKutusu
          metin={metin}
          onMetin={(yeni) => setTaslaklar((onceki) => ({ ...onceki, [acik]: yeni }))}
          onGonder={() => {
            gonderilen(metin);
            setTaslaklar((onceki) => ({ ...onceki, [acik]: "" }));
          }}
          dikte={{
            taslak: acik,
            sonradan: (taslak, degistir) =>
              setTaslaklar((onceki) => ({ ...onceki, [taslak]: degistir(onceki[taslak] ?? "") })),
          }}
          ipucu="ipucu"
          baglam={null}
          model="Claude"
          cip={null}
        />
      )}
    </SesliBaglami>
  );
}

const SESLI: SesliSecimi = { ...ORNEK_SESLI, dikte: kabuk, onIndir };
const ac = (ilk?: string, sesli: SesliSecimi | null = SESLI) =>
  render(<Pencere ilk={ilk} sesli={sesli} />);
const mikrofon = () => screen.getByRole<HTMLButtonElement>("button", { name: "Sesle yaz" });
const kutu = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });
const basili = () => mikrofon().getAttribute("aria-pressed");
const soyle = (haber: DikteHaberi) => act(async () => duy(haber));
const yazildi = (text: string) => soyle({ told: "written", text });
const taslaklar = () =>
  JSON.parse(screen.getByRole("status", { name: "taslaklar" }).textContent ?? "{}");
const basla = async () => {
  await userEvent.click(mikrofon());
  await soyle({ told: "writes" });
};
const tikla = (ad: string) => userEvent.click(screen.getByRole("button", { name: ad }));

beforeEach(() => {
  durum = "started";
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("dictating into the composer", () => {
  it("is offered where Phoenix can hear, and nowhere else", () => {
    ac(undefined, null);
    expect(screen.queryByRole("button", { name: "Sesle yaz" })).toBeNull();
  });

  it("opens the microphone only when its button is pressed, and lets it go when pressed again", async () => {
    ac();
    expect(kabuk.dikteBaslat).not.toHaveBeenCalled();
    expect(basili()).toBe("false");

    await userEvent.click(mikrofon());
    expect(kabuk.dikteBaslat.mock.calls.map(([dil]) => dil)).toEqual(["tr"]);
    expect(screen.getByText("Mikrofon açılıyor…")).toBeTruthy();
    await soyle({ told: "writes" });
    expect(basili()).toBe("true");
    expect(screen.getByText(/^Dinliyorum\./)).toBeTruthy();

    await userEvent.click(mikrofon());
    expect(kabuk.dikteBitir).toHaveBeenCalledTimes(1);
    expect(basili()).toBe("false");
    // Half a sentence was still on its way.
    await yazildi("Son söz.");
    await soyle({ told: "wrote" });
    expect(kutu().value).toBe("Son söz.");
    expect(screen.queryByText("Son sözlerin yazılıyor…")).toBeNull();
    expect(gonderilen).not.toHaveBeenCalled();
  });

  it("writes each sentence where the cursor stands and keeps what the user corrects meanwhile", async () => {
    ac("Başı sonu");
    kutu().setSelectionRange(4, 4);
    await basla();
    await yazildi("bir.");
    expect(kutu().value).toBe("Başı bir. sonu");
    expect(kutu().selectionStart).toBe(9);

    fireEvent.change(kutu(), { target: { value: "Başı BİR. sonu" } });
    kutu().setSelectionRange(9, 9);
    await yazildi("İki.");
    await yazildi("Üç.");
    expect(kutu().value).toBe("Başı BİR. İki. Üç. sonu");
    expect(gonderilen).not.toHaveBeenCalled();
  });

  it("takes nothing away from what is marked", async () => {
    ac("Bunu kopyala");
    await basla();
    kutu().setSelectionRange(0, 12);
    await yazildi("Tamam.");
    expect(kutu().value).toBe("Bunu kopyala Tamam.");
  });

  it("waits with its words while a word is being composed", async () => {
    ac();
    await basla();
    fireEvent.compositionStart(kutu());
    fireEvent.change(kutu(), { target: { value: "に" } });
    await yazildi("Merhaba.");
    expect(kutu().value).toBe("に");
    fireEvent.change(kutu(), { target: { value: "日" } });
    fireEvent.compositionEnd(kutu());
    await act(async () => {});
    expect(kutu().value).toBe("日 Merhaba.");
  });

  it("ends with Escape, wherever the focus is", async () => {
    ac();
    await basla();
    await userEvent.keyboard("{Escape}");
    expect(kabuk.dikteBitir).toHaveBeenCalledTimes(1);
    await soyle({ told: "wrote" });
    await userEvent.keyboard("{Escape}");
    expect(kabuk.dikteBitir).toHaveBeenCalledTimes(1);
  });

  it("sends with Enter only once the last words are there", async () => {
    ac();
    await basla();
    await yazildi("Bir şiir");
    await userEvent.type(kutu(), "{Enter}");
    expect(gonderilen).not.toHaveBeenCalled();
    expect(kabuk.dikteBitir).toHaveBeenCalledTimes(1);
    await yazildi("yaz.");
    await soyle({ told: "wrote" });
    expect(gonderilen.mock.calls).toEqual([["Bir şiir yaz."]]);
    expect(kutu().value).toBe("");
  });

  it("sends nothing by itself when it broke off after Enter", async () => {
    ac();
    await basla();
    await yazildi("Yarım");
    await userEvent.type(kutu(), "{Enter}");
    await soyle({ told: "deaf", why: "gone" });
    expect(gonderilen).not.toHaveBeenCalled();
    expect(kutu().value).toBe("Yarım");
    expect(screen.getByRole("alert").textContent).toContain("durdu");
  });
});

describe("dictation and the chats", () => {
  it("ends when another chat is opened, and its last words stay in the first", async () => {
    ac("ilk");
    await basla();
    await tikla("öteki sohbet");
    expect(kabuk.dikteBitir).toHaveBeenCalledTimes(1);
    await userEvent.type(kutu(), "yeni");
    await yazildi("Son.");
    await soyle({ told: "wrote" });
    expect(taslaklar()).toEqual({ a: "ilk Son.", b: "yeni" });

    await basla();
    await yazildi("Burada.");
    expect(taslaklar()).toEqual({ a: "ilk Son.", b: "yeni Burada." });
  });

  it("follows a text that goes along into the other chat", async () => {
    ac("ilk");
    await basla();
    await tikla("metinle geç");
    expect(kabuk.dikteBitir).toHaveBeenCalledTimes(1);
    await yazildi("Son.");
    expect(taslaklar()).toEqual({ a: "", b: "ilk Son." });
  });

  it("sends nothing in another chat", async () => {
    ac("ilk");
    await basla();
    await userEvent.type(kutu(), "{Enter}");
    await tikla("öteki sohbet");
    await soyle({ told: "wrote" });
    expect(gonderilen).not.toHaveBeenCalled();
  });

  it("lets go of the microphone when the composer is gone", async () => {
    ac("ilk");
    await basla();
    await tikla("kutuyu kaldır");
    expect(kabuk.dikteBitir).toHaveBeenCalledTimes(1);
    await yazildi("Son.");
    expect(taslaklar().a).toBe("ilk Son.");
  });
});

describe("the language of dictation", () => {
  it("is the interface's, in every language of it", async () => {
    for (const dil of DILLER) {
      const { unmount } = render(
        <DilBaglami value={dil}>
          <Pencere sesli={SESLI} />
        </DilBaglami>,
      );
      await userEvent.click(screen.getByRole("button", { name: ceviriler[dil].sesleYaz }));
      expect(kabuk.dikteBaslat.mock.lastCall?.[0]).toBe(dil);
      unmount();
    }
  });

  it("is another one when chosen in the settings, and puts no space in Japanese", async () => {
    ac();
    expect(screen.queryByRole("button", { name: /^Sesle yazma dili/ })).toBeNull();
    cleanup();
    render(
      <SesliBaglami value={SESLI}>
        <DikteAyari />
      </SesliBaglami>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Sesle yazma dili: Türkçe" }));
    await userEvent.click(screen.getByRole("option", { name: /日本語/ }));
    expect(screen.getByRole("button", { name: "Sesle yazma dili: 日本語" })).toBeTruthy();
    cleanup();

    ac();
    await basla();
    expect(kabuk.dikteBaslat.mock.lastCall?.[0]).toBe("ja");
    await yazildi("今日は。");
    await yazildi("元気ですか。");
    expect(kutu().value).toBe("今日は。元気ですか。");
  });

  it("has no setting where Phoenix cannot hear", () => {
    const { container } = render(<DikteAyari />);
    expect(container.textContent).toBe("");
  });
});

describe("what stands in the way of dictation", () => {
  const dosyasiz: SesliSecimi = {
    ...SESLI,
    dosyalar: {
      ...ORNEK_SESLI.dosyalar,
      hearing: { is_there: false, bytes: 634_000_000 },
      on_card: null,
    } as never,
  };

  it("says that the model is missing and fetches it only when told", async () => {
    durum = "no_files";
    const { rerender } = ac(undefined, dosyasiz);
    await userEvent.click(mikrofon());
    expect(screen.getByRole("alert").textContent).toContain("634 MB");
    expect(onIndir).not.toHaveBeenCalled();
    expect(basili()).toBe("false");

    await tikla("İndir");
    expect(onIndir.mock.calls).toEqual([["hearing"]]);
    rerender(<Pencere sesli={{ ...dosyasiz, inen: { parca: "hearing", bayt: 317_000_000 } }} />);
    expect(screen.getByText("İniyor: %50")).toBeTruthy();
    rerender(<Pencere sesli={SESLI} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["no_microphone", /Mikrofon bulunamadı/],
    ["not_allowed", /Windows mikrofona izin vermiyor/],
    ["no_model", /Dinleme modeli okunamadı/],
    ["unsupported", /henüz çalışmıyor/],
  ] as const)("says why it cannot hear: %s", async (why, yazi) => {
    ac("eski");
    await userEvent.click(mikrofon());
    await soyle({ told: "deaf", why });
    await soyle({ told: "wrote" });
    expect(screen.getByRole("alert").textContent).toMatch(yazi);
    expect(kabuk.dikteBitir).toHaveBeenCalledTimes(1);
    expect(basili()).toBe("false");
    expect(kutu().value).toBe("eski");
    await tikla("Kapat");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says that it did not start when the shell has no answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    kabuk.dikteBaslat.mockRejectedValueOnce(new Error("gone"));
    ac();
    await userEvent.click(mikrofon());
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(basili()).toBe("false");
  });

  it("shuts the button when the program ends it, as with a closed window", async () => {
    ac();
    await basla();
    await soyle({ told: "wrote" });
    expect(basili()).toBe("false");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
