import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AjanMesaji, BaglantiAcBaglami } from "./AjanMesaji";

const SALDIRI = 'Bak: <script>alert(1)</script> ve <img src=x onerror="alert(2)"> bitti';

function olayOznitelikleri(kok: HTMLElement): string[] {
  return [...kok.querySelectorAll("*")].flatMap((oge) =>
    [...oge.attributes].map((oz) => oz.name).filter((ad) => ad.toLowerCase().startsWith("on")),
  );
}

describe("AjanMesaji", () => {
  it("shows markup in an agent's answer as text and never runs it", () => {
    const { container } = render(<AjanMesaji metin={SALDIRI} />);

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(olayOznitelikleri(container)).toEqual([]);
    expect(container.textContent).toContain("<script>alert(1)</script>");
    expect(container.textContent).toContain('<img src=x onerror="alert(2)">');
  });

  it("draws markdown and tables", () => {
    const { container } = render(
      <AjanMesaji
        metin={"Sorun `geri_yukle()` içinde, **önemli**.\n\n| a | b |\n|---|---|\n| 1 | 2 |"}
      />,
    );

    expect(container.querySelector("code")?.textContent).toBe("geri_yukle()");
    expect(container.querySelector("strong")?.textContent).toBe("önemli");
    expect(container.querySelector("table")).not.toBeNull();
  });

  it("opens links outside the window instead of navigating away", async () => {
    const baglantiAc = vi.fn();
    render(
      <BaglantiAcBaglami value={baglantiAc}>
        <AjanMesaji metin="[belge](https://example.com/a) ve [kötü](javascript:alert(1))" />
      </BaglantiAcBaglami>,
    );

    await userEvent.click(screen.getByText("belge"));
    await userEvent.click(screen.getByText(/kötü/));

    expect(baglantiAc).toHaveBeenCalledTimes(1);
    expect(baglantiAc).toHaveBeenCalledWith("https://example.com/a");
  });

  it("leaves an address that opens nowhere as plain text", () => {
    render(
      <AjanMesaji metin="[notlar.txt](file:///C:/proje/notlar.txt) ve [plan](docs/plan.md)" />,
    );

    expect(screen.getByText("notlar.txt ve plan")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("does not load images an answer points to", () => {
    const { container } = render(<AjanMesaji metin="![iz](https://example.com/piksel.png)" />);

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("iz");
  });
});
