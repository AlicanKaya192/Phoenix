import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Izin } from "../durum/sohbet";
import { IzinKarti } from "../sohbet/IzinKarti";
import { AcikProgramlar } from "./AcikProgramlar";
import { bilgisayarAdimi } from "./adim";
import { BilgisayarAyari } from "./BilgisayarAyari";
import { ceviriler } from "./metinler";

afterEach(cleanup);

const ARAC = "mcp__phoenix__use_computer";

const izin = (girdi: Izin["girdi"], risk: Izin["risk"] = "normal"): Izin => ({
  tur: "izin",
  istekKimligi: "p-1",
  parmakIzi: "iz",
  arac: ARAC,
  girdi,
  risk,
  oturumKapsami: null,
  projeKapsami: null,
  karar: null,
  kaynak: null,
  telefonaGitti: false,
});

describe("bilgisayarAdimi", () => {
  it("reads what Phoenix found apart from what the agent wrote", () => {
    const girdi = {
      action: "click",
      app: "notepad",
      x: 1,
      y: 2,
      shown: { program: "C:/Notepad.exe", element: "Kaydet" },
    };
    expect(bilgisayarAdimi(ARAC, girdi)).toEqual({
      eylem: "click",
      uygulama: "notepad",
      metin: null,
      program: "C:/Notepad.exe",
      oge: "Kaydet",
    });
  });

  it("knows each step the core has, also the drag", () => {
    const girdi = {
      action: "drag",
      app: "mspaint",
      points: [
        [1, 2],
        [30, 40],
      ],
    };
    expect(bilgisayarAdimi(ARAC, girdi)?.eylem).toBe("drag");
    render(<IzinKarti izin={izin(girdi)} ajan="claude" etkin />);
    expect(
      screen.getByText("Claude, mspaint penceresinde sürüklemek ya da çizmek istiyor"),
    ).toBeTruthy();
  });

  it("is nothing for another tool and for an action nobody knows", () => {
    expect(bilgisayarAdimi("Bash", { action: "click", app: "a" })).toBeNull();
    expect(bilgisayarAdimi(ARAC, { action: "sil" })).toBeNull();
    expect(bilgisayarAdimi(ARAC, null)).toBeNull();
  });
});

describe("BilgisayarAyari", () => {
  it("says nothing of its limits while it is off and saves what is chosen", async () => {
    const onKip = vi.fn();
    const { rerender } = render(<BilgisayarAyari kip="off" onKip={onKip} />);
    expect(screen.queryByText(/parola yöneticileri/)).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Her eylemde sor" }));
    expect(onKip).toHaveBeenCalledWith("ask_every_action");

    rerender(<BilgisayarAyari kip="ask_every_action" onKip={onKip} />);
    expect(screen.getByText(/parola yöneticileri/)).toBeTruthy();
  });
});

describe("AcikProgramlar for a guide", () => {
  it("says that the agent only shows, while it may act in none of them", () => {
    const { rerender } = render(
      <AcikProgramlar programlar={["chrome"]} gosterilenler={["chrome"]} ajan="Claude" tusVar />,
    );
    expect(screen.getByText("Claude sana ekranda gösterebilir, dokunamaz")).toBeTruthy();

    rerender(
      <AcikProgramlar
        programlar={["chrome", "notepad"]}
        gosterilenler={["chrome"]}
        ajan="Claude"
        tusVar
      />,
    );
    expect(screen.getByText("Claude başka programlarda çalışabilir")).toBeTruthy();
  });
});

describe("the card", () => {
  it("says of a guide that it sees and points, and no more", () => {
    const girdi = { action: "open", app: "chrome", only_show: true };
    render(<IzinKarti izin={izin(girdi)} ajan="codex" etkin />);

    const kart = screen.getByRole("group", {
      name: "Codex, chrome penceresinde sana yol göstermek istiyor",
    });
    expect(kart.textContent).toContain("Tıklayamaz, yazamaz.");
    expect(kart.textContent).not.toContain("içinde görünen her şeyle birlikte");
  });

  it("names the program that is asked for by its file and what a yes opens", () => {
    render(
      <IzinKarti
        izin={izin({ action: "open", app: "chrome", shown: { program: "C:/Chrome/chrome.exe" } })}
        ajan="gemini"
        etkin
      />,
    );
    const kart = screen.getByRole("group", { name: "Gemini, chrome programını kullanmak istiyor" });
    expect(kart.textContent).toContain("C:/Chrome/chrome.exe");
    expect(kart.textContent).toContain("içinde görünen her şeyle birlikte");
  });

  it("says what stands under the pointer in the program's own words", () => {
    render(
      <IzinKarti
        izin={izin(
          { action: "click", app: "chrome", x: 5, y: 5, shown: { element: "Satın al" } },
          "destructive",
        )}
        ajan="claude"
        etkin
      />,
    );
    const kart = screen.getByRole("group", {
      name: "Claude, chrome penceresinde tıklamak istiyor",
    });
    expect(kart.textContent).toContain("Programın verdiği ad: Satın al");
    expect(kart.textContent).toContain("Riskli olabilir");
    // The usual words speak of a command, which this is not.
    expect(kart.textContent).not.toContain("komut");
  });

  it("says so when the program names nothing, and shows all that would be typed", () => {
    render(
      <IzinKarti
        izin={izin({ action: "type", app: "notepad", text: "ilk\nson", shown: { element: null } })}
        ajan="codex"
        etkin
      />,
    );
    const kart = screen.getByRole("group", { name: "Codex, notepad penceresine yazmak istiyor" });
    expect(kart.textContent).toContain("ilk\nson");
    expect(kart.textContent).toContain("Program buranın adını vermiyor.");
  });
});

describe("AcikProgramlar", () => {
  it("names the programs and stops at once", async () => {
    const onKapat = vi.fn();
    const { rerender } = render(
      <AcikProgramlar
        programlar={["chrome", "notepad"]}
        ajan="Gemini"
        tusVar={false}
        onKapat={onKapat}
      />,
    );
    const serit = screen.getByRole("region", { name: "Gemini başka programlarda çalışabilir" });
    expect(within(serit).getByText("chrome, notepad")).toBeTruthy();

    await userEvent.click(within(serit).getByRole("button", { name: "Durdur" }));
    expect(onKapat).toHaveBeenCalledOnce();
    // The key is named only where it works.
    expect(within(serit).queryByText("Esc")).toBeNull();
    rerender(<AcikProgramlar programlar={["chrome"]} ajan="Gemini" tusVar />);
    expect(within(serit).getByText("Esc")).toBeTruthy();
  });
});

describe("the texts", () => {
  it.each(Object.entries(ceviriler))("%s names all three agents and every limit", (_, metin) => {
    for (const ajan of ["Claude", "Codex", "Gemini"]) {
      expect(metin.aciklama).toContain(ajan);
    }
    expect(metin.sinirlar).toHaveLength(6);
    expect(metin.kart.click("Gemini", "chrome")).toMatch(/Gemini.*chrome/);
  });
});
