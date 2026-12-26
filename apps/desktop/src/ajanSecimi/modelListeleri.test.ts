import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AjanTuru } from "../ortak/ajanlar";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { kayitliListeler, ONDEN_MS, TAZE_MS, useModelListeleri } from "./modelListeleri";

const ANAHTAR = "phoenix.modeller.2";
const OPUS: AgentModel = {
  id: "opus",
  name: "Opus",
  description: "",
  is_default: true,
  efforts: ["low", "high"],
};
const YENI: AgentModel = { id: "yeni", name: "Yeni", description: "", is_default: true };

/** Answers when the test says so, and keeps who was asked. */
function sahteCekirdek() {
  const sorulan: AjanTuru[] = [];
  const bekleyen: { ver: (modeller: AgentModel[] | null) => void }[] = [];
  return {
    sorulan,
    /** `null` is a CLI that gives no list. */
    cevapla: (modeller: AgentModel[] | null) => act(async () => bekleyen.shift()?.ver(modeller)),
    istek: (istek: Request) =>
      new Promise<ResponseBody>((coz, reddet) => {
        if (istek.method !== "list_models") {
          throw new Error(istek.method);
        }
        sorulan.push(istek.params.agent);
        bekleyen.push({
          ver: (models) =>
            models
              ? coz({ type: "models", models })
              : reddet(new IstekHatasi({ code: "internal", message: "yok", agent_state: null })),
        });
      }),
  };
}

function sakla(ajan: AjanTuru, yasMs: number, modeller: unknown = [OPUS]) {
  const kayit = { [ajan]: { anMs: Date.now() - yasMs, modeller } };
  localStorage.setItem(ANAHTAR, JSON.stringify(kayit));
}

let cekirdek: ReturnType<typeof sahteCekirdek>;
const ac = (onden: AjanTuru[] = []) =>
  renderHook(({ ajanlar }) => useModelListeleri(cekirdek, ajanlar), {
    initialProps: { ajanlar: onden },
  }).result;

beforeEach(() => {
  localStorage.clear();
  cekirdek = sahteCekirdek();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("the agents' model lists", () => {
  it("are there at once from the last time, without asking a CLI", () => {
    sakla("claude", TAZE_MS / 2);
    const kanca = ac(["claude"]);
    act(() => kanca.current.bak("claude"));

    expect(kanca.current.listeler.get("claude")).toEqual({ durum: "hazir", modeller: [OPUS] });
    expect(cekirdek.sorulan).toEqual([]);
  });

  it("stay on the screen while an old one is renewed, and are then replaced and kept", async () => {
    sakla("claude", TAZE_MS * 2);
    const kanca = ac(["claude"]);
    expect(cekirdek.sorulan).toEqual([]);
    act(() => kanca.current.bak("claude"));
    act(() => kanca.current.bak("claude"));

    expect(cekirdek.sorulan).toEqual(["claude"]);
    expect(kanca.current.listeler.get("claude")).toEqual({
      durum: "hazir",
      modeller: [OPUS],
      yenileme: "suruyor",
    });

    await cekirdek.cevapla([YENI]);
    expect(kanca.current.listeler.get("claude")).toEqual({ durum: "hazir", modeller: [YENI] });
    expect(kayitliListeler().get("claude")?.modeller).toEqual([YENI]);
    act(() => kanca.current.bak("claude"));
    expect(cekirdek.sorulan).toHaveLength(1);
  });

  it("are not lost when the CLI gives none this time", async () => {
    sakla("claude", TAZE_MS * 2);
    const kanca = ac();
    act(() => kanca.current.bak("claude"));
    await cekirdek.cevapla(null);

    expect(kanca.current.listeler.get("claude")).toEqual({
      durum: "hazir",
      modeller: [OPUS],
      yenileme: "olmadi",
    });
    expect(kayitliListeler().get("claude")?.modeller).toEqual([OPUS]);
  });

  it("are asked for before anybody looks, one CLI after the other, where there is none or a very old one", async () => {
    sakla("claude", ONDEN_MS * 2);
    const kanca = ac(["claude", "codex", "gemini"]);
    expect(cekirdek.sorulan).toEqual(["claude"]);

    await cekirdek.cevapla([YENI]);
    await waitFor(() => expect(cekirdek.sorulan).toEqual(["claude", "codex"]));
    await cekirdek.cevapla(null);
    await waitFor(() => expect(cekirdek.sorulan).toEqual(["claude", "codex", "gemini"]));

    expect(kanca.current.listeler.get("codex")).toEqual({ durum: "alinamadi" });
    expect(kanca.current.listeler.get("gemini")).toEqual({ durum: "yukleniyor" });
  });

  it("are asked for again when one that never came is wanted by the user", async () => {
    const kanca = ac();
    act(() => kanca.current.bak("codex"));
    await cekirdek.cevapla(null);
    act(() => kanca.current.bak("codex"));
    expect(cekirdek.sorulan).toEqual(["codex"]);

    act(() => void kanca.current.yenile("codex"));
    // A second press while the CLI is starting starts no other.
    act(() => void kanca.current.yenile("codex"));
    expect(cekirdek.sorulan).toEqual(["codex", "codex"]);
    await cekirdek.cevapla([YENI]);
    expect(kanca.current.listeler.get("codex")).toEqual({ durum: "hazir", modeller: [YENI] });
  });

  it("are read only when they are lists of models", () => {
    for (const bozuk of [
      "bozuk{",
      "null",
      JSON.stringify({ claude: [OPUS] }),
      JSON.stringify({ claude: { anMs: "dün", modeller: [OPUS] } }),
      JSON.stringify({ claude: { anMs: 1, modeller: [{ ...OPUS, name: 7 }] } }),
      JSON.stringify({ claude: { anMs: 1, modeller: [{ ...OPUS, efforts: "low" }] } }),
    ]) {
      localStorage.setItem(ANAHTAR, bozuk);
      expect(kayitliListeler().size, bozuk).toBe(0);
    }
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("kapalı");
    });
    expect(kayitliListeler().size).toBe(0);
  });
});
