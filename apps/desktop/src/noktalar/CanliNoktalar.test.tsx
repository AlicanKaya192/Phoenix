import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CheckpointInfo } from "../protokol/uretilen/CheckpointInfo";
import type { CheckpointRestore } from "../protokol/uretilen/CheckpointRestore";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { CanliNoktalar } from "./CanliNoktalar";

const SIMDI = new Date(2026, 11, 22, 14, 56);

function nokta(id: string, an: Date, ustune: Partial<CheckpointInfo> = {}): CheckpointInfo {
  return {
    id,
    taken_at_ms: an.getTime(),
    reason: "tool",
    session_id: "s-1",
    agent: "codex",
    files_changed: 2,
    left_out: 0,
    ...ustune,
  };
}

const ILK = nokta("n-1", new Date(2026, 11, 21, 9, 5, 7), { reason: "prompt", files_changed: 0 });
const SON = nokta("n-2", new Date(2026, 11, 22, 14, 53, 12));

class SahteCekirdek {
  noktalar = [SON, ILK];
  geriYukleme: CheckpointRestore | null = {
    outcome: "restored",
    safety_id: "n-3",
    left_alone: [],
  };

  istek = vi.fn(async (istek: Request): Promise<ResponseBody> => {
    switch (istek.method) {
      case "list_checkpoints":
        return { type: "checkpoints", checkpoints: this.noktalar };
      case "preview_checkpoint":
        return {
          type: "checkpoint_preview",
          changes: [
            {
              path: "app/oynatici.py",
              old_path: null,
              kind: "modified",
              added: 2,
              removed: 9,
              binary: false,
              hidden: false,
            },
          ],
        };
      case "restore_checkpoint":
        if (!this.geriYukleme) {
          throw new Error("git");
        }
        return { type: "checkpoint_restore", restore: this.geriYukleme };
      default:
        throw new Error(istek.method);
    }
  });

  sayi(method: Request["method"]): number {
    return this.istek.mock.calls.filter(([istek]) => istek.method === method).length;
  }
}

function ciz(cekirdek = new SahteCekirdek()) {
  const onGeriYuklendi = vi.fn();
  const oge = (vesile: number) => (
    <CanliNoktalar
      cekirdek={cekirdek}
      klasor="C:/kod"
      vesile={vesile}
      onKapat={() => {}}
      onGeriYuklendi={onGeriYuklendi}
      simdi={() => SIMDI}
    />
  );
  const { rerender } = render(oge(1));
  return { cekirdek, onGeriYuklendi, yenile: () => rerender(oge(2)) };
}

const satir = (metin: RegExp) => screen.findByRole("button", { name: metin });

afterEach(() => vi.useRealTimers());

describe("CanliNoktalar", () => {
  it("lists when each was taken, why and for whom", async () => {
    ciz();

    expect(await satir(/14:53:12 ?araçtan sonra ?.*Codex ?2 dosya/)).toBeTruthy();
    // One of another day says the day too.
    expect(await satir(/21 Ara 09:05:07 ?istemden sonra.*değişiklik yok/)).toBeTruthy();
    expect(screen.getByText("2 nokta")).toBeTruthy();
  });

  it("shows what going back would do before anything is touched", async () => {
    const { cekirdek } = ciz();

    await userEvent.click(await satir(/14:53:12/));

    expect(await screen.findByText("app/oynatici.py")).toBeTruthy();
    expect(screen.getByText("−9")).toBeTruthy();
    expect(screen.getByText(/önce yeni bir nokta alınır/)).toBeTruthy();
    expect(cekirdek.sayi("restore_checkpoint")).toBe(0);
    await userEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByText("app/oynatici.py")).toBeNull();
    expect(cekirdek.sayi("restore_checkpoint")).toBe(0);
  });

  it("goes back to the chosen one and says where the present went", async () => {
    const { cekirdek, onGeriYuklendi } = ciz();
    await userEvent.click(await satir(/21 Ara/));
    await screen.findByText("app/oynatici.py");

    await userEvent.click(screen.getByRole("button", { name: "Geri yükle" }));

    const sonuc = await screen.findByRole("status");
    expect(within(sonuc).getByText(/Geri yüklendi/)).toBeTruthy();
    expect(cekirdek.istek).toHaveBeenCalledWith({
      method: "restore_checkpoint",
      params: { folder: "C:/kod", id: "n-1" },
    });
    expect(onGeriYuklendi).toHaveBeenCalledOnce();
    await waitFor(() => expect(cekirdek.sayi("list_checkpoints")).toBe(2));
  });

  it.each([
    [{ outcome: "busy" } as const, /bir ajan çalışıyor/, 0],
    [null, /Geri yüklenemedi/, 0],
    [
      { outcome: "restored", safety_id: "n-3", left_alone: ["a", "b"] } as const,
      /2 dosyaya dokunulmadı/,
      1,
    ],
  ])("says how it went (%#)", async (geriYukleme, metin, cagri) => {
    const cekirdek = new SahteCekirdek();
    cekirdek.geriYukleme =
      geriYukleme &&
      ({
        ...geriYukleme,
        ...(geriYukleme.outcome === "restored" && { left_alone: [...geriYukleme.left_alone] }),
      } as CheckpointRestore | null);
    const { onGeriYuklendi } = ciz(cekirdek);
    await userEvent.click(await satir(/14:53:12/));
    await screen.findByText("app/oynatici.py");

    await userEvent.click(screen.getByRole("button", { name: "Geri yükle" }));

    expect((await screen.findByRole("status")).textContent).toMatch(metin);
    expect(onGeriYuklendi).toHaveBeenCalledTimes(cagri);
  });

  it("reads the list again once something new may be in it", async () => {
    vi.useFakeTimers();
    const { cekirdek, yenile } = ciz();
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    const once = cekirdek.sayi("list_checkpoints");

    yenile();
    await act(() => vi.advanceTimersByTimeAsync(5_000));

    expect(cekirdek.sayi("list_checkpoints")).toBe(once + 1);
  });

  it("says when there are none, and when they cannot be read", async () => {
    const bos = new SahteCekirdek();
    bos.noktalar = [];
    ciz(bos);
    expect(await screen.findByText(/Henüz nokta yok/)).toBeTruthy();

    const bozuk = new SahteCekirdek();
    bozuk.istek.mockRejectedValue(new Error("git"));
    ciz(bozuk);
    expect(await screen.findByText("Noktalar okunamadı.")).toBeTruthy();
  });
});
