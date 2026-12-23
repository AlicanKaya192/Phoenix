import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { adaIcerigi } from "../ada/adaIcerigi";
import { type Parca, sohbetDurumu } from "../durum/sohbet";
import { ajanSatirlari } from "../oda/odaDurumu";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { sesOlayi } from "../sesler/sesOlayi";
import { Akis } from "../sohbet/Akis";
import { oturumHali } from "../yanYana/oturumHali";
import { KopmaBaglami, type KopmaIslevleri } from "./baglam";

let seq = 0;
function olay(govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: "s", at_ms: seq * 1000, ...govde } as Event;
}

const basladi = () => olay({ type: "session_started", agent: "codex", model: null, cwd: "C:/p" });
const mesaj = (text = "test et") => olay({ type: "user_message", text });
const komut = (kimlik = "t1", command = "pytest -q") =>
  olay({ type: "tool_started", tool_use_id: kimlik, tool: "Bash", input: { command } });
const koptu = (...interrupted: string[]) => olay({ type: "agent_lost", interrupted });
const baglandi = () => olay({ type: "agent_reconnected", recorded: 148 });
const baglanamadi = () => olay({ type: "agent_not_reconnected" });
const cevaplandi = (again: boolean) => olay({ type: "interrupted_settled", again });
const surdu = () => olay({ type: "turn_continued" });
const kapandi = () => olay({ type: "session_ended", reason: "agent_exited" });

function parcalar(olaylar: Event[]): Parca[] {
  return sohbetDurumu(olaylar).ogeler.flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []));
}
const kart = (olaylar: Event[]) => parcalar(olaylar).find((parca) => parca.tur === "yaridaKalan");

describe("a turn whose agent died", () => {
  it("goes on under two marks when nothing was running", () => {
    const durum = sohbetDurumu([basladi(), mesaj(), koptu(), baglandi(), surdu()]);

    expect(durum.ogeler.map((oge) => oge.tur)).toEqual(["kullanici", "kopma", "yenidenBaglandi"]);
    expect(durum.turSuruyor).toBe(true);
    expect(durum.bitti).toBe(false);
  });

  it("asks about the calls that were cut off, and only about those", () => {
    const olaylar = [
      basladi(),
      mesaj(),
      komut("t1", "ls"),
      olay({ type: "tool_finished", tool_use_id: "t1", is_error: false, output: "" }),
      komut("t2"),
      koptu("t2"),
      baglandi(),
    ];
    const durum = sohbetDurumu(olaylar);
    const sorulan = kart(olaylar);

    expect(durum.turSuruyor).toBe(false);
    expect(sorulan).toMatchObject({ seq: olaylar[5]?.seq, yeniden: null });
    expect(sorulan?.tur === "yaridaKalan" && sorulan.araclar.map((arac) => arac.kimlik)).toEqual([
      "t2",
    ]);
    const [ilk] = parcalar(olaylar);
    expect(ilk?.tur === "araclar" && ilk.araclar.map((arac) => arac.yarida ?? false)).toEqual([
      false,
      true,
    ]);
    expect(kart([...olaylar, cevaplandi(true), surdu()])).toMatchObject({ yeniden: true });
    expect(kart([...olaylar, cevaplandi(false), mesaj("dur")])).toMatchObject({ yeniden: false });
  });

  it("asks also when Phoenix itself was ended in the middle of it", () => {
    const olaylar = [basladi(), mesaj(), komut(), koptu("t1"), kapandi()];

    expect(kart(olaylar)).toMatchObject({ yeniden: null });
  });

  it("only says so when the agent could not be started again", () => {
    const olaylar = [basladi(), mesaj(), komut(), koptu("t1"), baglanamadi(), kapandi()];

    expect(kart(olaylar)).toBeUndefined();
    expect(parcalar(olaylar).at(-1)).toEqual({ tur: "surdurulemedi" });
  });

  it("closes the cards nobody hears an answer to any more", () => {
    const izin = olay({
      type: "permission_requested",
      request_id: "p",
      fingerprint: "f",
      tool_use_id: null,
      tool: "Bash",
      input: { command: "ls" },
      risk: "normal",
    });
    const soru = olay({ type: "question_asked", request_id: "q", fingerprint: "f", questions: [] });
    const sir = olay({
      type: "secret_requested",
      request_id: "x",
      fingerprint: "f",
      command: "c",
      names: [],
    });

    const acik = parcalar([basladi(), mesaj(), izin, soru, sir, koptu(), baglandi()]);

    expect(acik).toMatchObject([
      { karar: "deny", kaynak: "error" },
      { kaynak: "error" },
      { verildi: false, kaynak: "error" },
    ]);
  });

  it("does not show a turn that waits to go on as an empty message", () => {
    const bekleyen = olay({ type: "turn_waiting", text: "", reason: "paused" });

    expect(sohbetDurumu([basladi(), mesaj(), koptu(), baglandi(), bekleyen]).kuyruk).toEqual([]);
  });
});

