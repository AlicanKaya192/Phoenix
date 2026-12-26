import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { kenar, SahteCekirdek, uygulamayiAc } from "../komutlar/sahteUygulama";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { Request } from "../protokol/uretilen/Request";
import { ORNEK_LISTE } from "../rutin/ornekRutinler";

beforeEach(() => localStorage.clear());

const rapor = (agent: AgentReport["agent"], pays_by_use?: boolean): AgentReport => ({
  agent,
  state: { status: "ready" },
  version: null,
  pays_by_use,
});

function cekirdek(...agents: AgentReport[]): SahteCekirdek {
  const sahte = new SahteCekirdek();
  const { istek } = sahte;
  sahte.istek = async (gelen: Request) => {
    if (gelen.method === "agent_status") {
      return { type: "agent_status", agents };
    }
    return gelen.method === "routines"
      ? { type: "routines", reply: { kind: "listing", listing: ORNEK_LISTE } }
      : istek(gelen);
  };
  return sahte;
}

it.each([
  ["with a membership", [rapor("claude", false)], false],
  ["when Claude does not say how it is paid for", [rapor("claude")], false],
  ["when another program is the one that is paid for", [rapor("codex", true)], false],
  ["with a key", [rapor("claude", true)], true],
])("an amount of money is shown only to who pays by use: %s", async (_, raporlar, gorunur) => {
  await uygulamayiAc("tr", undefined, cekirdek(...raporlar));
  await userEvent.click(kenar().getByRole("button", { name: /^Zamanlanmış görevler/ }));
  await screen.findByText("Gece testleri", { selector: "b" });
  expect(screen.queryByRole("columnheader", { name: "Tahmini tutar" }) !== null).toBe(gorunur);

  await userEvent.click(screen.getByRole("button", { name: "Ayarlar" }));
  await userEvent.click(await screen.findByRole("button", { name: "Hafıza" }));
  await screen.findByText("Günlük sınır");
  expect(screen.queryByRole("group", { name: "Günlük sınır" }) === null).toBe(gorunur);
});
