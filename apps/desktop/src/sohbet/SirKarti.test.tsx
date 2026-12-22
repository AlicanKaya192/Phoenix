import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Sir } from "../durum/sohbet";
import { SirKarti } from "./SirKarti";

const DEGER = "test-degeri";
const BASLIK = "Claude bir değer istiyor";

function sir(ek: Partial<Sir> = {}): Sir {
  return {
    tur: "sir",
    istekKimligi: "s-1",
    parmakIzi: "f1",
    komut: "npm run e2e",
    adlar: ["ODYSSEY_E2E_TOKEN"],
    verildi: null,
    kaynak: null,
    ...ek,
  };
}

const kart = () => within(screen.getByRole("form", { name: BASLIK }));
const alan = (ad = "ODYSSEY_E2E_TOKEN") => kart().getByLabelText(ad) as HTMLInputElement;
const dugme = (ad: "Değeri ver" | "Reddet") =>
  kart().getByRole("button", { name: ad }) as HTMLButtonElement;

function kontroller(): (HTMLInputElement | HTMLButtonElement)[] {
  return [
    ...screen.getByRole("form", { name: BASLIK }).querySelectorAll<HTMLInputElement>("input"),
    ...kart().getAllByRole<HTMLButtonElement>("button"),
  ];
}

describe("SirKarti", () => {
  it("draws the design's card: title, command, name, hidden field, two buttons and the help", () => {
    render(<SirKarti sir={sir()} ajanAdi="Claude" onYanit={vi.fn()} />);

    expect(kart().getByText("npm run e2e").className).toContain("mono");
    expect(kart().getByText("ODYSSEY_E2E_TOKEN").className).toContain("mono");
    expect(alan().type).toBe("password");
    expect(alan().getAttribute("autocomplete")).toBe("off");
    expect(
      kart()
        .getAllByRole("button")
        .map((oge) => oge.textContent),
    ).toEqual(["Reddet", "Değeri ver"]);
    expect(
      kart().getByText("Phoenix değeri yalnızca bu komuta verir; sohbette ve kayıtta gizler."),
    ).toBeTruthy();
    expect(kart().getByText("Komut bu değeri kullanabilir:")).toBeTruthy();
  });

  it("keeps Ver off until the field has a value", async () => {
    render(<SirKarti sir={sir()} ajanAdi="Claude" onYanit={vi.fn()} />);

    expect(dugme("Değeri ver").disabled).toBe(true);
    expect(dugme("Reddet").disabled).toBe(false);
    await userEvent.type(alan(), DEGER);
    expect(dugme("Değeri ver").disabled).toBe(false);
    await userEvent.clear(alan());
    expect(dugme("Değeri ver").disabled).toBe(true);
  });

  it("gives the typed value, empties the field and takes no more answers", async () => {
    const onYanit = vi.fn(async () => {});
    render(<SirKarti sir={sir()} ajanAdi="Claude" onYanit={onYanit} />);

    await userEvent.type(alan(), DEGER);
    await userEvent.click(dugme("Değeri ver"));

    expect(onYanit).toHaveBeenCalledWith({ ODYSSEY_E2E_TOKEN: DEGER });
    expect(alan().value).toBe("");
    expect(kontroller().every((oge) => oge.disabled)).toBe(true);
  });

  it("gives the value when Enter is pressed in the field", async () => {
    const onYanit = vi.fn(async () => {});
    render(<SirKarti sir={sir()} ajanAdi="Claude" onYanit={onYanit} />);

    await userEvent.type(alan(), `${DEGER}{Enter}`);

    expect(onYanit).toHaveBeenCalledWith({ ODYSSEY_E2E_TOKEN: DEGER });
  });

  it("does not answer Enter in an empty field", async () => {
    const onYanit = vi.fn(async () => {});
    render(<SirKarti sir={sir()} ajanAdi="Claude" onYanit={onYanit} />);

    await userEvent.type(alan(), "{Enter}");

    expect(onYanit).not.toHaveBeenCalled();
  });

  it("refuses with no values", async () => {
    const onYanit = vi.fn(async () => {});
    render(<SirKarti sir={sir()} ajanAdi="Claude" onYanit={onYanit} />);

    await userEvent.type(alan(), DEGER);
    await userEvent.click(dugme("Reddet"));

    expect(onYanit).toHaveBeenCalledWith(null);
    expect(alan().value).toBe("");
  });

  it("keeps everything off while the answer is on its way", async () => {
    let bitir: () => void = () => {};
    const onYanit = vi.fn(
      () =>
        new Promise<void>((coz) => {
          bitir = coz;
        }),
    );
    render(<SirKarti sir={sir()} ajanAdi="Claude" onYanit={onYanit} />);

    await userEvent.type(alan(), DEGER);
    await userEvent.click(dugme("Değeri ver"));

    expect(kontroller().every((oge) => oge.disabled)).toBe(true);
    bitir();
  });

  it("lets the user try again after a failed answer, with the field empty", async () => {
    const hatalar = vi.spyOn(console, "error").mockImplementation(() => {});
    const onYanit = vi
      .fn<(degerler: Record<string, string> | null) => Promise<void>>()
      .mockRejectedValueOnce(new Error(`rejected ${DEGER}`))
      .mockResolvedValueOnce(undefined);
    render(<SirKarti sir={sir()} ajanAdi="Claude" onYanit={onYanit} />);

    await userEvent.type(alan(), DEGER);
    await userEvent.click(dugme("Değeri ver"));
    await waitFor(() => expect(alan().disabled).toBe(false));

    expect(alan().value).toBe("");
    expect(dugme("Değeri ver").disabled).toBe(true);
    await userEvent.type(alan(), "ikinci");
    await userEvent.click(dugme("Değeri ver"));
    expect(onYanit).toHaveBeenLastCalledWith({ ODYSSEY_E2E_TOKEN: "ikinci" });
    expect(hatalar).toHaveBeenCalled();
    hatalar.mockRestore();
  });

  it("cannot be answered where the session is read-only", () => {
    render(<SirKarti sir={sir()} ajanAdi="Claude" />);

    expect(kontroller().every((oge) => oge.disabled)).toBe(true);
  });
});

