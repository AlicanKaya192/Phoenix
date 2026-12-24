import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IstekHatasi } from "../protokol/istemci";
import type { AskedModel } from "../protokol/uretilen/AskedModel";
import type { Request } from "../protokol/uretilen/Request";
import { tr } from "./metinler/tr";
import { ORNEK_CEKIRDEK } from "./ornekModeller";
import { SorulanModelSecimi } from "./SorulanModelSecimi";
import { sorulanAdi } from "./sorulanModel";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const OPUS: AskedModel = { agent: "claude", model: "opus-5.6" };

function ac(secili: AskedModel | null, istek = ORNEK_CEKIRDEK.istek) {
  const onSec = vi.fn();
  render(<SorulanModelSecimi cekirdek={{ istek }} etiket="Model" secili={secili} onSec={onSec} />);
  return onSec;
}

const saglayici = (ad: string) => screen.getByRole("button", { name: ad });

describe("whom Phoenix asks", () => {
  it.each([
    ["Claude", "claude", "Haiku 5.5", "haiku-5.5"],
    ["Codex", "codex", "GPT-6 mini", "gpt-6-mini"],
    ["Gemini", "gemini", "Gemini 4 Flash", "gemini-4-flash"],
    [tr.yerel, "local", "qwen3-coder:30b", "ollama/qwen3-coder:30b"],
  ])("can be any model of %s", async (ad, agent, modelAdi, model) => {
    const onSec = ac(null);

    await userEvent.click(saglayici(ad));
    // Looking at somebody's models chooses none of them.
    expect(onSec).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole("button", { name: `Model: ${tr.modelSec}` }));
    await userEvent.click(screen.getByRole("option", { name: modelAdi }));

    expect(onSec.mock.calls).toEqual([[{ agent, model }]]);
  });

  it("stays the chosen one until a model of somebody else is picked", async () => {
    const onSec = ac(OPUS);
    await screen.findByRole("button", { name: "Model: Opus 5.6" });
    expect(saglayici("Claude").getAttribute("aria-pressed")).toBe("true");

    await userEvent.click(saglayici("Codex"));
    await screen.findByRole("button", { name: `Model: ${tr.modelSec}` });
    await userEvent.click(saglayici("Claude"));

    await screen.findByRole("button", { name: "Model: Opus 5.6" });
    expect(onSec).not.toHaveBeenCalled();
  });

  it("is named by its id while no list has it", async () => {
    ac({ agent: "claude", model: "eski-model" });
    await screen.findByRole("button", { name: "Model: eski-model" });
    expect(sorulanAdi({ agent: "codex", model: "gpt-6" })).toBe("Codex · gpt-6");
  });

  it("says that no list came and asks again", async () => {
    let gelir = false;
    const istek = async (istenen: Request) => {
      if (!gelir) {
        throw new IstekHatasi({ code: "internal", message: "yok", agent_state: null });
      }
      return ORNEK_CEKIRDEK.istek(istenen);
    };
    ac(null, istek);
    await userEvent.click(saglayici("Gemini"));
    await screen.findByText(new RegExp(tr.alinamadi));

    gelir = true;
    await userEvent.click(screen.getByRole("button", { name: tr.yenidenDene }));
    await screen.findByRole("button", { name: `Model: ${tr.modelSec}` });
  });

  it("says where a model on this computer is switched on", async () => {
    ac(null, async (istenen) =>
      istenen.method === "find_local_models"
        ? { type: "local_models", local: { find: false, models: [], locked_by_policy: false } }
        : ORNEK_CEKIRDEK.istek(istenen),
    );
    await userEvent.click(saglayici(tr.yerel));
    await screen.findByText(new RegExp(tr.yerelKapali));
  });
});
