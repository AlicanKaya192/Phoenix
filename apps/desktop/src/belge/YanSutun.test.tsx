import { render, screen } from "@testing-library/react";
import { type ReactNode, useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePanelGenisligi } from "./PanelKenari";
import type { PanelAdi } from "./panelGenisligi";
import { YanSutun } from "./YanSutun";

const acildi = vi.fn();

function Panel({ ad, children }: { ad: PanelAdi; children?: ReactNode }) {
  const { stil, kenar } = usePanelGenisligi(ad);
  useEffect(() => acildi(ad), [ad]);
  return (
    <aside aria-label={ad} style={stil}>
      {kenar}
      {children}
    </aside>
  );
}

const terminal = <Panel ad="terminal" />;
const panel = (ad: PanelAdi) => ({ ad, icerik: <Panel key={ad} ad={ad} /> });

beforeEach(() => {
  localStorage.clear();
  acildi.mockClear();
});

describe("the column beside the chat", () => {
  it("is not there while nothing is in it", () => {
    const { container } = render(<YanSutun panel={null} terminal={null} />);
    expect(container.childElementCount).toBe(0);
  });

  it("has one edge for all that is in it", () => {
    render(<YanSutun panel={panel("fark")} terminal={terminal} />);
    expect(screen.getAllByRole("separator")).toHaveLength(1);
    expect(screen.getAllByRole("complementary")).toHaveLength(2);
  });

  it("leaves the terminal as it is when a panel comes over it, and the panel when it goes", () => {
    const { rerender } = render(<YanSutun panel={null} terminal={terminal} />);
    rerender(<YanSutun panel={panel("fark")} terminal={terminal} />);
    rerender(<YanSutun panel={panel("fark")} terminal={null} />);
    rerender(<YanSutun panel={panel("fark")} terminal={terminal} />);
    expect(acildi.mock.calls.flat()).toEqual(["terminal", "fark", "terminal"]);
  });

  it("remembers a width for each panel", () => {
    localStorage.setItem("phoenix.panel", JSON.stringify({ fark: 700, terminal: 500 }));
    const { container, rerender } = render(<YanSutun panel={null} terminal={terminal} />);
    const genislik = () =>
      (container.firstElementChild as HTMLElement).style.getPropertyValue("--panel");
    expect(genislik()).toBe("500px");
    rerender(<YanSutun panel={panel("fark")} terminal={terminal} />);
    expect(genislik()).toBe("700px");
  });
});
