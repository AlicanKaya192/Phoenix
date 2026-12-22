import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { AjanModelMenusu, type ModelListesi } from "./AjanModelMenusu";

const CLAUDE: AgentReport = { agent: "claude", state: { status: "ready" }, version: null };
const CODEX: AgentReport = { agent: "codex", state: { status: "ready" }, version: null };
const OPUS: AgentModel = {
  id: "opus",
  name: "Opus",
  description: "Most capable",
  is_default: true,
};
const HAIKU: AgentModel = { id: "haiku", name: "Haiku", description: "Fastest", is_default: false };

function ac(
  ek: {
    raporlar?: AgentReport[];
    listeler?: [AjanTuru, ModelListesi][];
    secilenModel?: AgentModel;
  } = {},
) {
  const cagrilar = {
    onAjan: vi.fn(),
    onModel: vi.fn(),
    onListele: vi.fn(),
    onYenidenTara: vi.fn(),
    onHesaplar: vi.fn(),
  };
  render(
    <AjanModelMenusu
      raporlar={ek.raporlar ?? [CLAUDE, CODEX]}
      secilenAjan="claude"
      secilenModel={ek.secilenModel ?? null}
      listeler={new Map(ek.listeler)}
      {...cagrilar}
    />,
  );
  return cagrilar;
}

const HAZIR: [AjanTuru, ModelListesi] = ["claude", { durum: "hazir", modeller: [OPUS, HAIKU] }];
const dugme = (ad: RegExp | string) => screen.getByRole("button", { name: ad });
const basili = () =>
  within(screen.getByRole("group", { name: "Claude Code" }))
    .getAllByRole("button")
    .filter((oge) => oge.getAttribute("aria-pressed") === "true")
    .map((oge) => oge.title);

describe("the agent and model menu", () => {
  it("asks for the models of the agent it opens on, and of no other", () => {
    const { onListele } = ac();

    expect(onListele.mock.calls).toEqual([["claude"]]);
  });

  it("offers the default model while the list is on its way", () => {
    ac({ listeler: [["claude", { durum: "yukleniyor" }]] });

    expect(screen.getByText("Claude Code model listesini veriyor")).toBeTruthy();
    expect(basili()).toEqual(["Varsayılan model"]);
  });

  it("marks the CLI's default until another model is chosen", () => {
    ac({ listeler: [HAZIR] });

    expect(screen.getByText("2 model")).toBeTruthy();
    expect(basili()).toEqual(["Opus"]);
    expect(screen.queryByText("Varsayılan model")).toBeNull();
  });

  it("marks the chosen model instead of the default", () => {
    ac({ listeler: [HAZIR], secilenModel: HAIKU });

    expect(basili()).toEqual(["Haiku"]);
  });

  it("leaves the choice to the agent when its default is picked", async () => {
    const { onModel } = ac({ listeler: [HAZIR], secilenModel: HAIKU });

    await userEvent.click(dugme(/^Opus/));
    await userEvent.click(dugme(/^Haiku/));

    expect(onModel.mock.calls).toEqual([
      ["claude", null],
      ["claude", HAIKU],
    ]);
  });

  it("shows why an agent cannot start without choosing it or asking it anything", async () => {
    const { onAjan, onListele, onYenidenTara } = ac({
      raporlar: [CLAUDE, { ...CODEX, state: { status: "login_required" } }],
      listeler: [HAZIR],
    });

    await userEvent.click(dugme(/Codex CLI/));

    expect(screen.getByText(/^Codex CLI.* giriş yapılmamış$/)).toBeTruthy();
    expect(onAjan).not.toHaveBeenCalled();
    expect(onListele).not.toHaveBeenCalled();
    await userEvent.click(dugme("Yeniden dene"));
    expect(onYenidenTara).toHaveBeenCalledOnce();
  });

  it("is walked with the arrow keys, column by column", async () => {
    ac({ listeler: [HAZIR], secilenModel: HAIKU });
    expect(document.activeElement).toBe(dugme(/^Claude Code/));

    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(dugme(/Codex CLI/));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dugme(/^Haiku/));
    await userEvent.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(dugme(/^Opus/));
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(dugme(/^Claude Code/));
  });

  it("keeps the focus in the menu when the list is asked for again", async () => {
    const { onListele } = ac({ listeler: [["claude", { durum: "alinamadi" }]] });

    await userEvent.click(dugme("Yeniden dene"));

    expect(onListele).toHaveBeenCalledExactlyOnceWith("claude");
    expect(document.activeElement).toBe(dugme(/^Claude Code/));
  });
});
