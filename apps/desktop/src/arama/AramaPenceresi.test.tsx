import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ARAMA } from "../uygulama/tasarimVerisi";
import { AramaPenceresi } from "./AramaPenceresi";

it("marks the words that were found and draws a masked secret as one", () => {
  render(
    <AramaPenceresi
      {...ARAMA}
      onSorgu={vi.fn()}
      onSecili={vi.fn()}
      onYalnizProje={vi.fn()}
      onAjan={vi.fn()}
      onAc={vi.fn()}
      onKapat={vi.fn()}
    />,
  );

  const satir = screen.getByText("Mac derlemesi CI'da düşüyor").closest("[role=option]");
  expect(satir?.querySelector("mark")?.textContent).toBe("kaydırma");
  expect(satir?.querySelector(".ara-alt")?.textContent).toBe(
    "ODYSSEY_E2E_TOKEN=•••• maskelendi ile kaydırma testini yeniden çalıştırdım.",
  );
});
