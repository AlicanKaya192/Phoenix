import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Logo } from "./Logo";

describe("Logo", () => {
  it("draws the three shapes of the brand file at the asked size", () => {
    render(<Logo size={48} />);

    const logo = screen.getByRole("img", { name: "Phoenix" });
    expect(logo.getAttribute("width")).toBe("48");
    expect(logo.querySelectorAll("path")).toHaveLength(3);
  });

  it("keeps the brand file's even-odd fill, so the eye stays open", () => {
    render(<Logo size={48} />);

    const rules = [...screen.getByRole("img").querySelectorAll("path")].map((path) =>
      path.getAttribute("fill-rule"),
    );
    expect(rules).toEqual(["evenodd", null, null]);
  });

  it("gives each instance its own gradient, so several can share a page", () => {
    render(
      <>
        <Logo size={16} />
        <Logo size={16} />
      </>,
    );

    const ids = screen.getAllByRole("img").map((logo) => logo.querySelector("linearGradient")?.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("uses one colour when asked to", () => {
    render(<Logo size={16} tekRenk="var(--fg)" />);

    const fills = [...screen.getByRole("img").querySelectorAll("path")].map((path) =>
      path.getAttribute("fill"),
    );
    expect(new Set(fills)).toEqual(new Set(["var(--fg)"]));
  });
});
