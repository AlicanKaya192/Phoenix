import { expect, it } from "vitest";
import { alintiliMesaj } from "./alinti";

const EK = "[Phoenix] Change only the quoted part and keep the rest as it is.";

it("sends the chosen part as a quote, an empty line, the comment and what it is for", () => {
  expect(alintiliMesaj("Testleri yaz | tests/a.py", "  Önce bunu yap ")).toBe(
    `> Testleri yaz | tests/a.py\n\nÖnce bunu yap\n\n${EK}`,
  );
});

it("keeps every line of the chosen part inside the quote", () => {
  expect(alintiliMesaj("bir\n\niki", "x").split("\n\n")[0]).toBe("> bir\n>\n> iki");
});
