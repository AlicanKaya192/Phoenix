import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sohbetMi } from "../durum/oturumlar";
import { sohbetDurumu } from "../durum/sohbet";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { Akis } from "../sohbet/Akis";
import { KolPaneli } from "./KolPaneli";
import { KolBaglami, type KolIslevleri, kolHali, kollar } from "./kollar";
import { KolSeridi } from "./parcalar";

const olaylar = (...turler: EventKind[]): Event[] =>
  turler.map((olay, sira) => ({ seq: sira + 1, session_id: "s", at_ms: sira, ...olay }));

const BASLADI: EventKind = {
  type: "session_started",
  agent: "claude",
  agent_session_id: "k",
  model: null,
  cli_version: null,
  cwd: "C:\\proje",
};
const BASLATTI: EventKind = {
  type: "thread_started",
  thread_session_id: "k1",
  title: "Testleri yaz",
};
const CEVAP: EventKind = {
  type: "thread_answered",
  handoff_id: "h",
  thread_session_id: "k1",
  title: "Testleri yaz",
  outcome: "finished",
  text: "Yazdım.",
};
const VARDI: EventKind = { type: "handoff_delivered", handoff_id: "h" };
const BITTI: EventKind = { type: "turn_finished", is_error: false, context: null };
const KOL = { kimlik: "k1", baslik: "Testleri yaz" };

const ac = vi.fn();
const islevler = (hal: ReturnType<KolIslevleri["hal"]>): KolIslevleri => ({
  hal: () => hal,
  ac,
  acik: null,
});

beforeEach(() => ac.mockClear());

describe("what a thread does", () => {
  it("is told by its own record, and by its answer once it rests", () => {
    const asil = olaylar(BASLADI, BASLATTI);
    const calisan = olaylar(BASLADI, VARDI);
    expect(kollar(asil)).toEqual([KOL]);
    expect(kolHali(KOL, asil, [], true)).toBe("calisiyor");
    expect(kolHali(KOL, asil, calisan, true)).toBe("calisiyor");

    const cevapli = olaylar(BASLADI, BASLATTI, CEVAP);
    expect(kolHali(KOL, cevapli, olaylar(BASLADI, VARDI, BITTI), true)).toBe("bitti");
    // The user wrote in it once more.
    const yine = olaylar(BASLADI, VARDI, BITTI, { type: "user_message", text: "kısalt" });
    expect(kolHali(KOL, cevapli, yine, true)).toBe("calisiyor");
    const kaldi = olaylar(BASLADI, BASLATTI, { ...CEVAP, outcome: "failed" } as EventKind);
    expect(kolHali(KOL, kaldi, olaylar(BASLADI, VARDI, BITTI), true)).toBe("hata");
  });

  it("waits for the user where it asks for a permission", () => {
    const sordu = olaylar(BASLADI, VARDI, {
      type: "permission_requested",
      request_id: "r",
      fingerprint: "p",
      tool_use_id: null,
      tool: "Bash",
      input: {},
    } as unknown as EventKind);
    expect(kolHali(KOL, olaylar(BASLATTI), sordu, true)).toBe("onay");
  });
});

it("a thread is no chat of the list", () => {
  const ozet = { session_id: "k1" } as SessionSummary;
  expect(sohbetMi(ozet)).toBe(true);
  expect(sohbetMi({ ...ozet, thread_of: "s" })).toBe(false);
});

describe("in the chat", () => {
  const ciz = (liste: Event[], hal: ReturnType<KolIslevleri["hal"]> = "calisiyor") =>
    render(
      <KolBaglami value={islevler(hal)}>
        <Akis ogeler={sohbetDurumu(liste, "claude").ogeler} />
      </KolBaglami>,
    );

  it("a row tells what the thread does and opens it", async () => {
    ciz(olaylar(BASLADI, { type: "user_message", text: "yap" }, BASLATTI));
    const satir = screen.getByRole("button", { name: /Testleri yaz.*Çalışıyor/ });
    await userEvent.click(satir);
    expect(ac).toHaveBeenCalledWith("k1");
  });

  it("its answer has a line where it set the agent going again", () => {
    const liste = olaylar(BASLADI, { type: "user_message", text: "yap" }, BASLATTI, BITTI);
    ciz([...liste, ...olaylar(CEVAP, VARDI)], "bitti");
    expect(screen.getByText("“Testleri yaz” iş kolundan cevap geldi")).toBeTruthy();
    // The words are framed for the agent; the thread has them.
    expect(screen.queryByText("Yazdım.")).toBeNull();
  });

  it("a thread begins with the piece it was given", () => {
    const is: EventKind = {
      type: "thread_of",
      handoff_id: "h",
      parent_session_id: "s",
      title: "Testleri yaz",
      task: "a.test.ts dosyasını yaz.",
    };
    ciz(olaylar(is, BASLADI, VARDI));
    const gorev = screen.getByRole("region", { name: "Ana sohbetin verdiği iş" });
    expect(within(gorev).getByText(/a\.test\.ts dosyasını yaz\./)).toBeTruthy();
  });
});

it("the strip stands above the composer only while a thread is at work", async () => {
  const { rerender } = render(
    <KolBaglami value={islevler("onay")}>
      <KolSeridi kollar={[KOL]} />
    </KolBaglami>,
  );
  await userEvent.click(screen.getByRole("button", { name: /Testleri yaz.*Onay bekliyor/ }));
  expect(ac).toHaveBeenCalledWith("k1");
  rerender(
    <KolBaglami value={islevler("bitti")}>
      <KolSeridi kollar={[KOL]} />
    </KolBaglami>,
  );
  expect(screen.queryByRole("button")).toBeNull();
});

describe("the panel", () => {
  const gonder = vi.fn(async (_metin: string) => {});
  const ciz = (hal: "calisiyor" | "bitti") => {
    const [sec, kapat, durdur] = [vi.fn(), vi.fn(), vi.fn()];
    render(
      <KolPaneli
        kollar={[
          { kol: KOL, hal },
          { kol: { kimlik: "k2", baslik: "Belge" }, hal: "bitti" },
        ]}
        secili="k1"
        onSec={sec}
        onKapat={kapat}
        onDurdur={durdur}
        onGonder={gonder}
      >
        konuşma
      </KolPaneli>,
    );
    return { sec, kapat, durdur };
  };
  beforeEach(() => gonder.mockReset());

  it("goes to another thread, stops and closes", async () => {
    const { sec, kapat, durdur } = ciz("calisiyor");
    const panel = screen.getByRole("complementary", { name: "İş kolu: Testleri yaz" });
    expect(within(panel).getByText("konuşma")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /Belge/ }));
    expect(sec).toHaveBeenCalledWith("k2");
    await userEvent.click(screen.getByRole("button", { name: "İş kolunu durdur" }));
    expect(durdur).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "İş kolunu kapat" }));
    expect(kapat).toHaveBeenCalled();
  });

  it("nothing is left to stop once it is done", () => {
    ciz("bitti");
    expect(screen.queryByRole("button", { name: "İş kolunu durdur" })).toBeNull();
  });

  it("sends with Enter, and keeps the words where they did not arrive", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    ciz("calisiyor");
    const kutu = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Bu iş koluna yaz" });
    gonder.mockRejectedValueOnce(new Error("yok"));
    await userEvent.type(kutu, "kısa tut{Enter}");
    expect(gonder).toHaveBeenLastCalledWith("kısa tut");
    expect((await screen.findByRole("alert")).textContent).toContain("ulaşmadı");
    expect(kutu.value).toBe("kısa tut");
    await userEvent.type(kutu, "{Enter}");
    expect(kutu.value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
