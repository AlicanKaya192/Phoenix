import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Pencere } from "./Pencere";
import { PencereBaglami, type PencereKabugu, usePencere } from "./usePencere";

function sahteKabuk(ilk = { kendiCercevesi: true, kaplamis: false }) {
  const durum = { ...ilk };
  const kabuk = {
    pencereDurumu: vi.fn(async () => ({ ...durum })),
    pencereyiKucult: vi.fn(async () => {}),
    pencereyiKapla: vi.fn(async () => {}),
    pencereyiKapat: vi.fn(async () => {}),
  } satisfies PencereKabugu;
  return { kabuk, durum };
}

function Uygulama({ kabuk }: { kabuk: PencereKabugu }) {
  return (
    <PencereBaglami value={usePencere(kabuk)}>
      <Pencere yerlesim="sohbet" ek={<button type="button">Menü</button>}>
        <p>içerik</p>
      </Pencere>
    </PencereBaglami>
  );
}

async function ac(kabuk: PencereKabugu) {
  const cikti = render(<Uygulama kabuk={kabuk} />);
  await act(async () => {});
  return cikti;
}

const serit = () => screen.getByRole("banner");

describe("pencere başlığı", () => {
  it("adı bir kez, menüyü ve üç pencere düğmesini gösterir", async () => {
    await ac(sahteKabuk().kabuk);

    expect(screen.getAllByText("Phoenix")).toHaveLength(1);
    expect(screen.getAllByRole("button").map((d) => d.getAttribute("aria-label") ?? d.textContent)) //
      .toEqual(["Menü", "Simge durumuna küçült", "Ekranı kapla", "Kapat"]);
    expect(screen.getByText("içerik")).toBeTruthy();
  });

  it("düğmeler pencereyi küçültür, kaplar ve kapatır", async () => {
    const { kabuk } = sahteKabuk();
    await ac(kabuk);

    await userEvent.click(screen.getByRole("button", { name: "Simge durumuna küçült" }));
    expect(kabuk.pencereyiKucult).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Ekranı kapla" }));
    expect(kabuk.pencereyiKapla).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(kabuk.pencereyiKapat).toHaveBeenCalledOnce();
  });

  it("düğmelere klavyeyle ulaşılır ve Enter ile basılır", async () => {
    const { kabuk } = sahteKabuk();
    await ac(kabuk);

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(kabuk.pencereyiKucult).toHaveBeenCalledOnce();
  });

  it("şeridin her yerinden sürüklenir", async () => {
    await ac(sahteKabuk().kabuk);

    expect(serit().getAttribute("data-tauri-drag-region")).toBe("deep");
  });

  it("ekran kaplanınca ortadaki düğme önceki boyuta getirir", async () => {
    const { kabuk, durum } = sahteKabuk();
    await ac(kabuk);

    durum.kaplamis = true;
    await act(async () => fireEvent(window, new Event("resize")));

    expect(screen.getByRole("button", { name: "Önceki boyuta getir" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ekranı kapla" })).toBeNull();
  });

  it("pencere odaktan çıkınca soluklaşır, dönünce düzelir", async () => {
    await ac(sahteKabuk().kabuk);
    expect(serit().className).not.toContain("odak-disi");

    act(() => void fireEvent.blur(window));
    expect(serit().className).toContain("odak-disi");

    act(() => void fireEvent.focus(window));
    expect(serit().className).not.toContain("odak-disi");
  });

  it("çerçeveyi sistem çiziyorsa düğme ve sürükleme alanı eklemez", async () => {
    await ac(sahteKabuk({ kendiCercevesi: false, kaplamis: false }).kabuk);

    expect(screen.getAllByRole("button").map((d) => d.textContent)).toEqual(["Menü"]);
    expect(serit().hasAttribute("data-tauri-drag-region")).toBe(false);
  });
});
