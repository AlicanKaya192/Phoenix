import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DilBaglami } from "../dil/dil";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { QuotaWindow } from "../protokol/uretilen/QuotaWindow";
import { Kullanim } from "./Kullanim";
import type { Kota } from "./kota";

const SIMDI = new Date(2026, 11, 22, 14, 54);
const DAKIKA = 60_000;
const CLAUDE: AgentReport = { agent: "claude", state: { status: "ready" }, version: null };
const CODEX: AgentReport = { agent: "codex", state: { status: "ready" }, version: null };
const GEMINI: AgentReport = { agent: "gemini", state: { status: "ready" }, version: null };

const BES_SAAT: QuotaWindow = {
  name: "five_hour",
  utilization: 45,
  resets_at_ms: new Date(2026, 11, 22, 19, 40).getTime(),
  duration_mins: 300,
};
const HAFTA: QuotaWindow = {
  name: "seven_day",
  utilization: 31,
  resets_at_ms: new Date(2026, 11, 25, 9, 0).getTime(),
  duration_mins: 10_080,
};

function kotalar(pencereler: QuotaWindow[], yasMs = 0): Map<AjanTuru, Kota> {
  return new Map([["claude", { pencereler, anMs: SIMDI.getTime() - yasMs }]]);
}

const satir = (ad: RegExp) => screen.getByRole("button", { name: ad });

afterEach(() => {
  vi.useRealTimers();
});

