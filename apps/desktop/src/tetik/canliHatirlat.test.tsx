import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { kipiKaydet } from "../anaMenu/kip";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { TriggerRefusal } from "../protokol/uretilen/TriggerRefusal";
import { CanliUygulama, type Cekirdek } from "../uygulama/CanliUygulama";
import type { Kabuk } from "../uygulama/kabuk";
import { ORNEK_TETIKLER, SIMDI } from "./ornekTetikler";

const SOHBET = "s-1";
const SOZ = "Commit mesajlarını İngilizce yaz";

/** A core with one chat in a worktree of its project. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  liste = { ...ORNEK_TETIKLER, standing_on: true };
  ret: TriggerRefusal | null = null;
  projesiz = false;
  #dinleyici: (olay: Event) => void = () => {};

  baslat = async () => {};
  olaylariTamamla = async () => {};
  olaylariDinle = (dinleyici: (olay: Event) => void) => {
    this.#dinleyici = dinleyici;
    return () => {};
  };
  soyle(text: string) {
    act(() =>
      this.#dinleyici({
        seq: 1,
        session_id: SOHBET,
        at_ms: SIMDI.getTime(),
        type: "user_message",
        text,
      } as Event),
    );
  }

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "list_sessions":
        return {
          type: "sessions",
          sessions: [
            {
              session_id: SOHBET,
              title: "Depo bakımı",
              cwd: "C:/kod/odyssey/.wt/phoenix-1",
              agent: "claude",
              started_at_ms: SIMDI.getTime(),
              last_event_at_ms: SIMDI.getTime(),
              running: false,
              scratch: this.projesiz,
            },
          ],
        };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [{ agent: "claude", state: { status: "ready" }, version: null }],
        };
      case "agent_quota":
        return { type: "agent_quota", quotas: [] };
      case "list_agent_history":
        return { type: "agent_history", entries: [] };
      case "project_changes":
        return { type: "project_changes", changes: null };
      case "triggers":
        return {
          type: "triggers",
          reply:
            this.ret && istek.params.request.kind !== "look"
              ? { kind: "refused", refusal: this.ret }
              : { kind: "listing", listing: this.liste },
        };
      default:
        return { type: "accepted" };
    }
  };

  eklenenler = () =>
    this.istekler.flatMap((istek) =>
      istek.method === "triggers" && istek.params.request.kind === "add_standing"
        ? [istek.params.request]
        : [],
    );
}

const kabuk: Kabuk = {
  cekirdekBaglantisi: async () => ({ port: 1, token: "t" }),
  klasorSec: async () => null,
  disaridaAc: async () => {},
  acilistaBaslat: async () => false,
  acilistaBaslatAyarla: async () => {},
  girisTerminaliAc: async () => {},
  discordDurumu: async () => {},
  pencereDurumu: async () => ({ kendiCercevesi: true, kaplamis: false }),
  pencereyiKucult: async () => {},
  pencereyiKapla: async () => {},
  pencereyiKapat: async () => {},
};

let cekirdek: SahteCekirdek;
beforeEach(() => {
  localStorage.clear();
  cekirdek = new SahteCekirdek();
});

async function sohbetiAc() {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  const kenar = within(await screen.findByRole("complementary"));
  await userEvent.click(await kenar.findByRole("button", { name: /^Depo bakımı/ }));
  cekirdek.soyle(SOZ);
  await screen.findByText(SOZ);
}
const dugme = () => screen.queryByRole("button", { name: "Her turda hatırlat" });

describe("a message kept as a standing order", () => {
  it("holds in the whole project, not only in the chat's worktree", async () => {
    await sohbetiAc();
    await userEvent.click(await screen.findByRole("button", { name: "Her turda hatırlat" }));

    expect(await screen.findByText("Her turda hatırlatılacak")).toBeTruthy();
    expect(cekirdek.eklenenler()).toEqual([
      { kind: "add_standing", text: SOZ, folder: "C:/kod/odyssey" },
    ]);
    expect(dugme()).toBeNull();
  });

  it("says why it was not kept and can be tried again", async () => {
    cekirdek.ret = "too_long";
    await sohbetiAc();
    await userEvent.click(await screen.findByRole("button", { name: "Her turda hatırlat" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Metin fazla uzun.");

    cekirdek.ret = null;
    await userEvent.click(screen.getByRole("button", { name: "Her turda hatırlat" }));
    expect(await screen.findByText("Her turda hatırlatılacak")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["they are off", () => Object.assign(cekirdek.liste, { standing_on: false })],
    ["the policy file forbids them", () => Object.assign(cekirdek.liste, { allowed: false })],
    [
      "the chat has no project",
      () => {
        cekirdek.projesiz = true;
        kipiKaydet("sohbet");
      },
    ],
  ])("is not offered where %s", async (_, kur) => {
    kur();
    await sohbetiAc();
    await waitFor(() =>
      expect(cekirdek.istekler.some(({ method }) => method === "triggers")).toBe(true),
    );
    expect(dugme()).toBeNull();
  });
});
