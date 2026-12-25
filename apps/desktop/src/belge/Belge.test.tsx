import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { BaglantiAcBaglami } from "../sohbet/AjanMesaji";
import { Belge } from "./Belge";
import type { BelgeSecimi } from "./bloklar";

const METIN = `# Oyun

Kısa **anlatım** ve [belge](https://a.test/x).

## Aletler

| No | Alet | Öncelik |
| --- | --- | --- |
| 1 | Işık masası | İlk |
| 2 | Kumpas | Sonraki |

- Masa
- Fiş
  - Post-it
`;

const secilen = vi.fn();

function Deneme({ metin = METIN }: { metin?: string }) {
  const [secim, setSecim] = useState<BelgeSecimi | null>(null);
  return (
    <Belge
      metin={metin}
      secim={secim}
      onSec={(yeni) => {
        secilen(yeni.metin);
        setSecim(yeni);
      }}
      kutu={<textarea aria-label="Yorum" />}
    />
  );
}

afterEach(() => {
  secilen.mockClear();
  vi.useRealTimers();
  window.getSelection()?.removeAllRanges();
});

const kutu = () => screen.queryByRole("textbox", { name: "Yorum" });
const satir = (yazi: string) => screen.getByText(yazi).closest("tr") as HTMLElement;

it("lets a long path break after its folders, and reads the same", () => {
  render(<Deneme metin={"`app/ders/konum.py` ve `useKonum`"} />);

  const yol = screen.getByText("app/ders/konum.py");
  expect(yol.innerHTML).toBe("app/<wbr>ders/<wbr>konum.py");
  expect(screen.getByText("useKonum").innerHTML).toBe("useKonum");
});

it("draws headings, paragraphs, items and tables, and nothing chosen", () => {
  render(<Deneme />);

  expect(screen.getByRole("heading", { level: 1, name: "Oyun" })).toBeTruthy();
  expect(screen.getByRole("heading", { level: 2, name: "Aletler" })).toBeTruthy();
  expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3);
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  expect(kutu()).toBeNull();
});

it("a click chooses the block under it: a row, a paragraph, a heading or an item", async () => {
  render(<Deneme />);

  await userEvent.click(screen.getByText("Işık masası"));
  expect(secilen).toHaveBeenLastCalledWith("1 | Işık masası | İlk");
  expect(satir("Işık masası").getAttribute("aria-current")).toBe("true");
  expect(kutu()).toBeTruthy();

  await userEvent.click(screen.getByText("anlatım"));
  expect(secilen).toHaveBeenLastCalledWith("Kısa anlatım ve belge.");
  expect(satir("Işık masası").hasAttribute("aria-current")).toBe(false);

  await userEvent.click(screen.getByRole("heading", { name: "Aletler" }));
  expect(secilen).toHaveBeenLastCalledWith("Aletler");

  await userEvent.click(screen.getByText("Post-it"));
  expect(secilen).toHaveBeenLastCalledWith("Post-it");
  await userEvent.click(screen.getByText("Fiş"));
  expect(secilen).toHaveBeenLastCalledWith("Fiş\n- Post-it");
});

it("words marked with the mouse within a block are taken alone", async () => {
  render(<Deneme />);
  const hucre = screen.getByText("Işık masası").firstChild as Text;
  window.getSelection()?.setBaseAndExtent(hucre, 0, hucre, 4);

  // `userEvent` would let go of the marked words with its own press.
  satir("Işık masası").click();
  expect(secilen).toHaveBeenLastCalledWith("Işık");
});

it("words marked over two blocks belong to neither", () => {
  render(<Deneme />);
  const bas = screen.getByText("Işık masası").firstChild as Text;
  const son = screen.getByText("Kumpas").firstChild as Text;
  window.getSelection()?.setBaseAndExtent(bas, 0, son, 3);

  satir("Kumpas").click();
  expect(secilen).not.toHaveBeenCalled();
});

it("is one stop for the Tab key; the arrows go from block to block and Enter chooses", async () => {
  render(<Deneme />);

  await userEvent.tab();
  expect(document.activeElement?.textContent).toBe("Oyun");
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
  expect(secilen).toHaveBeenLastCalledWith("1 | Işık masası | İlk");
});

it("a link opens the safe way and chooses nothing; HTML stays text and no picture is fetched", async () => {
  const ac = vi.fn();
  const { container } = render(
    <BaglantiAcBaglami value={ac}>
      <Deneme
        metin={
          'Bak [şuna](https://a.test/x) <img src=x onerror="a()"> ![resim](https://a.test/r.png)'
        }
      />
    </BaglantiAcBaglami>,
  );

  await userEvent.click(screen.getByRole("link", { name: "şuna" }));
  expect(ac).toHaveBeenCalledWith("https://a.test/x");
  expect(secilen).not.toHaveBeenCalled();
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toContain('<img src=x onerror="a()">');
});

it("marks for a moment what a new version changed, wherever the rest moved to", () => {
  vi.useFakeTimers();
  const { rerender, container } = render(<Deneme />);
  const yeniler = () =>
    [...container.querySelectorAll(".belge-yeni")].map((oge) => oge.textContent);
  expect(yeniler()).toEqual([]);

  rerender(
    <Deneme
      metin={METIN.replace(
        "| 1 | Işık masası | İlk |",
        "| 1 | Eğik ışık | İlk |\n| 2 | Işık masası | İlk |",
      ).replace("| 2 | Kumpas", "| 3 | Kumpas")}
    />,
  );
  expect(yeniler()).toEqual(["1Eğik ışıkİlk"]);

  vi.advanceTimersByTime(10_000);
  rerender(<Deneme metin={`${METIN}\nSon söz.`} />);
  expect(yeniler()).toEqual(["Son söz."]);
});

it("where nothing can be sent, nothing can be chosen", async () => {
  render(<Belge metin={METIN} secim={null} />);

  await userEvent.click(screen.getByText("Işık masası"));
  expect(satir("Işık masası").hasAttribute("tabindex")).toBe(false);
});