describe("the usage section", () => {
  it("stays out of the sidebar until the core has reported the agents", () => {
    const { container } = render(<Kullanim raporlar={[]} kotalar={new Map()} />);

    expect(container.childElementCount).toBe(0);
  });

  it("shows each agent on its own row, and never a number nobody reported", () => {
    render(
      <Kullanim
        raporlar={[CLAUDE, CODEX]}
        kotalar={kotalar([BES_SAAT, HAFTA])}
        simdi={() => SIMDI}
      />,
    );

    expect(satir(/^Claude/).textContent).toContain("5 saatlik%45");
    expect(satir(/^Codex/).textContent).toContain("bilinmiyor");
    expect(satir(/^Codex/).textContent).not.toContain("%");
  });

  it("tells both windows, when they start over and how old the value is", async () => {
    render(
      <Kullanim
        raporlar={[CLAUDE]}
        kotalar={kotalar([HAFTA, BES_SAAT], 4 * DAKIKA)}
        simdi={() => SIMDI}
      />,
    );

    await userEvent.hover(satir(/^Claude/));

    const balon = screen.getByRole("tooltip");
    expect(balon.textContent).toContain("5 saatlik pencere%45kullanıldı");
    expect(balon.textContent).toContain("19:40'ta yenilenir · 4 sa 46 dk sonra");
    expect(balon.textContent).toContain("Haftalık pencere%31kullanıldı");
    expect(balon.textContent).toContain("25 Ara Cuma 09:00'da yenilenir");
    expect(balon.textContent).not.toContain("2 gün");
    expect(balon.textContent).toContain("Son bilinen · 4 dk önce · Claude Code bildirdi");
    expect(satir(/^Claude/).getAttribute("aria-describedby")).toBe(balon.id);
  });

  it("opens the balloon from the keyboard and closes it with Escape", async () => {
    render(<Kullanim raporlar={[CODEX]} kotalar={new Map()} simdi={() => SIMDI} />);

    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole("tooltip").textContent).toContain("Phoenix tahmin yürütmez.");

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("closes a balloon the pointer opened with Escape too", async () => {
    render(<Kullanim raporlar={[CODEX]} kotalar={new Map()} simdi={() => SIMDI} />);

    await userEvent.hover(satir(/^Codex/));
    expect(screen.getByRole("tooltip")).toBeTruthy();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("offers only to connect an agent that cannot be used", async () => {
    const onBagla = vi.fn();
    render(
      <Kullanim
        raporlar={[{ ...CLAUDE, state: { status: "login_required" } }]}
        kotalar={kotalar([BES_SAAT])}
        onBagla={onBagla}
        simdi={() => SIMDI}
      />,
    );

    expect(screen.getByText("bağlı değil")).toBeTruthy();
    expect(screen.queryByText("%45")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Claude: Bağla" }));

    expect(onBagla).toHaveBeenCalledOnce();
  });

  it("does not say the agent stopped when its window is full", async () => {
    render(
      <Kullanim
        raporlar={[CLAUDE]}
        kotalar={kotalar([{ ...BES_SAAT, utilization: 100 }])}
        simdi={() => SIMDI}
      />,
    );

    expect(satir(/^Claude/).textContent).toContain("doldu%100");
    await userEvent.hover(satir(/^Claude/));
    expect(screen.getByRole("tooltip").textContent).toContain("Claude ek kullanımla sürebilir.");
  });

  it("says how long a full window takes, even days ahead", async () => {
    render(
      <Kullanim
        raporlar={[CLAUDE]}
        kotalar={kotalar([{ ...HAFTA, utilization: 100 }])}
        simdi={() => SIMDI}
      />,
    );

    await userEvent.hover(satir(/^Claude/));

    expect(screen.getByRole("tooltip").textContent).toContain("yenilenir · 2 gün 18 sa sonra");
  });

  it("folds to one line that keeps the shares", async () => {
    render(
      <Kullanim raporlar={[CLAUDE, CODEX]} kotalar={kotalar([BES_SAAT])} simdi={() => SIMDI} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Kullanımı daralt" }));

    const bolum = within(screen.getByRole("region", { name: "Kullanım" }));
    expect(bolum.getAllByRole("button")).toHaveLength(1);
    expect(bolum.getByTitle("Claude").textContent).toBe("%45");
    expect(bolum.getByTitle("Codex").textContent).toBe("—");
  });

  it("keeps the folded rows out of reach, and gives them back", async () => {
    render(<Kullanim raporlar={[CLAUDE]} kotalar={kotalar([BES_SAAT])} simdi={() => SIMDI} />);
    const ulasilmaz = () => screen.getByText("5 saatlik").closest("[inert]") !== null;
    expect(ulasilmaz()).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Kullanımı daralt" }));
    expect(ulasilmaz()).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Kullanımı genişlet" }));
    expect(ulasilmaz()).toBe(false);
  });

  it("ages the value while nothing else happens", () => {
    vi.useFakeTimers();
    let an = SIMDI;
    render(<Kullanim raporlar={[CLAUDE]} kotalar={kotalar([BES_SAAT])} simdi={() => an} />);

    an = new Date(SIMDI.getTime() + 31 * DAKIKA);
    act(() => vi.advanceTimersByTime(DAKIKA));

    expect(satir(/^Claude/).textContent).toContain("31 dk önce");
  });

  it("puts each agent's mark where its letter was, on every row and in the balloon", async () => {
    render(
      <Kullanim
        raporlar={[CLAUDE, CODEX, { ...GEMINI, state: { status: "login_required" } }]}
        kotalar={new Map()}
        yerelModel={1}
        simdi={() => SIMDI}
      />,
    );
    const rozetler = () => [...document.querySelectorAll(".av")];

    expect(rozetler().map((rozet) => rozet.textContent)).toEqual(["", "", "", ""]);
    expect(rozetler().filter((rozet) => rozet.querySelector("svg"))).toHaveLength(4);

    await userEvent.hover(satir(/^Claude/));

    const balon = screen.getByRole("tooltip");
    expect(balon.querySelector(".av svg")).not.toBeNull();
    expect(balon.querySelector(".av")?.textContent).toBe("");
  });

  it("speaks the interface language", () => {
    render(
      <DilBaglami.Provider value="en">
        <Kullanim raporlar={[CLAUDE]} kotalar={kotalar([BES_SAAT])} simdi={() => SIMDI} />
      </DilBaglami.Provider>,
    );

    expect(screen.getByRole("region", { name: "Usage" }).textContent).toContain("45%");
  });
});
