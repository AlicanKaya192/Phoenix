import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Oge } from "../durum/sohbet";
import { Akis } from "../sohbet/Akis";
import { AlintiAlani, type AlintiIslevleri } from "./AlintiAlani";
import { kutuyuKoy, sec } from "./secimTesti";

const OGELER: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Testler geçti mi?" },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "gemini",
    alt: "",
    parcalar: [{ tur: "metin", metin: "Evet, **hepsi** geçti." }],
  },
];

function ac(islevler: AlintiIslevleri = { alintila: vi.fn(), yanSor: vi.fn() }) {
  render(
    <>
      <AlintiAlani {...islevler}>
        <Akis ogeler={OGELER} />
      </AlintiAlani>
      <textarea aria-label="Mesaj" />
      <p>Başka yer</p>
    </>,
  );
  return islevler;
}

const cubuk = () => screen.queryByRole("toolbar", { name: "Seçilen yazı" });

beforeEach(() => kutuyuKoy({ left: 40, top: 300, bottom: 320 }));

describe("AlintiAlani", () => {
  it.each(["Testler geçti mi?", "hepsi"])("shows the bar over the selected words %j", (yazi) => {
    ac();
    expect(cubuk()).toBeNull();

    sec(yazi);

    expect(
      within(cubuk() as HTMLElement)
        .getAllByRole("button")
        .map((d) => d.textContent),
    ).toEqual(["Yan sohbette sor", "Alıntıla"]);
    expect(cubuk()?.style.left).toBe("40px");
    expect(cubuk()?.style.top).toBe("292px");
  });

  it("hands over the selected words and goes away", async () => {
    const { alintila, yanSor } = ac();
    sec("hepsi");
    await userEvent.click(screen.getByRole("button", { name: "Alıntıla" }));
    expect(alintila).toHaveBeenCalledExactlyOnceWith("hepsi");
    expect(cubuk()).toBeNull();

    sec("Testler");
    await userEvent.click(screen.getByRole("button", { name: "Yan sohbette sor" }));
    expect(yanSor).toHaveBeenCalledExactlyOnceWith("Testler");
    expect(alintila).toHaveBeenCalledTimes(1);
  });

  it("does not show for words outside the messages", () => {
    ac();
    sec("Başka yer");
    expect(cubuk()).toBeNull();
  });

  it("goes away with the selection", () => {
    ac();
    sec("hepsi");
    act(() => {
      document.getSelection()?.removeAllRanges();
      document.dispatchEvent(new Event("selectionchange"));
    });
    expect(cubuk()).toBeNull();
  });

  it("goes away when the words are scrolled, and only then", () => {
    ac();
    sec("hepsi");
    fireEvent.scroll(document.body);
    expect(cubuk()).toBeTruthy();

    kutuyuKoy({ left: 40, top: 280, bottom: 300 });
    fireEvent.scroll(document.body);
    expect(cubuk()).toBeNull();
  });

  it("goes away with Escape, which nothing else hears", () => {
    const baskasi = vi.fn();
    document.addEventListener("keydown", baskasi);
    ac();
    sec("hepsi");
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(cubuk()).toBeNull();
    expect(baskasi).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(baskasi).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", baskasi);
  });

  it("waits until the mouse has drawn the selection", () => {
    ac();
    fireEvent.pointerDown(screen.getByText("hepsi"));
    sec("hepsi");
    expect(cubuk()).toBeNull();
    fireEvent.pointerUp(document.body);
    expect(cubuk()).toBeTruthy();
  });

  it("is reached with Tab and pressed with the keyboard", async () => {
    const { yanSor } = ac();
    sec("hepsi");
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe("Yan sohbette sor");
    await userEvent.keyboard("{Enter}");
    expect(yanSor).toHaveBeenCalledExactlyOnceWith("hepsi");
  });

  it("draws only what can be done, and nothing where that is nothing", () => {
    ac({ alintila: vi.fn() });
    sec("hepsi");
    expect(screen.queryByRole("button", { name: "Yan sohbette sor" })).toBeNull();
    expect(screen.getByRole("button", { name: "Alıntıla" })).toBeTruthy();
  });

  it("does not show in a chat that is only read", () => {
    ac({});
    sec("hepsi");
    expect(cubuk()).toBeNull();
  });

  it("says why no more can be quoted", () => {
    ac({ alintila: vi.fn(), dolu: true });
    sec("hepsi");
    const dugme = screen.getByRole<HTMLButtonElement>("button", { name: "Alıntıla" });
    expect(dugme.disabled).toBe(true);
    expect(dugme.title).toBe("Bir mesaja en çok 5 alıntı eklenir");
  });
});
