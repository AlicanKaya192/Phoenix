import { expect, it } from "vitest";
import css from "./ada.css?raw";

// The settings page is a column that scrolls; what may shrink in it, and hides what does not
// fit, shrinks to nothing first. The test page draws nothing, so the rule is read.
it("the small desktop keeps its height on a page longer than the window", () => {
  const bas = css.indexOf("\n.ada-masa {");
  const kural = css.slice(bas, css.indexOf("}", bas));

  expect(kural).toContain("height: 120px");
  expect(kural).toContain("flex: none");
});