describe("what the rest of the window says of it", () => {
  const OTURUM = {
    session_id: "s",
    title: "Test",
    cwd: "C:/p",
    agent: "codex",
    running: true,
  } as SessionSummary;
  const sorulan = () => [basladi(), mesaj(), komut(), koptu("t1"), baglandi()];
  const oda = (olaylar: Event[]) => ajanSatirlari([OTURUM], new Map([["s", olaylar]]))[0]?.durum;
  const ada = (olaylar: Event[]) =>
    adaIcerigi([OTURUM], new Map([["s", olaylar]]), seq * 1000, { neZaman: "her", komut: true });

  it("is that the user is awaited while calls are unsettled", () => {
    const olaylar = sorulan();
    expect(oturumHali(olaylar, true)).toBe("onay");
    expect(oda(olaylar)).toBe("izin");
    expect(ada(olaylar)).toMatchObject({ tur: "cevap", oturum: "s" });
    expect(sesOlayi(koptu("t1"))).toBe("onay");
  });

  it("is that the agent works once it goes on", () => {
    const olaylar = [...sorulan(), cevaplandi(true), surdu()];
    expect(oturumHali(olaylar, true)).toBe("calisiyor");
    expect(oda(olaylar)).toBe("calisiyor");
    expect(ada(olaylar).tur).toBe("dusunuyor");
    expect(sesOlayi(koptu())).toBeNull();
  });
});

describe("the card of calls that were cut off", () => {
  const islevler = () => ({
    yinele: vi.fn<KopmaIslevleri["yinele"]>(async () => {}),
    mesajYaz: vi.fn(),
    yeniOturum: vi.fn(),
  });
  function ciz(olaylar: Event[], verilen: KopmaIslevleri | null) {
    render(
      <KopmaBaglami value={verilen}>
        <Akis ogeler={sohbetDurumu(olaylar).ogeler} />
      </KopmaBaglami>,
    );
  }
  const sorulan = () => [basladi(), mesaj(), komut(), koptu("t1"), baglandi()];

  it("names the call and has it made again once", async () => {
    const verilen = islevler();
    const olaylar = sorulan();
    ciz(olaylar, verilen);

    const cagri = screen.getByRole("group", { name: "Bir araç çağrısı yarıda kaldı" });
    expect(cagri.textContent).toContain("pytest -q");
    expect(screen.getByText("yarıda kaldı")).toBeTruthy();
    expect(screen.getByText("Yeniden bağlandı · kayıt eksiksiz, 148 olay")).toBeTruthy();
    const dugme = screen.getByRole("button", { name: /Yeniden çalıştır/ });
    await userEvent.click(dugme);
    await userEvent.click(dugme);

    expect(verilen.yinele).toHaveBeenCalledTimes(1);
    expect(verilen.yinele).toHaveBeenCalledWith(olaylar[3]?.seq);
  });

  it("answers the number keys: one runs, two goes to the composer", async () => {
    const verilen = islevler();
    ciz(sorulan(), verilen);

    await userEvent.keyboard("2");
    expect(verilen.mesajYaz).toHaveBeenCalledTimes(1);
    expect(verilen.yinele).not.toHaveBeenCalled();
    await userEvent.keyboard("1");
    expect(verilen.yinele).toHaveBeenCalledTimes(1);
  });

  it("can be tried again when the answer did not arrive", async () => {
    const verilen = islevler();
    verilen.yinele.mockRejectedValueOnce(new Error("yok"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    ciz(sorulan(), verilen);

    const dugme = screen.getByRole<HTMLButtonElement>("button", { name: /Yeniden çalıştır/ });
    await userEvent.click(dugme);
    expect(dugme.disabled).toBe(false);
    await userEvent.click(dugme);
    expect(verilen.yinele).toHaveBeenCalledTimes(2);
  });

  it("offers nothing once it is settled, or where the session is only read", () => {
    ciz([...sorulan(), cevaplandi(true), surdu()], islevler());
    expect(screen.getByText("yeniden çalıştırılması istendi")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Yeniden çalıştır/ })).toBeNull();
  });

  it("offers nothing where the session is only read", () => {
    ciz(sorulan(), null);
    expect(screen.queryByRole("button", { name: /Yeniden çalıştır/ })).toBeNull();
  });

  it("offers a new session when the agent could not be started again", async () => {
    const verilen = islevler();
    ciz([basladi(), mesaj(), komut(), koptu("t1"), baglanamadi(), kapandi()], verilen);

    expect(screen.getByRole("alert").textContent).toContain(
      "Codex oturumu kaldığı yerden sürdürülemiyor",
    );
    await userEvent.click(screen.getByRole("button", { name: "Yeni oturum başlat" }));
    expect(verilen.yeniOturum).toHaveBeenCalledTimes(1);
  });
});
