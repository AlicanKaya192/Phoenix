import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DilBaglami } from "../dil/dil";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { LaterHeld } from "../protokol/uretilen/LaterHeld";
import type { LaterRequest } from "../protokol/uretilen/LaterRequest";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { GorevSohbeti } from "./GorevSohbeti";
import { KotaBandi, otekiKotalar } from "./KotaBekleyisi";
import { ORNEK_BEKLEYEN, ORNEK_KOTA, ORNEK_SIMDI, ORNEK_SONRAKILER } from "./ornekSonra";
import { SonrakiMesajlar } from "./SonrakiMesajlar";
import { BAKMA_ARASI_MS, useSonrakiMesajlar } from "./useSonrakiMesajlar";
import { ZamanDugmesi } from "./ZamanDugmesi";

const simdi = () => ORNEK_SIMDI;
const dugme = (ad: string | RegExp) => screen.getByRole("button", { name: ad });
const tikla = (ad: string | RegExp) => userEvent.click(dugme(ad));
const ciz = (oge: React.ReactNode) => render(<DilBaglami value="tr">{oge}</DilBaglami>).container;

afterEach(() => vi.useRealTimers());

describe("the messages that wait for their time", () => {
  const [ilk] = ORNEK_SONRAKILER;
  if (!ilk) {
    throw new Error("the sample has messages");
  }
  const tutulan = (held: LaterHeld) => [{ ...ilk, held }];

  it("stand there with their time until they are sent", () => {
    ciz(<SonrakiMesajlar mesajlar={ORNEK_SONRAKILER} onIste={async () => null} simdi={simdi} />);

    const liste = screen.getByRole("region", { name: "Zamanlanmış 2 mesaj" });
    expect(liste.textContent).toContain("Bugün 18:00");
    expect(liste.textContent).toContain("Yarın 08:30");
    expect(screen.queryByRole("button", { name: "Şimdi gönder" })).toBeNull();
  });

  it("draw nothing where there are none", () => {
    expect(
      ciz(<SonrakiMesajlar mesajlar={[]} onIste={async () => null} simdi={simdi} />).textContent,
    ).toBe("");
  });

  it("can be cancelled, and say why when that came to nothing", async () => {
    const onIste = vi.fn(async (_: LaterRequest) => "Bu mesaj artık listede değil.");
    ciz(<SonrakiMesajlar mesajlar={[ilk]} onIste={onIste} simdi={simdi} />);
    await tikla("İptal");

    expect(onIste).toHaveBeenCalledWith({ kind: "cancel", id: "m-1" });
    expect(screen.getByRole("alert").textContent).toBe("Bu mesaj artık listede değil.");
  });

  it("can be changed; a time that has passed is not asked for", async () => {
    const onIste = vi.fn(async (_: LaterRequest) => null);
    ciz(<SonrakiMesajlar mesajlar={[ilk]} onIste={onIste} simdi={simdi} />);
    await tikla("Düzenle");
    const pencere = within(screen.getByRole("dialog"));
    const saat = pencere.getByRole("textbox", { name: "Saat" });
    await userEvent.clear(saat);
    await userEvent.type(saat, "10:00");
    await tikla("Kaydet");
    expect(pencere.getByRole("alert").textContent).toContain("henüz geçmemiş");
    expect(onIste).not.toHaveBeenCalled();

    await userEvent.clear(saat);
    await userEvent.type(saat, "19:15");
    const metin = pencere.getByRole("textbox", { name: "Mesaj" });
    await userEvent.clear(metin);
    await userEvent.type(metin, "Özetle");
    await tikla("Kaydet");

    expect(onIste).toHaveBeenCalledWith({
      kind: "edit",
      id: "m-1",
      text: "Özetle",
      at_ms: new Date(2026, 11, 18, 19, 15).getTime(),
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("say why one was not sent, and send it at a press", async () => {
    const onIste = vi.fn(async (_: LaterRequest) => null);
    ciz(<SonrakiMesajlar mesajlar={tutulan({ kind: "missed" })} onIste={onIste} simdi={simdi} />);
    expect(screen.getByText(/Phoenix çalışmıyordu/)).toBeTruthy();
    await tikla("Şimdi gönder");

    expect(onIste).toHaveBeenCalledWith({ kind: "send_now", id: "m-1" });
  });

  it("tell when the usage renews, and that it is unknown when nobody said", () => {
    const metin = (resets_at_ms: number | null) =>
      ciz(
        <SonrakiMesajlar
          mesajlar={tutulan({ kind: "quota", quota: { ...ORNEK_KOTA, resets_at_ms } })}
          onIste={async () => null}
          simdi={simdi}
        />,
      ).textContent;
    expect(metin(ORNEK_KOTA.resets_at_ms)).toContain("yenilenme: bugün 17:00");
    expect(metin(null)).toContain("yenilenme zamanı bilinmiyor");
  });

  it("cannot be sent past the policy", () => {
    ciz(
      <SonrakiMesajlar
        mesajlar={tutulan({ kind: "locked_by_policy" })}
        onIste={async () => null}
        simdi={simdi}
      />,
    );
    expect(screen.getByText(/politika dosyası izin vermiyor/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Şimdi gönder" })).toBeNull();
  });
});

describe("picking the time in the composer", () => {
  const ac = (ek: Partial<Parameters<typeof ZamanDugmesi>[0]> = {}) => {
    const onSec = vi.fn();
    const onGonder = vi.fn((olay: React.FormEvent) => olay.preventDefault());
    ciz(
      <form onSubmit={onGonder}>
        <ZamanDugmesi
          secili={null}
          onSec={onSec}
          yenilenmeMs={null}
          engel={null}
          simdi={simdi}
          {...ek}
        />
      </form>,
    );
    return { onSec, onGonder };
  };

  it("takes one of the moments offered", async () => {
    const { onSec } = ac();
    await tikla("Mesajı zamanla");
    await tikla(/^Sabah/);

    expect(onSec).toHaveBeenCalledWith(new Date(2026, 11, 19, 9).getTime());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("offers the renewal of the usage when the CLI has said it", async () => {
    const { onSec } = ac({ yenilenmeMs: ORNEK_KOTA.resets_at_ms });
    await tikla("Mesajı zamanla");
    await tikla(/^Kota yenilenince/);

    expect(onSec).toHaveBeenCalledWith(ORNEK_KOTA.resets_at_ms);
  });

  it("takes a written time at Enter, and does not send the message with it", async () => {
    vi.useFakeTimers({ now: ORNEK_SIMDI, toFake: ["Date"] });
    const { onSec, onGonder } = ac();
    await tikla("Mesajı zamanla");
    const saat = screen.getByRole("textbox", { name: "Saat" });
    await userEvent.clear(saat);
    await userEvent.type(saat, "13:00{Enter}");
    expect(screen.getByRole("alert").textContent).toContain("henüz geçmemiş");
    await userEvent.clear(saat);
    await userEvent.type(saat, "22:45{Enter}");

    expect(onSec).toHaveBeenCalledExactlyOnceWith(new Date(2026, 11, 18, 22, 45).getTime());
    expect(onGonder).not.toHaveBeenCalled();
  });

  it("shows the time that is picked, and lets go of it", async () => {
    const { onSec } = ac({ secili: new Date(2026, 11, 19, 9).getTime() });
    expect(dugme("Yarın 09:00 gönderilecek")).toBeTruthy();
    await tikla("Zamanı kaldır");

    expect(onSec).toHaveBeenCalledWith(null);
  });

  it("says why no time can be picked", async () => {
    ac({ engel: "Dosya ya da resim eklenmiş mesaj zamanlanamaz." });
    await tikla("Mesajı zamanla");

    expect(screen.getByRole("alert").textContent).toContain("zamanlanamaz");
    expect(screen.queryByRole("textbox", { name: "Saat" })).toBeNull();
  });
});

function Liste({
  cekirdek,
  oturum,
  gidenler,
}: {
  cekirdek: { istek: (istek: Request) => Promise<ResponseBody> };
  oturum: string | null;
  gidenler: number;
}) {
  const { liste } = useSonrakiMesajlar(cekirdek, oturum, gidenler);
  return <p>{liste ? `${liste.messages.length} mesaj` : "yok"}</p>;
}

describe("the list as the core has it", () => {
  const cevap: ResponseBody = {
    type: "later_messages",
    reply: { kind: "listing", messages: ORNEK_SONRAKILER, quota: null, allowed: true },
  };

  it("is asked for again after a while and after a message was sent", async () => {
    vi.useFakeTimers();
    const istek = vi.fn(async (_: Request) => cevap);
    const cekirdek = { istek };
    const { rerender } = render(<Liste cekirdek={cekirdek} oturum="s-1" gidenler={1} />);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.getByText("2 mesaj")).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(BAKMA_ARASI_MS));
    expect(istek).toHaveBeenCalledTimes(2);

    rerender(<Liste cekirdek={cekirdek} oturum="s-1" gidenler={2} />);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(istek).toHaveBeenCalledTimes(3);
  });

  it("is never that of another chat, nor kept when the core does not answer", async () => {
    let olur = true;
    const cekirdek = {
      istek: async () => {
        if (!olur) {
          throw new IstekHatasi({ code: "internal", message: "refused", agent_state: null });
        }
        return cevap;
      },
    };
    const { rerender } = render(<Liste cekirdek={cekirdek} oturum="s-1" gidenler={0} />);
    await screen.findByText("2 mesaj");
    olur = false;
    rerender(<Liste cekirdek={cekirdek} oturum="s-2" gidenler={0} />);
    expect(screen.getByText("yok")).toBeTruthy();
    rerender(<Liste cekirdek={cekirdek} oturum={null} gidenler={0} />);
    expect(screen.getByText("yok")).toBeTruthy();
  });
});

describe("a run that waits for usage", () => {
  const sohbet = (quota = ORNEK_BEKLEYEN.quota, onIste = vi.fn(async () => null)) => {
    const kutu = ciz(
      <GorevSohbeti
        calistirma={{ ...ORNEK_BEKLEYEN, quota }}
        ajan="claude"
        simdi={ORNEK_SIMDI}
        onIste={onIste}
      >
        <p>akış</p>
      </GorevSohbeti>,
    );
    return { kutu, onIste };
  };

  it("says which task began the chat, and what it waits for", () => {
    const { kutu } = sohbet();

    expect(kutu.textContent).toContain("Ders bağlantıları görevi bu sohbeti başlattı");
    expect(kutu.textContent).toContain("Claude kullanım kotası doldu");
    expect(kutu.textContent).toContain("yenilenme: bugün 17:00 · Claude Code bildirdi");
  });

  it("does not guess when the usage renews", () => {
    const { kutu } = sohbet({ ...ORNEK_KOTA, resets_at_ms: null });

    expect(kutu.textContent).toContain("yenilenme zamanı bilinmiyor");
    expect(kutu.textContent).toContain("tahmin etmez");
  });

  it("can be stopped or tried at once", async () => {
    const { onIste } = sohbet();
    await tikla("Görevi durdur");
    await tikla("Şimdi dene");

    expect(onIste.mock.calls).toEqual([
      [{ kind: "stop_run", run_id: "baglanti-1" }],
      [{ kind: "try_run", run_id: "baglanti-1" }],
    ]);
  });

  it("has no card once it goes on, and another chat has neither", () => {
    const { kutu } = sohbet(null);
    expect(kutu.textContent).toContain("görevi bu sohbeti başlattı");
    expect(screen.queryByRole("button")).toBeNull();

    const baska = ciz(
      <GorevSohbeti calistirma={null} ajan="claude" simdi={ORNEK_SIMDI} onIste={async () => null}>
        <p>akış</p>
      </GorevSohbeti>,
    );
    expect(baska.textContent).toBe("akış");
  });

  it("shows the other agents' usage, unknown where nothing is known", () => {
    const raporlar: AgentReport[] = (["claude", "codex", "gemini", "local"] as const).map(
      (agent) => ({ agent, state: { status: "ready" }, version: null }),
    );
    const pencere = (utilization: number, resets_at_ms: number) => ({
      pencereler: [{ name: "five_hour", utilization, resets_at_ms, duration_mins: 300 }],
      anMs: ORNEK_SIMDI.getTime(),
    });
    const simdiMs = ORNEK_SIMDI.getTime();
    const otekiler = (yenilenme: number) =>
      otekiKotalar(raporlar, new Map([["codex", pencere(42, yenilenme)]]), "claude", ORNEK_SIMDI);
    expect(otekiler(simdiMs + 1)).toEqual([
      { ajan: "codex", yuzde: 42 },
      { ajan: "gemini", yuzde: null },
    ]);
    expect(otekiler(simdiMs - 1)[0]).toEqual({ ajan: "codex", yuzde: null });

    const bant = ciz(
      <KotaBandi
        calistirma={ORNEK_BEKLEYEN}
        quota={ORNEK_KOTA}
        ajan="claude"
        otekiler={otekiler(simdiMs + 1)}
        simdi={ORNEK_SIMDI}
      />,
    ).textContent;
    expect(bant).toContain("Claudedoldu, yenilenme: bugün 17:00");
    expect(bant).toContain("Codex%42 kullanıldı");
    expect(bant).toContain("Geminibilinmiyor");
  });
});
