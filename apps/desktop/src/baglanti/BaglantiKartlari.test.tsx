import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DilBaglami } from "../dil/dil";
import { KURULUM_SAYFASI } from "../ortak/ajanlar";
import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { AgentState } from "../protokol/uretilen/AgentState";
import { BaglantiKartlari } from "./BaglantiKartlari";

function rapor(agent: AgentKind, state: AgentState, version: string | null = null): AgentReport {
  return { agent, state, version };
}

function ac(raporlar: AgentReport[], oturumVar = false, dil: "tr" | "en" = "tr") {
  const eylemler = {
    onGiris: vi.fn(),
    onSayfaAc: vi.fn(),
    onBasla: vi.fn(),
    onYenidenTara: vi.fn(),
    onKlasorSec: vi.fn(),
  };
  render(
    <DilBaglami value={dil}>
      <BaglantiKartlari raporlar={raporlar} oturumVar={oturumVar} {...eylemler} />
    </DilBaglami>,
  );
  return eylemler;
}

const kart = (ad: string) => within(screen.getByRole("article", { name: ad }));

describe("the connection cards", () => {
  it("leads to the CLI's own sign-in when nobody is signed in", async () => {
    const { onGiris } = ac([rapor("claude", { status: "login_required" }, "2.1.332")]);
    const claude = kart("Claude Code");

    expect(claude.getByText("2.1.332 · bulundu")).toBeTruthy();
    expect(claude.getByText("Giriş gerekli")).toBeTruthy();
    expect(
      claude.getByText(
        "Giriş, Claude Code'un kendi ekranında yapılır. Bitince kart kendiliğinden yenilenir.",
      ),
    ).toBeTruthy();
    await userEvent.click(claude.getByRole("button", { name: /Giriş için terminali aç/ }));

    expect(onGiris).toHaveBeenCalledWith("claude");
  });

  it("opens the install page of a CLI that is missing, and installs nothing itself", async () => {
    const { onSayfaAc } = ac([rapor("codex", { status: "cli_missing" })]);
    const codex = kart("Codex CLI");

    expect(codex.getByText("PATH içinde yok")).toBeTruthy();
    expect(codex.getByText("Kurulu değil")).toBeTruthy();
    await userEvent.click(codex.getByRole("button", { name: /Kurulum sayfasını aç/ }));

    expect(onSayfaAc).toHaveBeenCalledWith(KURULUM_SAYFASI.codex.kurulum);
  });

  it("tells both versions when the installed one is too old, and shows how to update", async () => {
    const { onSayfaAc, onBasla } = ac([
      rapor("claude", { status: "version_unsupported", installed: "2.0.9", minimum: "2.1.332" }),
    ]);
    const claude = kart("Claude Code");

    expect(claude.getByText("2.0.9 · bulundu")).toBeTruthy();
    expect(claude.getByText("Sürüm desteklenmiyor")).toBeTruthy();
    expect(claude.getByText(/^Kurulu 2\.0\.9, gereken en az 2\.1\.332\./)).toBeTruthy();
    await userEvent.click(claude.getByRole("button", { name: /Nasıl güncellerim/ }));

    expect(onSayfaAc).toHaveBeenCalledWith(KURULUM_SAYFASI.claude.guncelleme);
    expect(onBasla).not.toHaveBeenCalled();
  });

  it("connects an untested version only when the user accepts the warning", async () => {
    const { onBasla } = ac([
      rapor("codex", { status: "version_untested", installed: "0.184.0", newest_known: "0.179.0" }),
    ]);
    const codex = kart("Codex CLI");

    expect(codex.getByText("Sürüm denenmemiş")).toBeTruthy();
    expect(codex.getByText(/^Denenen en yeni sürüm 0\.179\.0\./)).toBeTruthy();
    await userEvent.click(codex.getByRole("button", { name: /Uyarıyla bağlan/ }));

    expect(onBasla).toHaveBeenCalledWith("codex");
  });

  it("starts with an agent that is ready, the only card that is lit", async () => {
    const { onBasla } = ac([
      rapor("claude", { status: "ready" }, "2.1.332"),
      rapor("codex", { status: "cli_missing" }),
    ]);
    const claude = kart("Claude Code");

    expect(claude.getByText("2.1.332 · giriş yapıldı")).toBeTruthy();
    expect(claude.getByText("Hazır")).toBeTruthy();
    expect(document.querySelectorAll(".bag-yanik")).toHaveLength(1);
    await userEvent.click(claude.getByRole("button", { name: /Claude ile başla/ }));

    expect(onBasla).toHaveBeenCalledWith("claude");
  });

  it("gives each card one button, and scans all of them again from the heading", async () => {
    const { onYenidenTara } = ac([
      rapor("claude", { status: "login_required" }),
      rapor("codex", { status: "cli_missing" }),
    ]);

    for (const ad of ["Claude Code", "Codex CLI"]) {
      expect(kart(ad).getAllByRole("button")).toHaveLength(1);
    }
    await userEvent.click(screen.getByRole("button", { name: "Yeniden tara" }));

    expect(onYenidenTara).toHaveBeenCalledOnce();
  });

  it("introduces Phoenix and asks for a folder before the first session", async () => {
    const { onKlasorSec } = ac([rapor("claude", { status: "login_required" })]);

    expect(screen.getByRole("region", { name: "Başlamak için bir ajan bağla" })).toBeTruthy();
    expect(screen.queryByText("Şu an bağlı ajan yok")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Klasör seç" }));

    expect(onKlasorSec).toHaveBeenCalledOnce();
  });

  it("says the sessions are kept when agents were lost after some work", () => {
    ac([rapor("claude", { status: "login_required" })], true);

    expect(screen.getByRole("region", { name: "Bir ajan bağla" })).toBeTruthy();
    expect(screen.getByText("Şu an bağlı ajan yok")).toBeTruthy();
    expect(
      screen.getByText("Oturumların duruyor. Bir ajan bağlanınca kaldığın yerden sürdürürsün."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Klasör seç" })).toBeNull();
  });

  it("does not say that no agent is connected while one is", () => {
    ac([rapor("claude", { status: "ready" }), rapor("codex", { status: "cli_missing" })], true);

    expect(screen.queryByText("Şu an bağlı ajan yok")).toBeNull();
  });

  it("speaks the interface language", () => {
    ac([rapor("claude", { status: "login_required" }, "2.1.332")], false, "en");

    expect(kart("Claude Code").getByText("Sign-in needed")).toBeTruthy();
  });
});
