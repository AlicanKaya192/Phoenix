import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { LaterMessage } from "../protokol/uretilen/LaterMessage";
import type { LaterRequest } from "../protokol/uretilen/LaterRequest";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { RoutineRequest } from "../protokol/uretilen/RoutineRequest";
import type { RoutineRun } from "../protokol/uretilen/RoutineRun";
import { ORNEK_LISTE } from "../rutin/ornekRutinler";
import { ORNEK_BEKLEYEN, ORNEK_SIMDI } from "../sonra/ornekSonra";
import { CanliUygulama, type Cekirdek } from "./CanliUygulama";
import type { Kabuk } from "./kabuk";

const SOHBET = "s-5";
const YARIN_SABAH = new Date(2026, 11, 19, 9).getTime();

/** A core with one chat, that keeps the messages for later as the real one does. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  bekleyenler: LaterMessage[] = [];
  calistirmalar: RoutineRun[] = [];
  izinli = true;
  reddet = false;
  #dinleyici: (olay: Event) => void = () => {};

  baslat = async () => {};
  olaylariTamamla = async () => {};
  olaylariDinle = (dinleyici: (olay: Event) => void) => {
    this.#dinleyici = dinleyici;
    return () => {};
  };
  yayinla(olay: Record<string, unknown>) {
    act(() =>
      this.#dinleyici({
        seq: 1,
        session_id: SOHBET,
        at_ms: ORNEK_SIMDI.getTime(),
        ...olay,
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
              title: "Ders bağlantıları",
              cwd: "C:/kod/odyssey",
              agent: "claude",
              started_at_ms: ORNEK_SIMDI.getTime(),
              last_event_at_ms: ORNEK_SIMDI.getTime(),
              running: false,
            },
          ],
        };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [
            { agent: "claude", state: { status: "ready" }, version: null },
            { agent: "codex", state: { status: "ready" }, version: null },
          ],
        };
      case "agent_quota":
        return { type: "agent_quota", quotas: [] };
      case "list_agent_history":
        return { type: "agent_history", entries: [] };
      case "project_changes":
        return { type: "project_changes", changes: null };
      case "routines":
        return {
          type: "routines",
          reply: { kind: "listing", listing: { ...ORNEK_LISTE, runs: this.calistirmalar } },
        };
      case "later_messages":
        return { type: "later_messages", reply: this.#sonra(istek.params.request) };
      default:
        return { type: "accepted" };
    }
  };

  #sonra(istek: LaterRequest) {
    if (istek.kind === "add") {
      if (this.reddet) {
        return { kind: "refused" as const, refusal: "holds_secret" as const };
      }
      const { session_id, text, at_ms } = istek;
      this.bekleyenler.push({ id: "m-1", session_id, text, at_ms, held: null });
    }
    if (istek.kind === "cancel") {
      this.bekleyenler = this.bekleyenler.filter(({ id }) => id !== istek.id);
    }
    return {
      kind: "listing" as const,
      messages: [...this.bekleyenler],
      quota: null,
      allowed: this.izinli,
    };
  }

  sonraIstekleri = () =>
    this.istekler
      .flatMap((istek) => (istek.method === "later_messages" ? [istek.params.request] : []))
      .filter(({ kind }) => kind !== "look");
  rutinIstekleri = () =>
    this.istekler
      .flatMap((istek): RoutineRequest[] =>
        istek.method === "routines" ? [istek.params.request] : [],
      )
      .filter(({ kind }) => kind !== "look");
  gonderilenler = () => this.istekler.filter(({ method }) => method === "send_message");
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

const tikla = async (ad: string | RegExp) =>
  userEvent.click(await screen.findByRole("button", { name: ad }));
const kutu = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });

async function sohbetiAc() {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => ORNEK_SIMDI} />);
  const kenar = within(await screen.findByRole("complementary"));
  await userEvent.click(await kenar.findByRole("button", { name: /^Ders bağlantıları/ }));
  await screen.findByRole("button", { name: "Mesajı zamanla" });
}

describe("a message for later, in the live app", () => {
  it.each(["{Enter}", "{Control>}{Enter}{/Control}"])(
    "is kept at %s, stands in the list and can be taken back before it goes out",
    async (tus) => {
      await sohbetiAc();
      await userEvent.type(kutu(), "Testleri çalıştır");
      await tikla("Mesajı zamanla");
      await tikla(/^Sabah/);
      expect(screen.getByText(/zamanlanan mesaj/)).toBeTruthy();
      await userEvent.type(kutu(), tus);

      const liste = await screen.findByRole("region", { name: "Zamanlanmış 1 mesaj" });
      expect(liste.textContent).toContain("Yarın 09:00");
      expect(cekirdek.sonraIstekleri()).toEqual([
        { kind: "add", session_id: SOHBET, text: "Testleri çalıştır", at_ms: YARIN_SABAH },
      ]);
      expect(cekirdek.gonderilenler()).toEqual([]);
      expect(kutu().value).toBe("");
      // The next message goes out at once again.
      expect(screen.queryByText(/zamanlanan mesaj/)).toBeNull();

      await userEvent.click(within(liste).getByRole("button", { name: "İptal" }));
      await waitFor(() =>
        expect(screen.queryByRole("region", { name: /^Zamanlanmış/ })).toBeNull(),
      );
    },
  );

  it("stays in the composer when the core refuses it, with the reason", async () => {
    cekirdek.reddet = true;
    await sohbetiAc();
    await userEvent.type(kutu(), "anahtar");
    await tikla("Mesajı zamanla");
    await tikla(/^Sabah/);
    await userEvent.type(kutu(), "{Enter}");

    expect(await screen.findByText(/şifre ya da anahtara benzeyen/)).toBeTruthy();
    expect(kutu().value).toBe("anahtar");
  });

  it("offers no time where the policy file forbids it", async () => {
    cekirdek.izinli = false;
    await sohbetiAc();
    await tikla("Mesajı zamanla");

    expect(await screen.findByText(/zamanlanmış mesajlara izin vermiyor/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Sabah/ })).toBeNull();
  });

  it("is not offered for a chat that has not begun", async () => {
    render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => ORNEK_SIMDI} />);
    await screen.findByRole("complementary");

    expect(screen.queryByRole("button", { name: "Mesajı zamanla" })).toBeNull();
  });
});

describe("the chat of a run that waits for usage", () => {
  it("shows the wait, the other agent's usage as unknown, and lets the user stop it", async () => {
    cekirdek.calistirmalar = [ORNEK_BEKLEYEN];
    await sohbetiAc();
    cekirdek.yayinla({ type: "user_message", text: "Kırık bağlantıları tara" });

    const bant = (await screen.findByText("Görev bekliyor")).parentElement;
    expect(bant?.textContent).toContain("doldu, yenilenme: bugün 17:00");
    expect(bant?.textContent).toContain("Codexbilinmiyor");
    await tikla("Görevi durdur");

    expect(cekirdek.rutinIstekleri()).toEqual([{ kind: "stop_run", run_id: "baglanti-1" }]);
  });

  it("says nothing of a wait in any other chat", async () => {
    cekirdek.calistirmalar = [{ ...ORNEK_BEKLEYEN, session_id: "s-baska" }];
    await sohbetiAc();

    expect(screen.queryByText("Görev bekliyor")).toBeNull();
    expect(screen.queryByText(/bu sohbeti başlattı/)).toBeNull();
  });
});
