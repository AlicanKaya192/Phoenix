import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BaglantiAcBaglami } from "../sohbet/AjanMesaji";
import { NotMetni } from "./NotYazisi";
import { baslikVeKalan, govde } from "./notMetni";

function ciz(metin: string, baglar: { target: string; path: string | null }[] = []) {
  const onSec = vi.fn();
  const disaridaAc = vi.fn();
  const { container } = render(
    <BaglantiAcBaglami value={disaridaAc}>
      <NotMetni metin={metin} baglar={baglar} onSec={onSec} />
    </BaglantiAcBaglami>,
  );
  return { container, onSec, disaridaAc };
}

describe("a note's text", () => {
  it("is never run as HTML and loads no picture", () => {
    const { container } = ciz(
      '<script>window.calisti = 1</script>\n\n<img src="https://ornek.invalid/x.png" onerror="alert(1)">\n\n<iframe src="https://ornek.invalid"></iframe>\n\n![harita](https://ornek.invalid/y.png)',
    );

    expect(container.querySelector("script, img, iframe, [onerror]")).toBeNull();
    expect(container.textContent).toContain("<script>window.calisti = 1</script>");
    expect(container.textContent).toContain("harita");
    expect("calisti" in window).toBe(false);
  });

  it("drops addresses that would run something", () => {
    const { container } = ciz("[bas](javascript:alert(1)) [veri](data:text/html,x)");

    const adresler = [...container.querySelectorAll("a")].map((bag) => bag.getAttribute("href"));
    expect(adresler).toEqual(["", ""]);
  });

  it("opens an outside link in the browser, not in the window", async () => {
    const { disaridaAc } = ciz("[site](https://ornek.invalid/a)");
    await userEvent.click(screen.getByRole("link", { name: "site" }));

    expect(disaridaAc).toHaveBeenCalledWith("https://ornek.invalid/a");
  });

  it("leads from one note to another by the names the core resolved", async () => {
    const { onSec } = ciz("[[İstanbul planı|plan]] ve [[yok]] ama `[[kod]]`", [
      { target: "İstanbul planı", path: "gezi/İstanbul planı.md" },
      { target: "yok", path: null },
    ]);
    await userEvent.click(screen.getByRole("button", { name: "plan" }));

    expect(onSec).toHaveBeenCalledWith("gezi/İstanbul planı.md");
    expect(screen.getByText("yok").title).toBe("Böyle bir not yok");
    expect(screen.getByText("[[kod]]").tagName).toBe("CODE");
  });

  it("does not let a hand-written address pass for a note the core did not name", () => {
    ciz("[tuzak](phoenix-not:..%2F..%2Fgizli) [bozuk](phoenix-not:%E0%A4%A)");

    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("the parts of a note", () => {
  it("are the fields, the title and the rest", () => {
    const metin = govde("---\ntags: [a]\n---\n\n# Başlık\n\nMetin\n");

    expect(baslikVeKalan(metin)).toEqual({ baslik: "# Başlık", kalan: "\nMetin\n" });
  });

  it("have no title where the note starts otherwise", () => {
    expect(baslikVeKalan("Metin\n\n# Sonra")).toEqual({ baslik: "", kalan: "Metin\n\n# Sonra" });
    expect(baslikVeKalan("## Alt başlık").baslik).toBe("");
    expect(govde("--- değil\nmetin")).toBe("--- değil\nmetin");
  });
});
