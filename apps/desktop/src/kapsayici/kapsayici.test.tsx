import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ContainerReply } from "../protokol/uretilen/ContainerReply";
import type { ContainerRequest } from "../protokol/uretilen/ContainerRequest";
import type { ContainerState } from "../protokol/uretilen/ContainerState";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { AjanDurumuKarti } from "../sohbet/AjanDurumuKarti";
import { UstSerit } from "../sohbet/UstSerit";
import { Kapsayici } from "./Kapsayici";
import { tr } from "./metinler/tr";
import { KAPSAYICI_YOK, ORNEK_KAPSAYICI } from "./ornekKapsayici";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const HAZIR: ContainerState = {
  on: true,
  engine: "ready",
  hosts: [],
  agents: [
    {
      agent: "claude",
      image: { status: "ready" },
      sign_in: "key",
      has_key: false,
      signed_in: null,
    },
  ],
};

class SahteCekirdek {
  readonly istekler: ContainerRequest[] = [];
  ret: ContainerReply | null = null;

  constructor(public durum: ContainerState) {}

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "container") {
      throw new Error(`unexpected request ${istek.method}`);
    }
    const { request } = istek.params;
    this.istekler.push(request);
    if (this.ret && request.do !== "look") {
      return { type: "container", reply: this.ret };
    }
    if (request.do === "switch") {
      this.durum = { ...this.durum, on: request.on };
    } else if (request.do === "allow_host") {
      this.durum = { ...this.durum, hosts: [...this.durum.hosts, request.host] };
    } else if (request.do === "forget_host") {
      this.durum = { ...this.durum, hosts: this.durum.hosts.filter((it) => it !== request.host) };
    }
    return { type: "container", reply: { kind: "state", state: this.durum } };
  };
}

