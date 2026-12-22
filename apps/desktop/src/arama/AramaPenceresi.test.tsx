import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ARAMA } from "../uygulama/tasarimVerisi";
import { AramaPenceresi } from "./AramaPenceresi";

it("narrows the results down to the local models too", async () => {
  const onAjan = vi.fn();
  render(
    <AramaPenceresi
      {...ARAMA}
      onSorgu={vi.fn()}
      onSecili={vi.fn()}
      onYalnizProje={vi.fn()}
      onAjan={onAjan}
      onAc={vi.fn()}
      onKapat={vi.fn()}
    />,
  );

  await userEvent.click(screen.getByRole("button", { name: /^Ajan: / }));
  await userEvent.click(screen.getByRole("menuitemradio", { name: "Yerel" }));

  expect(onAjan).toHaveBeenCalledExactlyOnceWith("local");
});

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
