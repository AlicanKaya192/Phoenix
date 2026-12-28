import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { useWebAcilisi } from "./useWebAcilisi";
import { webTercihiniKaydet } from "./webIsi";

const dedi = (text: string): Event[] => [
  { type: "user_message", text: "site yap", seq: 1, session_id: "s-1", at_ms: 0 } as Event,
  { type: "assistant_text", text, seq: 2, session_id: "s-1", at_ms: 0 } as Event,
];
const onAc = vi.fn();
const kur = (ilk: { olaylar: Event[] | null; yerBos?: boolean }) =>
  renderHook(
    ({ olaylar, yerBos = true }: { olaylar: Event[] | null; yerBos?: boolean }) =>
      useWebAcilisi({ oturum: "s-1", olaylar, yerBos, onAc }),
    { initialProps: ilk },
  );

beforeEach(() => {
  onAc.mockClear();
  localStorage.clear();
});

describe("a page an agent opens", () => {
  it("comes up once, and another one of another server again", () => {
    const { rerender } = kur({ olaylar: dedi("http://localhost:5173/") });
    expect(onAc).toHaveBeenCalledExactlyOnceWith({ tur: "yerel", adres: "http://localhost:5173/" });
    rerender({ olaylar: dedi("http://localhost:5173/giris") });
    expect(onAc).toHaveBeenCalledOnce();
    rerender({ olaylar: dedi("http://localhost:3000/") });
    expect(onAc).toHaveBeenCalledTimes(2);
  });

  it("takes no other panel's place, not even once that is closed", () => {
    const { rerender } = kur({ olaylar: dedi("http://localhost:5173/"), yerBos: false });
    rerender({ olaylar: dedi("http://localhost:5173/a"), yerBos: true });
    expect(onAc).not.toHaveBeenCalled();
  });

  it("stays away from a chat nobody works in, and where the user wants none", () => {
    kur({ olaylar: null });
    webTercihiniKaydet(false);
    kur({ olaylar: dedi("http://localhost:5173/") });
    expect(onAc).not.toHaveBeenCalled();
  });
});