describe("Kapsayıcı", () => {
  it("is grey with its reason while there is no Docker, and looks again when asked", async () => {
    const cekirdek = new SahteCekirdek(KAPSAYICI_YOK);
    render(<Kapsayici cekirdek={cekirdek} />);

    const anahtar = await screen.findByRole("switch", { name: tr.ayar });
    expect((anahtar as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(tr.motor.missing)).toBeTruthy();

    cekirdek.durum = { ...HAZIR, on: false };
    await userEvent.click(screen.getByRole("button", { name: tr.yenidenDenetle }));
    await waitFor(() => expect((anahtar as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(anahtar);
    expect(await screen.findByText(tr.uyari)).toBeTruthy();
    expect(cekirdek.istekler.at(-1)).toEqual({ do: "switch", on: true });
  });

  it("can be turned off while Docker does not run", async () => {
    const cekirdek = new SahteCekirdek({ ...HAZIR, engine: "not_running" });
    render(<Kapsayici cekirdek={cekirdek} />);

    await userEvent.click(await screen.findByRole("switch", { name: tr.ayar }));

    expect(cekirdek.istekler.at(-1)).toEqual({ do: "switch", on: false });
    expect(screen.queryByText(tr.uyari)).toBeNull();
  });

  it("hands the key over once and does not keep it in the field", async () => {
    const cekirdek = new SahteCekirdek(HAZIR);
    render(<Kapsayici cekirdek={cekirdek} />);

    const alan = await screen.findByLabelText<HTMLInputElement>(`Claude: ${tr.anahtar}`);
    expect(alan.type).toBe("password");
    await userEvent.type(alan, "cok-gizli");
    await userEvent.click(screen.getByRole("button", { name: tr.kaydet }));

    expect(cekirdek.istekler.at(-1)).toEqual({
      do: "save_key",
      agent: "claude",
      key: "cok-gizli",
    });
    await waitFor(() => expect(alan.value).toBe(""));
  });

  it("lists the addresses, takes one away, and keeps a refused one in the field", async () => {
    const cekirdek = new SahteCekirdek(HAZIR);
    render(<Kapsayici cekirdek={cekirdek} />);
    expect(await screen.findByText(tr.cikisBos)).toBeTruthy();

    const alan = screen.getByLabelText<HTMLInputElement>(tr.adres);
    await userEvent.type(alan, "pypi.org{Enter}");
    await userEvent.click(await screen.findByRole("button", { name: tr.adresiKaldir("pypi.org") }));
    expect(await screen.findByText(tr.cikisBos)).toBeTruthy();

    cekirdek.ret = { kind: "refused", refusal: "bad_host" };
    await userEvent.type(alan, "1.1.1.1{Enter}");
    expect(await screen.findByText(tr.sorun.bad_host)).toBeTruthy();
    expect(alan.value).toBe("1.1.1.1");
  });

  it("opens the sign-in in the container the core names, then looks who is signed in", async () => {
    const [claude] = HAZIR.agents;
    const cekirdek = new SahteCekirdek({
      ...HAZIR,
      agents: claude ? [{ ...claude, sign_in: "own", signed_in: false }] : [],
    });
    const girisAc = vi.fn(async () => {});
    render(<Kapsayici cekirdek={cekirdek} girisAc={girisAc} />);
    expect(await screen.findByText(tr.girisDurumu.yok)).toBeTruthy();

    cekirdek.ret = { kind: "sign_in_ready", container: "phoenix-agent-claude-1-2-3" };
    await userEvent.click(screen.getByRole("button", { name: `Claude: ${tr.girisYap}` }));

    expect(girisAc).toHaveBeenCalledWith("claude", "phoenix-agent-claude-1-2-3");
    await waitFor(() =>
      expect(cekirdek.istekler.map((istek) => istek.do)).toEqual(["look", "sign_in", "look"]),
    );
  });

  it("asks how far the image is until it is ready", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const [claude] = HAZIR.agents;
    const yapiliyor = (line: string): ContainerState => ({
      ...HAZIR,
      agents: claude ? [{ ...claude, image: { status: "building", line } }] : [],
    });
    const cekirdek = new SahteCekirdek(yapiliyor("adım 1"));
    render(<Kapsayici cekirdek={cekirdek} />);
    expect(await screen.findByText("adım 1")).toBeTruthy();

    cekirdek.durum = yapiliyor("adım 2");
    await vi.advanceTimersByTimeAsync(2100);
    expect(await screen.findByText("adım 2")).toBeTruthy();
    cekirdek.durum = HAZIR;
    await vi.advanceTimersByTimeAsync(2100);
    expect(await screen.findByText(tr.imaj.ready)).toBeTruthy();

    const soruldu = cekirdek.istekler.length;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(cekirdek.istekler).toHaveLength(soruldu);
  });

  it("deletes only after a yes", async () => {
    const cekirdek = new SahteCekirdek(ORNEK_KAPSAYICI);
    render(<Kapsayici cekirdek={cekirdek} ilkDurum={ORNEK_KAPSAYICI} />);

    await userEvent.click(screen.getByRole("button", { name: tr.sil }));
    expect(cekirdek.istekler).toEqual([]);
    const pencere = screen.getByRole("dialog", { name: tr.temizlensinMi });
    const sil = [...pencere.querySelectorAll("button")].find((it) => it.textContent === tr.sil);
    await userEvent.click(sil as HTMLButtonElement);

    expect(cekirdek.istekler).toEqual([{ do: "clear" }]);
  });

  it("says in the chat that it runs there, and what kept it from starting", () => {
    render(<UstSerit baslik="Sohbet" dal={null} ajanlar={[]} kapsayicida />);
    expect(screen.getByTitle(tr.isaretNotu).textContent).toContain(tr.isaret);

    const durum = { status: "container_not_ready", problem: "no_engine" } as const;
    render(<AjanDurumuKarti ajan="claude" durum={durum} />);
    expect(screen.getByText(tr.engel.no_engine)).toBeTruthy();
  });
});
