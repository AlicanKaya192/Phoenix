import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Istemci } from "../protokol/istemci";
import { useYanSoru } from "./useYanSoru";

describe("the chat beside the work", () => {
  it("is told what Phoenix did itself, at its start and later", async () => {
    const istek = vi.fn(async () => ({ type: "done" }) as never);
    const baslat = vi.fn(async () => ({ kimlik: "yan", ajan: "claude" as const }));
    const { result } = renderHook(() =>
      useYanSoru({
        cekirdek: { istek } as Pick<Istemci, "istek">,
        olaylar: new Map(),
        is: { sira: 1, soz: "Raporu yaz." },
        baslat,
        sormadan: true,
      }),
    );
    await act(async () => result.current.sor("Fragmanı aç.", "YouTube is open."));
    expect(baslat).toHaveBeenCalledWith("Fragmanı aç.", "Raporu yaz.", "YouTube is open.");
    await act(async () => result.current.sor("Sesini aç."));
    await act(async () => result.current.sor("Şimdi de haritayı aç.", "The map is open."));
    const gonderilen = { session_id: "yan", delivery: "queue" };
    expect(istek.mock.calls).toEqual([
      [{ method: "send_message", params: { ...gonderilen, text: "Sesini aç." } }],
      [
        {
          method: "send_message",
          params: {
            ...gonderilen,
            text: "Şimdi de haritayı aç.",
            spoken: { goes_ahead: true, aside: "The map is open." },
          },
        },
      ],
    ]);
  });
});
