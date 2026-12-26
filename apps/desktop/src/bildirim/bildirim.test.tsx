import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { Bildirim, BildirimKabugu } from "../uygulama/kabuk";
import { bekleyen } from "./bekleyen";
import { BEKLEME_MS, useBildirimler } from "./useBildirimler";

const SIMDI = new Date(2026, 11, 26, 21, 0).getTime();

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: SIMDI });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

let seq = 0;
const olay = (govde: Record<string, unknown>, at_ms = Date.now()): Event => {
  seq += 1;
  return { seq, session_id: "s-1", at_ms, ...govde } as Event;
};
const mesaj = () => olay({ type: "user_message", text: "gizli proje sözü" });
const bitti = (is_error = false) => olay({ type: "turn_finished", is_error });
const izin = (request_id: string, fingerprint = "iz") =>
  olay({ type: "permission_requested", request_id, fingerprint });
const cevap = (request_id: string) => olay({ type: "permission_resolved", request_id });

describe("what a chat waits for", () => {
  it.each<[string, () => Event[], ReturnType<typeof bekleyen>]>([
    ["nothing while the agent works", () => [mesaj()], null],
    ["is done", () => [mesaj(), bitti()], "bitti"],
    ["failed", () => [mesaj(), bitti(true)], "hata"],
    ["went on with the next message", () => [mesaj(), bitti(), mesaj()], null],
    ["asks", () => [mesaj(), izin("a")], "onay"],
    [
      "asks although another request was answered",
      () => [izin("a"), izin("b"), cevap("a")],
      "onay",
    ],
    ["was answered", () => [mesaj(), izin("a"), cevap("a")], null],
    ["was settled by a rule", () => [mesaj(), izin("a", "")], null],
    ["asks a question", () => [olay({ type: "question_asked", request_id: "s" })], "onay"],
    ["shows a plan", () => [olay({ type: "plan_proposed", request_id: "p" })], "onay"],
    ["lost its agent at work", () => [olay({ type: "agent_lost", interrupted: ["x"] })], "onay"],
    ["was ended by the user", () => [olay({ type: "session_ended", reason: "stopped" })], null],
    ["lost its agent", () => [olay({ type: "session_ended", reason: "agent_exited" })], "hata"],
  ])("%s", (_ad, olaylar, beklenen) => {
    expect(bekleyen(olaylar())).toBe(beklenen);
  });
});

describe("the notifications", () => {
  function kur(kollar: string[] = []) {
    const gosterilen: Bildirim[] = [];
    let tikla: (oturum: string) => void = () => {};
    const kabuk: BildirimKabugu = {
      goster: async (bildirim) => {
        gosterilen.push(bildirim);
        return true;
      },
      tiklaninca: async (haber) => {
        tikla = haber;
      },
    };
    const ac = vi.fn();
    const sohbetler = {
      baslik: (kimlik: string) => `Sohbet ${kimlik}`,
      kolMu: (kimlik: string) => kollar.includes(kimlik),
      ac,
    };
    const cizim = renderHook(
      ({ olaylar }: { olaylar: Record<string, Event[]> }) =>
        useBildirimler(kabuk, new Map(Object.entries(olaylar)), sohbetler),
      { initialProps: { olaylar: {} } },
    );
    const olsun = (olaylar: Record<string, Event[]>) => cizim.rerender({ olaylar });
    const bekle = () => act(() => vi.advanceTimersByTimeAsync(BEKLEME_MS));
    return { gosterilen, ac, cizim, olsun, bekle, tikla: (kimlik: string) => tikla(kimlik) };
  }

  it("tell which chat is done or asks, and nothing of what was said", async () => {
    const { gosterilen, olsun, bekle } = kur();
    olsun({ "s-1": [mesaj(), bitti()], "s-2": [mesaj(), izin("a")] });
    await bekle();

    expect(gosterilen).toEqual([
      { title: "Sohbet s-1", text: "Bitti", session_id: "s-1", silent: false },
      { title: "Sohbet s-2", text: "Onayını bekliyor", session_id: "s-2", silent: false },
    ]);
  });

  it("say nothing of what was settled meanwhile, of a record, or twice", async () => {
    const { gosterilen, olsun, bekle } = kur();
    const ilk = [mesaj(), izin("a")];
    olsun({ "s-1": ilk });
    olsun({ "s-1": [...ilk, cevap("a")] });
    await bekle();
    olsun({ "s-2": [olay({ type: "turn_finished", is_error: false }, SIMDI - 3_600_000)] });
    await bekle();
    expect(gosterilen).toEqual([]);

    const son = [...ilk, cevap("a"), bitti()];
    olsun({ "s-1": son });
    await bekle();
    olsun({ "s-1": [...son] });
    await bekle();
    expect(gosterilen).toHaveLength(1);
  });

  it("leave a thread that is done to the chat it belongs to, but not its question", async () => {
    const { gosterilen, olsun, bekle } = kur(["kol"]);
    olsun({ kol: [mesaj(), bitti()] });
    await bekle();
    expect(gosterilen).toEqual([]);

    olsun({ kol: [mesaj(), izin("k")] });
    await bekle();
    expect(gosterilen.map(({ session_id }) => session_id)).toEqual(["kol"]);
  });

  it("open the chat that is clicked", () => {
    const { ac, tikla } = kur();
    tikla("s-2");
    expect(ac.mock.calls).toEqual([["s-2"]]);
  });

  it("stop with the switch, which is on until then and is kept", async () => {
    const { gosterilen, cizim, olsun, bekle } = kur();
    expect(cizim.result.current?.acik).toBe(true);
    act(() => cizim.result.current?.onDegistir(false));
    olsun({ "s-1": [mesaj(), bitti()] });
    await bekle();
    expect(gosterilen).toEqual([]);

    cizim.unmount();
    expect(kur().cizim.result.current?.acik).toBe(false);
  });

  it("are not offered where the shell can show none", () => {
    const sohbetler = { baslik: () => "", kolMu: () => false, ac: () => {} };
    const { result } = renderHook(() => useBildirimler(undefined, new Map(), sohbetler));
    expect(result.current).toBeNull();
  });
});
