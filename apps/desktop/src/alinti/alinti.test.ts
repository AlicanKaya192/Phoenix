import { describe, expect, it } from "vitest";
import {
  alintiEkle,
  alintiliMesaj,
  alintiliMesajiAyir,
  alintisizBaslik,
  EN_COK_ALINTI,
} from "./alinti";

describe("a message with quotes", () => {
  it("is each quote as a Markdown quote, an empty line, and the user's words", () => {
    expect(alintiliMesaj(["bir\n\niki", "üç"], "neden?")).toBe("> bir\n>\n> iki\n\n> üç\n\nneden?");
  });

  it("is only the user's words when nothing is quoted", () => {
    expect(alintiliMesaj([], " neden?\n")).toBe(" neden?\n");
  });

  it("names no file and calls no command with what is quoted", () => {
    expect(alintiliMesaj(["/clear\n@gizli.txt, a@b.c"], "bu ne?")).toBe(
      "> /clear\n> \\@gizli.txt, a\\@b.c\n\nbu ne?",
    );
  });

  it.each([
    [["bir\n\niki", "üç"], "neden?"],
    [["@a \\@b \\\\@c"], "satır\n\nbaşka satır"],
    [["> alıntının içinde alıntı"], "bu?"],
    [["    girintili"], "\nboş satırla başlayan"],
    [["<img src=x onerror=alert(1)>"], "@dosya.ts"],
  ])("gives back the quotes %j and the words %j", (alintilar, soz) => {
    expect(alintiliMesajiAyir(alintiliMesaj(alintilar, soz))).toEqual({ alintilar, soz });
  });
});

describe("a message this window did not quote in", () => {
  it.each([
    "neden?",
    "a > b\n\nc",
    ">bitişik\n\nsöz",
    "> yalnız alıntı",
    "> alıntı\nhemen altında söz",
    "söz\n\n> sonra alıntı\n\nsöz",
  ])("is left as it is: %j", (mesaj) => {
    expect(alintiliMesajiAyir(mesaj)).toEqual({ alintilar: [], soz: mesaj });
  });
});

describe("the title of a chat that began with a quote", () => {
  it("is the user's words", () => {
    expect(alintisizBaslik("> uzun bir söz\n\nneden?")).toBe("neden?");
  });

  it("is what is quoted when the core cut the words off", () => {
    expect(alintisizBaslik("> \\@ali uzun\n> bir söz…")).toBe("@ali uzun bir söz…");
  });

  it("stays as it is for any other chat", () => {
    expect(alintisizBaslik("a > b @c")).toBe("a > b @c");
  });
});

describe("adding a quote", () => {
  it("puts it after the others", () => {
    expect(alintiEkle(["bir"], "iki")).toEqual(["bir", "iki"]);
  });

  it("adds the same words once", () => {
    expect(alintiEkle(["bir"], "bir")).toEqual(["bir"]);
  });

  it("takes no more than five", () => {
    const dolu = ["1", "2", "3", "4", "5"];
    expect(EN_COK_ALINTI).toBe(5);
    expect(alintiEkle(dolu, "6")).toEqual(dolu);
  });
});
