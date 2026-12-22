import { beforeEach, describe, expect, it, vi } from "vitest";

const tauri = vi.hoisted(() => ({ invoke: vi.fn(), isTauri: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => tauri);

import { arkaPlanOku, arkaPlanSec, KabukYokHatasi } from "../kabuk/kabuk";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The shell's answer: a line of JSON, then the picture's bytes. */
function cevap(baslik: object, baytlar: number[] = []): number[] {
  return [...new TextEncoder().encode(`${JSON.stringify(baslik)}\n`), ...baytlar];
}

beforeEach(() => {
  tauri.invoke.mockReset();
  tauri.isTauri.mockReset().mockReturnValue(true);
});

describe("the background picture in the shell", () => {
  it("is picked without the page naming a file", async () => {
    tauri.invoke.mockResolvedValue({ status: "stored" });

    await expect(arkaPlanSec()).resolves.toEqual({ status: "stored" });
    expect(tauri.invoke.mock.calls).toEqual([["pick_background_image", undefined]]);
  });

  it.each([
    ["the raw bytes", (baytlar: number[]) => new Uint8Array(baytlar).buffer],
    // How the shell answers where its own protocol cannot be used.
    ["a list of numbers", (baytlar: number[]) => baytlar],
  ])("comes back as a file from %s, line breaks in it included", async (_, sar) => {
    tauri.invoke.mockResolvedValue(
      sar(cevap({ status: "ready", name: "kıyı\n.png", media_type: "image/png" }, PNG)),
    );

    const sonuc = await arkaPlanOku();

    expect(sonuc).toMatchObject({ status: "ready", name: "kıyı\n.png" });
    const dosya = (sonuc as { dosya: Blob }).dosya;
    expect(dosya.type).toBe("image/png");
    expect([...new Uint8Array(await dosya.arrayBuffer())]).toEqual(PNG);
    expect(tauri.invoke.mock.calls).toEqual([["background_image", undefined]]);
  });

  it.each([{ status: "none" }, { status: "unusable", name: "manzara.jpg", problem: "missing" }])(
    "says so when there is nothing to show: %o",
    async (baslik) => {
      tauri.invoke.mockResolvedValue(new Uint8Array(cevap(baslik)).buffer);

      await expect(arkaPlanOku()).resolves.toEqual(baslik);
    },
  );

  it("cannot be reached from an ordinary browser", async () => {
    tauri.isTauri.mockReturnValue(false);

    await expect(arkaPlanSec()).rejects.toBeInstanceOf(KabukYokHatasi);
    await expect(arkaPlanOku()).rejects.toBeInstanceOf(KabukYokHatasi);
  });
});
