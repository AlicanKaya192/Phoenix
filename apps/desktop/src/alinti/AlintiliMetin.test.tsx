import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Oge } from "../durum/sohbet";
import { Akis } from "../sohbet/Akis";
import { Kuyruk } from "../sohbet/Kuyruk";
import { TasarimKipi } from "../uygulama/TasarimKipi";
import { AlintiEkleri } from "./AlintiEkleri";
import { alintiliMesaj } from "./alinti";

const mesaj = (metin: string): Oge[] => [{ tur: "kullanici", kimlik: 1, metin }];

describe("a message that was sent", () => {
  it("has what it quotes over the user's words", () => {
    const { container } = render(
      <Akis ogeler={mesaj(alintiliMesaj(["ilk\niki", "@ali"], "bu ne?"))} />,
    );
    const alintilar = [...container.querySelectorAll("blockquote")];
    expect(alintilar.map((alinti) => alinti.textContent)).toEqual(["ilk\niki", "@ali"]);
    expect(container.querySelector(".umsg")?.lastChild?.textContent).toBe("bu ne?");
  });

  it("runs nothing that is quoted", () => {
    const html = '<img src="x" onerror="alert(1)"><script>alert(2)</script>';
    const { container } = render(<Akis ogeler={mesaj(alintiliMesaj([html], "bu ne?"))} />);
    expect(container.querySelector("img, script")).toBeNull();
    expect(container.querySelector("blockquote")?.textContent).toBe(html);
  });

  it("looks as before when it quotes nothing", () => {
    const { container } = render(<Akis ogeler={mesaj("a > b\n\n> c")} />);
    expect(container.querySelector(".umsg")?.innerHTML).toBe("a &gt; b\n\n&gt; c");
  });
});

it("a message that waits is on its line without the marks of a quote", () => {
  render(<Kuyruk mesajlar={[{ kimlik: "1", metin: alintiliMesaj(["ilk"], "bu ne?") }]} />);
  const satir = screen.getByRole("listitem");
  expect(satir.textContent).toBe("1bu ne?");
  expect(within(satir).getByRole("img", { name: "Alıntı" }).title).toBe("ilk");
});

it("a quote of the message being written can be taken away", async () => {
  const onCikar = vi.fn();
  render(<AlintiEkleri alintilar={["bir", "iki"]} onCikar={onCikar} />);
  expect(
    within(screen.getByRole("list", { name: "Alıntılar" }))
      .getAllByRole("listitem")
      .map((satir) => satir.textContent),
  ).toEqual(["bir", "iki"]);
  await userEvent.click(screen.getByRole("button", { name: "Alıntıyı kaldır: iki" }));
  expect(onCikar).toHaveBeenCalledExactlyOnceWith("iki");
});

it("the design's page shows a quote that was sent, one that waits and one being written with", () => {
  const { container } = render(<TasarimKipi ekran="sohbet-alinti" />);
  expect(container.querySelector(".umsg blockquote")).toBeTruthy();
  expect(screen.getByRole("img", { name: "Alıntı" })).toBeTruthy();
  expect(screen.getByRole("list", { name: "Alıntılar" }).childElementCount).toBe(1);
});
