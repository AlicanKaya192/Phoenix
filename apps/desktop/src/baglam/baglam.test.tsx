import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import { oturumDurumu } from "../yanYana/OturumAkisi";
import { BaglamPenceresi } from "./BaglamPenceresi";
import css from "./baglam.css?raw";
import { ceviriler } from "./metinler";
import { ORNEK_BAGLAM } from "./ornekBaglam";

const olaylar = (...turler: EventKind[]): Event[] =>
  turler.map((tur, sira) => ({ ...tur, seq: sira + 1, session_id: "s", at_ms: sira }));

const olcum = (used_tokens: number, beceri: string | null): EventKind => ({
  type: "context_measured",
  context: {
    usage: { used_tokens, window_tokens: 1000 },
    compacts_at_tokens: 900,
    parts: [{ id: "messages", name: "Messages", tokens: used_tokens, kind: "used" }],
    lists: beceri
      ? {
          mcp_tools: [],
          memory_files: [],
          agents: [],
          skills: [{ name: beceri, from: null, tokens: 5 }],
        }
      : null,
  },
});

describe("the context a session's record tells", () => {
  it("is the last one told, with the lists that were told before", () => {
    const { baglam } = oturumDurumu(olaylar(olcum(100, "pano"), olcum(250, null)), "claude");

    expect(baglam).toMatchObject({ yuzde: 25, kullanilan: 250, pencere: 1000 });
    expect(baglam?.dokum?.listeler?.skills[0]?.name).toBe("pano");
  });

  it("keeps what filled it when a turn tells the total alone, or nothing", () => {
    const bitti = (context: { used_tokens: number; window_tokens: number } | null): EventKind => ({
      type: "turn_finished",
      is_error: false,
      context,
    });

    const toplam = { used_tokens: 300, window_tokens: 1000 };
    const { baglam } = oturumDurumu(olaylar(olcum(100, "pano"), bitti(toplam)), "claude");
    expect(baglam).toMatchObject({ yuzde: 30, dokum: { esik: 900 } });
    const sessiz = oturumDurumu(olaylar(olcum(100, "pano"), bitti(null)), "claude");
    expect(sessiz.baglam?.yuzde).toBe(10);
  });
});

describe("the context window", () => {
  it("tells the total, every part from the largest and when it is summed up", () => {
    render(<BaglamPenceresi baglam={ORNEK_BAGLAM} ajan="claude" />);

    expect(screen.getByText("%66 kullanılmış")).toBeTruthy();
    expect(screen.getByText("662.4k / 1M")).toBeTruthy();
    const satirlar = screen.getAllByRole("listitem").slice(0, 12);
    expect(satirlar[0]?.textContent).toBe("Mesajlar559.8k%56");
    expect(satirlar.map((satir) => satir.textContent)).toEqual(
      expect.arrayContaining([
        "Boş alan304.6k%30.5",
        "Sıkıştırma için ayrılan33.0k%3.3",
        "MCP araçları · sonradan yüklenen127.7k",
      ]),
    );
    expect(screen.getByText("Otomatik sıkıştırmaya 305k token")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sohbeti sıkıştır" })).toBeNull();
  });

  it("opens a list on what stands in it", async () => {
    render(<BaglamPenceresi baglam={ORNEK_BAGLAM} ajan="claude" />);
    const dugme = screen.getByRole("button", { name: /^Bellek dosyaları/ });
    const govde = document.getElementById(dugme.getAttribute("aria-controls") ?? "");
    expect(dugme.textContent).toBe("Bellek dosyaları2");
    expect(govde?.hasAttribute("inert")).toBe(true);

    await userEvent.click(dugme);

    expect(govde?.hasAttribute("inert")).toBe(false);
    expect(within(govde as HTMLElement).getAllByRole("listitem")[0]?.textContent).toBe(
      "C:/Projeler/kelime-oyunu/CLAUDE.mdProject4.2k",
    );
  });

  it("has the chat summed up", async () => {
    const onSikistir = vi.fn();
    render(<BaglamPenceresi baglam={ORNEK_BAGLAM} ajan="claude" onSikistir={onSikistir} />);

    await userEvent.click(screen.getByRole("button", { name: "Sohbeti sıkıştır" }));

    expect(onSikistir).toHaveBeenCalledOnce();
  });

  it("lets the user pick where chats are summed up, or leave it to the agent", async () => {
    const onSec = vi.fn();
    const { rerender } = render(
      <BaglamPenceresi baglam={ORNEK_BAGLAM} ajan="claude" esik={{ secili: null, onSec }} />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Otomatik sıkıştırma eşiği: Otomatik" }),
    );
    expect(screen.getAllByRole("option").map((secenek) => secenek.textContent)).toEqual([
      "Otomatik",
      "100k",
      "200k",
      "300k",
      "500k",
      "750k",
    ]);
    await userEvent.click(screen.getByRole("option", { name: "300k" }));
    expect(onSec).toHaveBeenLastCalledWith(300_000);

    rerender(
      <BaglamPenceresi baglam={ORNEK_BAGLAM} ajan="claude" esik={{ secili: 300_000, onSec }} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Otomatik sıkıştırma eşiği: 300k" }));
    await userEvent.click(screen.getByRole("option", { name: "Otomatik" }));
    expect(onSec).toHaveBeenLastCalledWith(null);
  });

  it("offers no point past what the agent's window holds", async () => {
    const dar = { yuzde: 5, kullanilan: 12_000, pencere: 258_400 };
    render(<BaglamPenceresi baglam={dar} ajan="codex" esik={{ secili: null, onSec: vi.fn() }} />);

    await userEvent.click(screen.getByRole("button", { name: /^Otomatik sıkıştırma eşiği/ }));

    expect(screen.getAllByRole("option").map((secenek) => secenek.textContent)).toEqual([
      "Otomatik",
      "100k",
      "200k",
    ]);
  });

  it("says that an agent tells the total alone", () => {
    render(<BaglamPenceresi baglam={{ yuzde: 20, kullanilan: 200, pencere: 1000 }} ajan="codex" />);

    expect(screen.getByText("Codex CLI bağlamının neyle dolduğunu söylemiyor.")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("calls a part it does not know what the agent calls it", () => {
    const parcalar = [
      { id: "toString", name: "Something new", tokens: 5, kind: "used" as const },
      { id: "compact_buffer", name: "Compact buffer", tokens: 3, kind: "buffer" as const },
    ];
    render(
      <BaglamPenceresi
        baglam={{ ...ORNEK_BAGLAM, dokum: { esik: null, parcalar, listeler: null } }}
        ajan="claude"
      />,
    );

    expect(screen.getByText("Something new")).toBeTruthy();
    expect(screen.getByText("Sıkıştırma için ayrılan")).toBeTruthy();
    expect(screen.queryByText(/^Otomatik sıkıştırmaya/)).toBeNull();
  });

  it("speaks every language", () => {
    for (const dil of DILLER) {
      render(
        <DilBaglami value={dil}>
          <BaglamPenceresi baglam={ORNEK_BAGLAM} ajan="claude" onSikistir={() => {}} />
        </DilBaglami>,
      );
      expect(screen.getByRole("button", { name: ceviriler[dil].sikistir })).toBeTruthy();
      cleanup();
    }
  });

  // jsdom draws nothing, so the rules are read.
  it("keeps the total and the button in sight; only what is between them scrolls", () => {
    expect(css).toContain("max-height: min(520px, calc(100vh - 226px))");
    expect(css).toMatch(/\.bag > \.bag-ic \{[^}]*overflow: hidden auto/);
  });
});