describe("SirKarti with several names", () => {
  const adlar = ["ODYSSEY_E2E_TOKEN", "ODYSSEY_E2E_USER"];

  it("draws a row for each name and the buttons only on the last row", () => {
    render(<SirKarti sir={sir({ adlar })} ajanAdi="Claude" onYanit={vi.fn()} />);

    const satirlar = [
      ...screen.getByRole("form", { name: BASLIK }).querySelectorAll<HTMLElement>(".x4a-sec"),
    ];
    expect(satirlar.map((satir) => satir.textContent)).toEqual([
      "ODYSSEY_E2E_TOKEN",
      "ODYSSEY_E2E_USERReddetDeğeri ver",
    ]);
    expect(within(satirlar[0] as HTMLElement).queryAllByRole("button")).toEqual([]);
  });

  it("gives every value only once each field has one", async () => {
    const onYanit = vi.fn(async () => {});
    render(<SirKarti sir={sir({ adlar })} ajanAdi="Claude" onYanit={onYanit} />);

    await userEvent.type(alan("ODYSSEY_E2E_TOKEN"), DEGER);
    expect(dugme("Değeri ver").disabled).toBe(true);
    await userEvent.type(alan("ODYSSEY_E2E_TOKEN"), "{Enter}");
    expect(onYanit).not.toHaveBeenCalled();
    await userEvent.type(alan("ODYSSEY_E2E_USER"), "kullanici");
    await userEvent.click(dugme("Değeri ver"));

    expect(onYanit).toHaveBeenCalledWith({
      ODYSSEY_E2E_TOKEN: DEGER,
      ODYSSEY_E2E_USER: "kullanici",
    });
    expect(alan("ODYSSEY_E2E_TOKEN").value).toBe("");
    expect(alan("ODYSSEY_E2E_USER").value).toBe("");
  });
});

describe("SirKarti once settled", () => {
  it.each([
    [true, "desktop", "verildi"],
    [false, "desktop", "verilmedi"],
    [false, "error", "verilmedi"],
    [false, "timeout", "zaman aşımı"],
  ] as const)("given %s by %s shows %s and takes no answer", (verildi, kaynak, sonuc) => {
    render(<SirKarti sir={sir({ verildi, kaynak })} ajanAdi="Claude" onYanit={vi.fn()} />);

    expect(kart().getByText(sonuc)).toBeTruthy();
    expect(kontroller().every((oge) => oge.disabled)).toBe(true);
  });
});
