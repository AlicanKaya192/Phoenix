import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import { TanimSecimi } from "./TanimSecimi";

afterEach(cleanup);

const IZIN = { read_files: true, write_files: true, run_commands: true, use_web: true };
const OKUR: AgentDefinition = {
  id: "okur",
  name: "Okur",
  role: "",
  permissions: IZIN,
  role_id: null,
  runs_on: { agent: "gemini", model: "gemini-4-flash" },
};
const tanimlar = {
  tanimlar: [OKUR],
  durumlar: [
    { definition_id: "okur", permissions: IZIN, agents: ["claude" as const, "gemini" as const] },
  ],
};

it("can be picked by the AI it runs with, whichever is chosen now", async () => {
  const onSec = vi.fn();
  render(<TanimSecimi tanimlar={tanimlar} ajan="codex" secili={null} onSec={onSec} />);

  await userEvent.click(screen.getByRole("button", { name: /Kim olarak çalışsın/ }));
  const secenek = screen.getByRole<HTMLButtonElement>("option", { name: /Okur/ });
  expect(secenek.disabled).toBe(false);
  expect(secenek.textContent).toContain("Gemini · gemini-4-flash");
  await userEvent.click(secenek);

  expect(onSec).toHaveBeenCalledWith(OKUR);
});
