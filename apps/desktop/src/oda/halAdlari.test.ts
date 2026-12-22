import { describe, expect, it } from "vitest";
import { DILLER } from "../dil/dil";
import { ceviriler as yanYana } from "../yanYana/metinler";
import { ceviriler as harita } from "./harita/metinler";
import { ceviriler as oda } from "./metinler";

// The user meets one agent in the panes, in the list and on the map.
describe.each(DILLER)("what an agent does, in %s", (dil) => {
  const { haller } = oda[dil];

  it("is called the same on the map as in the list", () => {
    expect(harita[dil].haller).toEqual(haller);
  });

  // "Suspended" is left out: some languages write it differently of a session and of an agent.
  it("is called the same over a pane", () => {
    const { calisiyor, onay, sira, bosta } = yanYana[dil].haller;

    expect({ calisiyor, izin: onay, sirada: sira, bosta }).toEqual({
      calisiyor: haller.calisiyor,
      izin: haller.izin,
      sirada: haller.sirada,
      bosta: haller.bosta,
    });
  });
});
