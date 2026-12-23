import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Soru } from "../durum/sohbet";
import type { AskedQuestion } from "../protokol/uretilen/AskedQuestion";
import { SoruKarti } from "./SoruKarti";

const RENK: AskedQuestion = {
  question: "Hangi renk?",
  header: "Renk",
  options: [
    { label: "Kızıl", description: "sıcak bir ton" },
    { label: "Mavi", description: "" },
  ],
  multi_select: false,
};
const GUNLER: AskedQuestion = {
  question: "Hangi günler?",
  header: "Gün",
  options: [
    { label: "Salı", description: "" },
    { label: "Cuma", description: "" },
  ],
  multi_select: true,
};

function soru(ustune: Partial<Soru> = {}): Soru {
  return {
    tur: "soru",
    istekKimligi: "q-1",
    parmakIzi: "f1",
    sorular: [RENK],
    yanitlar: null,
    kaynak: null,
    ...ustune,
  };
}

function ciz(ustune: Partial<Soru> = {}, etkin = true) {
  const onYanit = vi.fn(async () => {});
  render(
    <SoruKarti
      soru={soru(ustune)}
      ajanAdi="Claude"
      urun="Claude"
      etkin={etkin}
      onYanit={onYanit}
    />,
  );
  return onYanit;
}

const kart = () => within(screen.getByRole("group", { name: "Claude soruyor" }));
const secenek = (ad: RegExp) => kart().getByRole("button", { name: ad });

