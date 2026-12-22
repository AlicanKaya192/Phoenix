import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DiffHunk } from "../protokol/uretilen/DiffHunk";
import { FarkSatirlari } from "./FarkSatirlari";

const HUNK: DiffHunk = {
  old_start: 86,
  old_count: 2,
  new_start: 86,
  new_count: 2,
  heading: "class DersOynatici",
  lines: [
    { old_line: 86, new_line: 86, kind: "context", text: "def geri(self):" },
    { old_line: 87, new_line: null, kind: "removed", text: "  a = 1" },
    { old_line: null, new_line: 87, kind: "added", text: "  <b>a</b> = 2" },
    { old_line: null, new_line: null, kind: "no_final_newline", text: "" },
  ],
};

const satirlar = (kap: HTMLElement) =>
  [...kap.querySelectorAll(".dl")].map((satir) =>
    [...satir.children].map((parca) => parca.textContent).join("|"),
  );

describe("FarkSatirlari", () => {
  it("draws each line with its number and sign, below where the part begins", () => {
    const { container } = render(<FarkSatirlari hunks={[HUNK]} />);

    expect(satirlar(container)).toEqual([
      "||@@ −86,2 +86,2 @@ class DersOynatici",
      "86| |def geri(self):",
      "87|-|  a = 1",
      "87|+|  <b>a</b> = 2",
      "|\\|",
    ]);
  });

  it("shows markup in a file as the text it is", () => {
    const { container } = render(<FarkSatirlari hunks={[HUNK]} />);
    expect(container.querySelector("b")).toBeNull();
  });

  it("tells a removed line from the added one with the same number", () => {
    render(
      <FarkSatirlari
        hunks={[HUNK]}
        altinda={(yer) => yer.no === 87 && <i>{`${yer.taraf} yorum`}</i>}
      />,
    );
    expect(screen.getByText("eski yorum").previousElementSibling?.className).toContain("del");
    expect(screen.getByText("yeni yorum").previousElementSibling?.className).toContain("add");
  });

  it("does not name the part that begins the file", () => {
    const { container } = render(
      <FarkSatirlari hunks={[{ ...HUNK, old_start: 0, new_start: 1 }]} />,
    );
    expect(container.querySelector(".fark-bolum")).toBeNull();
  });
});
