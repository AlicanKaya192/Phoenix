import { afterEach, describe, expect, it } from "vitest";
import { cubukYeri, secilenMesaj } from "./secim";

afterEach(() => {
  document.body.replaceChildren();
});

/** A page with one flow in it; what is selected lies between the two texts. */
function sec(akis: string, bas: string, son = bas) {
  document.body.innerHTML = `<main id="akis">${akis}</main><p>akışın dışı</p>`;
  const bul = (yazi: string) => {
    const gezgin = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (gezgin.nextNode()) {
      const yer = (gezgin.currentNode as Text).data.indexOf(yazi);
      if (yer >= 0) {
        return { dugum: gezgin.currentNode, yer };
      }
    }
    throw new Error(`no such text: ${yazi}`);
  };
  const ilk = bul(bas);
  const sonuncu = bul(son);
  const secim = document.getSelection() as Selection;
  secim.setBaseAndExtent(ilk.dugum, ilk.yer, sonuncu.dugum, sonuncu.yer + son.length);
  return secilenMesaj(secim, document.getElementById("akis") as HTMLElement)?.yazi ?? null;
}

const ajan = (govde: string) => `<div class="amsg"><div class="mdmetin">${govde}</div></div>`;

describe("what is selected in the chat", () => {
  it("is part of an agent's words", () => {
    expect(sec(ajan("<p>Testler <strong>geçti</strong>, bitti.</p>"), "geçti", ", bit")).toBe(
      "geçti, bit",
    );
  });

  it("keeps the lines of paragraphs, lists and tables", () => {
    const govde =
      "<p>Bir\nsatır</p>\n<ul>\n<li>iki</li>\n<li>üç</li>\n</ul>\n<table><tbody><tr><td>a</td><td>b</td></tr></tbody></table>";
    expect(sec(ajan(govde), "Bir", "üç")).toBe("Bir satır\niki\nüç");
    expect(sec(ajan(govde.replace(">b<", ">son<")), "üç", "son")).toBe("üç\na\tson");
  });

  it("keeps the lines and the indents of code, and of what the user wrote", () => {
    expect(sec(ajan("<pre><code>if a:\n    b()\n\n    c()\n</code></pre>"), "if", "c()")).toBe(
      "if a:\n    b()\n\n    c()",
    );
    expect(sec('<div class="umsg">ilk\n\n  ikinci</div>', "ilk", "ikinci")).toBe("ilk\n\n  ikinci");
  });

  it("leaves out the cards and the buttons it goes over", () => {
    const akis = `<div class="amsg"><div class="mdmetin"><p>önce</p></div>
      <section class="perm"><p>rm -rf</p><button>Onayla</button></section>
      <div class="mdmetin"><p>sonra</p></div></div>`;
    expect(sec(akis, "önce", "sonra")).toBe("önce\nsonra");
  });

  it.each([
    ["a card", '<div class="amsg"><section class="perm"><p>rm -rf</p></section></div>', "rm -rf"],
    [
      "Markdown inside a card",
      '<div class="amsg"><section class="perm"><div class="mdmetin"><p>planım</p></div></section></div>',
      "planım",
    ],
    ["the page around the chat", ajan("<p>söz</p>"), "akışın dışı"],
    ["empty space", ajan("<p>söz   ara</p>"), "   "],
  ])("is nothing in %s", (_, akis, yazi) => {
    expect(sec(akis, yazi)).toBeNull();
  });

  it("is nothing while there is only a cursor", () => {
    sec(ajan("<p>söz</p>"), "söz");
    const secim = document.getSelection() as Selection;
    secim.collapseToStart();
    expect(secilenMesaj(secim, document.getElementById("akis") as HTMLElement)).toBeNull();
  });
});

describe("where the bar stands", () => {
  const pencere = { en: 1000, boy: 600 };
  const cubuk = { en: 200, boy: 40 };

  it("is over the start of what is selected", () => {
    expect(cubukYeri({ sol: 300, ust: 200, alt: 260 }, cubuk, pencere)).toEqual({
      sol: 300,
      ust: 152,
    });
  });

  it("is under it where there is no room above", () => {
    expect(cubukYeri({ sol: 300, ust: 60, alt: 120 }, cubuk, pencere)).toEqual({
      sol: 300,
      ust: 128,
    });
  });

  it("is within the window when what is selected is longer than that", () => {
    expect(cubukYeri({ sol: 300, ust: -500, alt: 900 }, cubuk, pencere)).toEqual({
      sol: 300,
      ust: 56,
    });
  });

  it("does not reach out of the window at the side", () => {
    expect(cubukYeri({ sol: 950, ust: 200, alt: 220 }, cubuk, pencere).sol).toBe(792);
  });
});