describe("SoruKarti with one question", () => {
  it("shows the question, its choices and what they mean", () => {
    ciz();

    expect(kart().getByText("Hangi renk?")).toBeTruthy();
    expect(kart().getByText("sıcak bir ton")).toBeTruthy();
    expect(secenek(/Mavi/)).toBeTruthy();
  });

  it("answers with the choice clicked", async () => {
    const onYanit = ciz();

    await userEvent.click(secenek(/Mavi/));

    expect(onYanit).toHaveBeenCalledExactlyOnceWith({ "Hangi renk?": "Mavi" });
  });

  it("answers with the number keys only while it is the active card", () => {
    const etkisiz = ciz({}, false);
    fireEvent.keyDown(window, { key: "2" });
    expect(etkisiz).not.toHaveBeenCalled();
  });

  it("takes the second choice with 2", () => {
    const onYanit = ciz();
    fireEvent.keyDown(window, { key: "2" });
    expect(onYanit).toHaveBeenCalledExactlyOnceWith({ "Hangi renk?": "Mavi" });
  });

  it("sends the user's own words", async () => {
    const onYanit = ciz();

    await userEvent.click(secenek(/Başka bir şey yaz/));
    const alan = kart().getByRole("textbox", { name: "Hangi renk?" });
    expect(document.activeElement).toBe(alan);
    expect(secenek(/^Yanıtla$/)).toHaveProperty("disabled", true);
    await userEvent.type(alan, " yeşil 2 {Enter}");

    expect(onYanit).toHaveBeenCalledExactlyOnceWith({ "Hangi renk?": "yeşil 2" });
  });

  it("can be passed without an answer", async () => {
    const onYanit = ciz();

    await userEvent.click(secenek(/Yanıtlamadan geç/));

    expect(onYanit).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("can be answered again when the core did not take it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onYanit = ciz();
    onYanit.mockRejectedValueOnce(new Error("no"));

    await userEvent.click(secenek(/Mavi/));
    await waitFor(() => expect(secenek(/Mavi/)).toHaveProperty("disabled", false));
  });
});

describe("SoruKarti with more to choose", () => {
  it("sends every answer together once all are given", async () => {
    const onYanit = ciz({ sorular: [RENK, GUNLER] });
    const yanitla = secenek(/^Yanıtla$/);

    await userEvent.click(secenek(/Mavi/));
    expect(onYanit).not.toHaveBeenCalled();
    expect(yanitla).toHaveProperty("disabled", true);
    await userEvent.click(secenek(/Cuma/));
    await userEvent.click(secenek(/Salı/));
    await userEvent.click(yanitla);

    // In the order they are offered, not the order they were clicked.
    expect(onYanit).toHaveBeenCalledExactlyOnceWith({
      "Hangi renk?": "Mavi",
      "Hangi günler?": "Salı, Cuma",
    });
  });

  it("takes a choice back and adds the user's own words", async () => {
    const onYanit = ciz({ sorular: [GUNLER] });

    await userEvent.click(secenek(/Salı/));
    await userEvent.click(secenek(/Salı/));
    expect(secenek(/Salı/).getAttribute("aria-pressed")).toBe("false");
    expect(secenek(/^Yanıtla$/)).toHaveProperty("disabled", true);
    await userEvent.click(secenek(/Cuma/));
    await userEvent.click(secenek(/Başka bir şey yaz/));
    await userEvent.type(kart().getByRole("textbox"), "Pazar{Enter}");

    expect(onYanit).toHaveBeenCalledExactlyOnceWith({ "Hangi günler?": "Cuma, Pazar" });
  });

  it("replaces a single choice with the user's own words", async () => {
    const onYanit = ciz({ sorular: [RENK, GUNLER] });

    await userEvent.click(secenek(/Mavi/));
    await userEvent.click(
      kart().getAllByRole("button", { name: /Başka bir şey yaz/ })[0] as HTMLElement,
    );
    await userEvent.type(kart().getByRole("textbox"), "yeşil");
    expect(secenek(/Mavi/).getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(secenek(/Cuma/));
    await userEvent.click(secenek(/^Yanıtla$/));

    expect(onYanit).toHaveBeenCalledExactlyOnceWith({
      "Hangi renk?": "yeşil",
      "Hangi günler?": "Cuma",
    });
  });
});

describe("SoruKarti once settled", () => {
  it("keeps the choice marked and takes no other", () => {
    ciz({ yanitlar: { "Hangi renk?": "Mavi" }, kaynak: "desktop" });

    expect(secenek(/Mavi/).getAttribute("aria-pressed")).toBe("true");
    expect(secenek(/Kızıl/)).toHaveProperty("disabled", true);
    expect(kart().queryByRole("button", { name: /geç|Başka/ })).toBeNull();
  });

  it("shows the words the user wrote", () => {
    ciz({ yanitlar: { "Hangi renk?": "yeşil" }, kaynak: "desktop" });

    expect(kart().getByText("yeşil")).toBeTruthy();
  });

  it.each([
    ["desktop", "yanıtlanmadı"],
    ["timeout", "zaman aşımı"],
  ] as const)("says there is no answer when settled by %s", (kaynak, metin) => {
    ciz({ kaynak });

    expect(kart().getByText(metin)).toBeTruthy();
    expect(secenek(/Mavi/)).toHaveProperty("disabled", true);
  });
});

describe("SoruKarti for an agent that is stuck in the room", () => {
  const an = new Date(2026, 11, 23, 14, 55).getTime();
  const oncekiler = [{ name: "Planlayıcı", agent: "claude", at_ms: an }] as const;

  it("says whom it asked before, and that the answer gives no permission", async () => {
    const onYanit = ciz({ oncekiler });

    expect(kart().getByText("kademeli tırmanış")).toBeTruthy();
    expect(
      kart()
        .getAllByRole("listitem")
        .map((satir) => satir.textContent),
    ).toEqual([
      "Planlayıcı adlı ajana soruldu · 14:55kararı sana bıraktı",
      "Sana soruluyor · şimdi",
    ]);
    expect(kart().getByText(/hiçbir ajana yeni yetki vermez/)).toBeTruthy();
    await userEvent.click(secenek(/Mavi/));
    expect(onYanit).toHaveBeenCalledWith({ "Hangi renk?": "Mavi" });
  });

  it("names no step when the user is the first, and does not wait once answered", () => {
    ciz({ oncekiler: [] });
    expect(kart().queryByRole("list")).toBeNull();
  });

  it("does not say that the user is asked once they have answered", () => {
    ciz({ oncekiler, yanitlar: { "Hangi renk?": "Mavi" }, kaynak: "desktop" });
    expect(kart().getAllByRole("listitem")).toHaveLength(1);
  });
});
