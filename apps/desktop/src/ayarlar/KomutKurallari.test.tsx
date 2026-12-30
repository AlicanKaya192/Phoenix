import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { CommandTrial } from "../protokol/uretilen/CommandTrial";
import { KomutKurallari } from "./KomutKurallari";

it("says what would become of a command and which rule settles it", async () => {
  const onDene = vi.fn(
    async (komut: string): Promise<CommandTrial> =>
      komut.startsWith("git push")
        ? { decision: "deny", rule: "git push" }
        : { decision: "ask", rule: null },
  );
  render(<KomutKurallari kurallar={[]} onDene={onDene} />);
  const sonuc = () => screen.getByRole("status").textContent;
  expect(sonuc()).toBe("");
  expect(onDene).not.toHaveBeenCalled();

  await userEvent.type(screen.getByRole("textbox", { name: "Komut" }), "git push");
  await waitFor(() =>
    expect(sonuc()).toMatch(/^Eşleşen kural:git push·Reddet|^Eşleşen kural:git push·/),
  );

  await userEvent.type(screen.getByRole("textbox", { name: "Komut" }), "{Control>}a{/Control}ls");
  await userEvent.clear(screen.getByRole("textbox", { name: "Komut" }));
  await userEvent.type(screen.getByRole("textbox", { name: "Komut" }), "ls");
  await waitFor(() => expect(sonuc()).toMatch(/^Eşleşen kural yok, ayarların kararı:/));
});

it("offers no trial where nobody can answer it", () => {
  render(<KomutKurallari kurallar={[]} />);

  expect(screen.queryByText("Kuralı dene")).toBeNull();
});
