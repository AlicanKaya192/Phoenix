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
interface Hal {
  olaylar: Event[] | null;
  yan?: "bos" | "web" | "baska";
}
const kur = (ilk: Hal) =>
  renderHook(
    ({ olaylar, yan = "bos" }: Hal) => useWebAcilisi({ oturum: "s-1", olaylar, yan, onAc }),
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

  it("takes no other panel's place, and comes up with the next step once that is closed", () => {
    const olaylar = dedi("http://localhost:5173/");
    const { rerender } = kur({ olaylar, yan: "baska" });
    rerender({ olaylar, yan: "bos" });
    expect(onAc).not.toHaveBeenCalled();
    rerender({ olaylar: dedi("http://localhost:5173/a"), yan: "bos" });
    expect(onAc).toHaveBeenCalledOnce();
  });

  it("does not come back for a page named while the web was already beside the chat", () => {
    const { rerender } = kur({ olaylar: dedi("http://localhost:5173/"), yan: "web" });
    rerender({ olaylar: dedi("http://localhost:5173/a"), yan: "bos" });
    expect(onAc).not.toHaveBeenCalled();
  });

  it("stays away from a chat nobody works in, and where the user wants none", () => {
    kur({ olaylar: null });
    webTercihiniKaydet(false);
    kur({ olaylar: dedi("http://localhost:5173/") });
    expect(onAc).not.toHaveBeenCalled();
  });
});
