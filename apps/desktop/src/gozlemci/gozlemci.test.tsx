import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { sohbetDurumu } from "../durum/sohbet";
import type { AskedModel } from "../protokol/uretilen/AskedModel";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { WatcherReply } from "../protokol/uretilen/WatcherReply";
import type { WatcherRequest } from "../protokol/uretilen/WatcherRequest";
import type { WatcherState } from "../protokol/uretilen/WatcherState";
import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { Gozlemci } from "./Gozlemci";
import { GozlemciKarti } from "./GozlemciKarti";
import { ceviriler } from "./metinler";
import { tr } from "./metinler/tr";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const YEREL = "ollama/qwen3:4b";
const CLAUDE: AskedModel = { agent: "claude", model: "haiku" };

class SahteCekirdek {
  istekler: WatcherRequest[] = [];
  ret: WatcherReply | null = null;
  constructor(private durum: WatcherState) {}

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "watcher") {
      return ORNEK_CEKIRDEK.istek(istek);
    }
    const { request } = istek.params;
    this.istekler.push(request);
    if (request.do !== "look" && this.ret) {
      return { type: "watcher", reply: this.ret };
    }
    if (request.do === "choose") {
      const ayniYer = this.durum.model?.agent === request.model.agent;
      this.durum = { model: request.model, on: this.durum.on && ayniYer };
    } else if (request.do === "switch") {
      this.durum = { ...this.durum, on: request.on };
    }
    return { type: "watcher", reply: { kind: "state", state: this.durum } };
  };

  get degisiklikler() {
    return this.istekler.filter((istek) => istek.do !== "look");
  }
}

const anahtar = () => screen.getByRole<HTMLButtonElement>("switch", { name: tr.ayar });
const acikMi = () => anahtar().getAttribute("aria-checked");

describe("the setting", () => {
  it("cannot be switched on without a model", async () => {
    const cekirdek = new SahteCekirdek({ on: false, model: null });
    render(<Gozlemci cekirdek={cekirdek} />);

    await waitFor(() => expect(cekirdek.istekler).toHaveLength(1));
    expect(anahtar().disabled).toBe(true);
    screen.getByText(new RegExp(tr.modelYok));
  });

  it("takes a model on this computer without a warning", async () => {
    const cekirdek = new SahteCekirdek({ on: false, model: null });
    render(<Gozlemci cekirdek={cekirdek} />);

    await userEvent.click(await screen.findByRole("button", { name: "Yerel" }));
    await userEvent.click(await screen.findByRole("button", { name: `${tr.model}: Model seç` }));
    await userEvent.click(screen.getByRole("option", { name: "qwen3-coder:30b" }));
    await waitFor(() => expect(anahtar().disabled).toBe(false));
    await userEvent.click(anahtar());

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.degisiklikler).toEqual([
      { do: "choose", model: { agent: "local", model: "ollama/qwen3-coder:30b" } },
      { do: "switch", on: true },
    ]);
    await waitFor(() => expect(acikMi()).toBe("true"));
  });

  it("goes on with a model elsewhere only after the warning", async () => {
    const cekirdek = new SahteCekirdek({
      on: false,
      model: CLAUDE,
    });
    render(<Gozlemci cekirdek={cekirdek} />);
    await waitFor(() => expect(anahtar().disabled).toBe(false));

    await userEvent.click(anahtar());
    const pencere = screen.getByRole("dialog", { name: tr.uyari.baslik("Claude · haiku") });
    within(pencere).getByText(tr.uyari.risk);
    await userEvent.click(within(pencere).getByRole("button", { name: tr.uyari.vazgec }));
    expect(cekirdek.degisiklikler).toEqual([]);

    await userEvent.click(anahtar());
    await userEvent.click(screen.getByRole("button", { name: tr.uyari.ac }));
    expect(cekirdek.degisiklikler).toEqual([{ do: "switch", on: true }]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says why it was refused", async () => {
    const cekirdek = new SahteCekirdek({
      on: false,
      model: { agent: "local", model: YEREL },
    });
    cekirdek.ret = { kind: "refused", refusal: "model_not_allowed" };
    render(<Gozlemci cekirdek={cekirdek} />);
    await waitFor(() => expect(anahtar().disabled).toBe(false));

    await userEvent.click(anahtar());

    await screen.findByText(tr.sorun.model_not_allowed);
    expect(acikMi()).toBe("false");
  });
});

describe("what the watcher says", () => {
  it("shows the warning, its call and the model, with no button", () => {
    render(
      <GozlemciKarti
        soz={{
          tur: "uyari",
          model: CLAUDE,
          metin: "Klasörü siliyor",
          cagri: { arac: "Bash", girdi: { command: "rm -rf belgeler" } },
        }}
      />,
    );

    const kart = screen.getByRole("alert");
    expect(kart.textContent).toContain("Klasörü siliyor");
    expect(kart.textContent).toContain("rm -rf belgeler");
    expect(kart.textContent).toContain(tr.kartNotu("Claude · haiku"));
    expect(within(kart).queryByRole("button")).toBeNull();
  });

  it("says why it could not look", () => {
    render(<GozlemciKarti soz={{ tur: "bakamadi", neden: "day_limit" }} />);
    expect(screen.getByRole("note").textContent).toBe(tr.bakamadi.day_limit);
  });
});

it("names the limit and the model in every language", () => {
  for (const metin of Object.values(ceviriler)) {
    expect(metin.sinir).toContain("200");
    expect(metin.bakamadi.day_limit).toContain("200");
    expect(metin.kartNotu("qwen3:4b")).toContain("qwen3:4b");
  }
});

it("comes into the chat with the call it is about", () => {
  const olay = (seq: number, govde: object) =>
    ({ seq, session_id: "s-1", at_ms: seq, ...govde }) as Event;
  const girdi = { command: "rm -rf belgeler" };
  const uyari = (seq: number, tool_use_id: string | null) =>
    olay(seq, { type: "watcher_warned", model: CLAUDE, text: "Siliyor", tool_use_id });
  const { ogeler } = sohbetDurumu([
    olay(1, { type: "tool_started", tool_use_id: "t-1", tool: "Bash", input: girdi }),
    olay(2, { type: "tool_started", tool_use_id: "t-2", tool: "Read", input: {} }),
    uyari(3, "t-1"),
    uyari(4, null),
    olay(5, { type: "watcher_missed", reason: "no_answer" }),
  ]);

  const sozler = ogeler
    .flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []))
    .flatMap((parca) => (parca.tur === "gozlemci" ? [parca.soz] : []));

  const beklenen = { tur: "uyari", model: CLAUDE, metin: "Siliyor" };
  expect(sozler).toEqual([
    { ...beklenen, cagri: { arac: "Bash", girdi } },
    { ...beklenen, cagri: null },
    { tur: "bakamadi", neden: "no_answer" },
  ]);
});
