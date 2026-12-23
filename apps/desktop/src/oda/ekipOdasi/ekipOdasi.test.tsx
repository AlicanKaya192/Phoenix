import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DILLER, DilBaglami } from "../../dil/dil";
import type { Izin } from "../../durum/sohbet";
import { sohbetDurumu } from "../../durum/sohbet";
import { BaglantiKoptu } from "../../protokol/istemci";
import type { Event } from "../../protokol/uretilen/Event";
import type { EventKind } from "../../protokol/uretilen/EventKind";
import type { Request } from "../../protokol/uretilen/Request";
import type { ResponseBody } from "../../protokol/uretilen/ResponseBody";
import type { RoomEvent } from "../../protokol/uretilen/RoomEvent";
import type { RoomRequest } from "../../protokol/uretilen/RoomRequest";
import type { RoomView } from "../../protokol/uretilen/RoomView";
import { IzinKarti } from "../../sohbet/IzinKarti";
import { TasarimKipi } from "../../uygulama/TasarimKipi";
import { CanliEkipOdasi } from "./CanliEkipOdasi";
import { EkipOdasi } from "./EkipOdasi";
import css from "./ekipOdasi.css?raw";
import { OdadanMesaj, useOdaEylemi } from "./OdadanMesaj";
import { type OdaIstegi, type OdaSorunu, odaHareketi, seslenilenler } from "./odaVerisi";
import {
  INCELEYICI,
  KAPALI_ODA,
  LIDERLI_ODA,
  LIDERSIZ_ODA,
  ODA_ANI,
  PLANLAYICI,
  UYGULAYICI,
} from "./ornekOda";

function odayiCiz(oda: RoomView = LIDERSIZ_ODA, sorun: OdaSorunu | null = null) {
  const istekler: OdaIstegi[] = [];
  const sor = async (istek: OdaIstegi) => {
    istekler.push(istek);
    return sorun;
  };
  render(<EkipOdasi secici={null} proje="Odyssey" oda={oda} sor={sor} simdi={() => ODA_ANI} />);
  return istekler;
}

const yazi = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: /Odaya yaz/ });

describe("the design's frames of the room", () => {
  it("draw the leader, the messages with their fate, and the notes with who wrote them", () => {
    render(<TasarimKipi ekran="oda-ekip-odasi-lider" />);

    const oda = within(screen.getByRole("log", { name: "Oda" }));
    expect(oda.getAllByRole("listitem")).toHaveLength(5);
    expect(oda.getAllByText("yanıt turu başlamadı")).toHaveLength(2);
    expect(oda.getByText("sırasını bekliyor")).toBeTruthy();
    expect(oda.getAllByText("lider")).toHaveLength(2);
    expect(screen.getByText("zincir 2 / 8")).toBeTruthy();
    expect(screen.getByText("sen seçtin")).toBeTruthy();
    expect(screen.getByText("Test komutu: pytest -q")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Lider modu" }).ariaChecked).toBe("true");
  });

  it("draw who waits for whom, and who only watches", () => {
    render(<TasarimKipi ekran="oda-ekip-odasi-lider" />);

    const kart = within(screen.getByRole("region", { name: "İzleme ve bekleme" }));
    expect(kart.getByText("2 ajan")).toBeTruthy();
    expect(kart.getByText("bekliyor: Uygulayıcı turunu bitirince")).toBeTruthy();
    expect(kart.getByText("izliyor: app/ders")).toBeTruthy();
    expect(kart.getByText("yalnızca okur")).toBeTruthy();
  });

  it("draw the choice of a leader over the room", () => {
    render(<TasarimKipi ekran="oda-ekip-odasi" />);

    const pencere = within(screen.getByRole("dialog", { name: "Lider modunu aç" }));
    expect(pencere.getAllByRole("radio")).toHaveLength(4);
    expect(pencere.getByText(/kimseye yetki veremez/)).toBeTruthy();
    expect(screen.getByText("Lider yok")).toBeTruthy();
  });

  it("say what opening the room costs before it is opened", () => {
    render(<TasarimKipi ekran="oda-ekip-odasi-kapali" />);

    expect(screen.getByText(/kota daha hızlı biter/)).toBeTruthy();
    expect(screen.getByText(/ilk kez iş verirken sana sorulur/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Odayı aç" })).toBeTruthy();
    expect(screen.queryByRole("log")).toBeNull();
  });
});

describe("a message to the room", () => {
  it("goes with Enter to everyone, and is gone from the field once it was taken", async () => {
    const istekler = odayiCiz();
    expect(screen.getByText("Odadaki 4 ajanın her biri bu mesajla bir tur alır.")).toBeTruthy();

    await userEvent.type(yazi(), "Testleri bitirin.{Shift>}{Enter}{/Shift}Sonra yazın.");
    expect(istekler).toEqual([]);
    await userEvent.type(yazi(), "{Enter}");

    expect(istekler).toEqual([
      { ask: "post", to: null, text: "Testleri bitirin.\nSonra yazın.", no_reply: false },
    ]);
    await waitFor(() => expect(yazi().value).toBe(""));
  });

  it("is not sent empty, nor while a word is being composed", async () => {
    const istekler = odayiCiz();

    await userEvent.type(yazi(), "  {Enter}");
    fireEvent.change(yazi(), { target: { value: "こんにち" } });
    fireEvent.keyDown(yazi(), { key: "Enter", isComposing: true });

    expect(istekler).toEqual([]);
  });

  it("goes to the one agent an @ names, chosen with the keyboard", async () => {
    const istekler = odayiCiz();

    await userEvent.type(yazi(), "@");
    const adaylar = within(screen.getByRole("listbox", { name: "Odadaki ajanlar" }));
    expect(adaylar.getAllByRole("option")).toHaveLength(4);
    await userEvent.type(yazi(), "{ArrowDown}{Enter}");
    expect(screen.getByText("Uygulayıcı bu mesajla bir tur alır.")).toBeTruthy();
    await userEvent.type(yazi(), "Testi yaz.{Enter}");

    expect(istekler).toEqual([
      { ask: "post", to: UYGULAYICI.session_id, text: "Testi yaz.", no_reply: false },
    ]);
    await userEvent.type(yazi(), "{Backspace}");
    expect(screen.queryByRole("button", { name: "Uygulayıcı yerine odaya yaz" })).toBeNull();
  });

  it("starts no turn when no answer is wanted, and says whom it goes to otherwise", async () => {
    const istekler = odayiCiz(LIDERLI_ODA);
    expect(screen.getByText("Lider Planlayıcı bu mesajla bir tur alır.")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Yanıt gerekmiyor" }));
    expect(screen.getByText("Mesaj odada görünür, kimseye tur başlatmaz.")).toBeTruthy();
    await userEvent.type(yazi(), "Bilgi olsun.{Enter}");

    expect(istekler[0]).toMatchObject({ no_reply: true });
  });

  it("stays in the field with the reason when it was not taken", async () => {
    odayiCiz(LIDERSIZ_ODA, "secret");

    await userEvent.type(yazi(), "anahtar{Enter}");

    expect((await screen.findByRole("alert")).textContent).toContain("anahtara ya da şifreye");
    expect(yazi().value).toBe("anahtar");
  });

  it("tells what to do once the agents have used up their turns", () => {
    odayiCiz({ ...LIDERLI_ODA, chain: 8 });

    expect(screen.getByRole("status").textContent).toContain("Sürmesi için odaya yaz");
  });
});

describe("the names an @ may mean", () => {
  it("are found as Turkish writes them, and only at the start of the message", () => {
    const uyeler = LIDERLI_ODA.members;
    expect(seslenilenler("@in", uyeler)).toEqual([INCELEYICI]);
    expect(seslenilenler("@İN", uyeler)).toEqual([INCELEYICI]);
    expect(seslenilenler("selam @in", uyeler)).toEqual([]);
    expect(seslenilenler("@in bak", uyeler)).toEqual([]);
  });
});

describe("the leader", () => {
  it("is chosen by the user in the dialog and let go with the switch", async () => {
    const istekler = odayiCiz();

    await userEvent.click(screen.getByRole("switch", { name: "Lider modu" }));
    expect(istekler).toEqual([]);
    await userEvent.click(screen.getByRole("radio", { name: /İnceleyici/ }));
    await userEvent.click(screen.getByRole("button", { name: "Aç" }));

    expect(istekler).toEqual([{ ask: "set_leader", session_id: INCELEYICI.session_id }]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("is let go without a question", async () => {
    const istekler = odayiCiz(LIDERLI_ODA);

    await userEvent.click(screen.getByRole("switch", { name: "Lider modu" }));

    expect(istekler).toEqual([{ ask: "set_leader", session_id: null }]);
  });

  it("that has stopped is said to have stopped", () => {
    odayiCiz({ ...LIDERLI_ODA, members: [UYGULAYICI] });

    expect(screen.getByText("Lider şu an çalışmıyor")).toBeTruthy();
  });

  it("cannot be chosen where nobody runs", async () => {
    odayiCiz({ ...LIDERSIZ_ODA, members: [] });

    await userEvent.click(screen.getByRole("switch", { name: "Lider modu" }));

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Aç" }).disabled).toBe(true);
    expect(screen.getByText(/önce bu projede bir ajan başlat/)).toBeTruthy();
  });
});

describe("the room's notes", () => {
  it("are deleted for good only after a second word", async () => {
    const istekler = odayiCiz();

    await userEvent.click(screen.getByRole("button", { name: "Notu sil: Test komutu: pytest -q" }));
    expect(istekler).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Sil" }));

    expect(istekler).toEqual([{ ask: "delete_note", id: "n-2" }]);
  });

  it("are added by the user too", async () => {
    const istekler = odayiCiz();

    await userEvent.type(
      screen.getByRole("textbox", { name: /Herkesin bilmesi gereken/ }),
      "Dal: main{Enter}",
    );

    expect(istekler).toEqual([{ ask: "add_note", text: "Dal: main" }]);
  });
});

/** A core with one room; it records what it is asked. */
class SahteCekirdek {
  readonly istekler: RoomRequest[] = [];
  oda: RoomView = LIDERSIZ_ODA;
  kopuk = false;
  /** Answers wait here instead of coming at once. */
  bekleyen: ((cevap: ResponseBody) => void)[] | null = null;

  readonly istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "room") {
      throw new Error(`unexpected request: ${istek.method}`);
    }
    if (this.kopuk) {
      throw new BaglantiKoptu();
    }
    this.istekler.push(istek.params.request);
    if (this.bekleyen) {
      return new Promise((coz) => this.bekleyen?.push(coz));
    }
    return this.cevap(this.oda);
  };

  cevap(room: RoomView): ResponseBody {
    return { type: "room", reply: { reply: "room", room } };
  }
}

const KLASOR = "C:\\kod\\odyssey";

function canli(cekirdek: SahteCekirdek, hareket: number, klasor: string | null = KLASOR) {
  return (
    <CanliEkipOdasi
      cekirdek={cekirdek}
      secici={null}
      klasor={klasor}
      proje="odyssey"
      hareket={hareket}
      simdi={() => ODA_ANI}
    />
  );
}

describe("the live room", () => {
  it("is read for the project, and again when something happened there", async () => {
    const cekirdek = new SahteCekirdek();
    const { rerender } = render(canli(cekirdek, 1));
    expect(await screen.findByText("zincir 2 / 8")).toBeTruthy();

    cekirdek.oda = { ...LIDERSIZ_ODA, chain: 3 };
    rerender(canli(cekirdek, 2));

    expect(await screen.findByText("zincir 3 / 8")).toBeTruthy();
    expect(cekirdek.istekler).toEqual([
      { ask: "view", folder: KLASOR },
      { ask: "view", folder: KLASOR },
    ]);
  });

  it("shows the latest answer, whichever comes last", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.bekleyen = [];
    const { rerender } = render(canli(cekirdek, 1));
    rerender(canli(cekirdek, 2));
    await waitFor(() => expect(cekirdek.bekleyen).toHaveLength(2));
    const [eski, yeni] = cekirdek.bekleyen;

    await act(async () => yeni?.(cekirdek.cevap({ ...LIDERSIZ_ODA, chain: 5 })));
    await act(async () => eski?.(cekirdek.cevap({ ...LIDERSIZ_ODA, chain: 4 })));

    expect(screen.getByText("zincir 5 / 8")).toBeTruthy();
  });

  it("says so when it cannot be read, and reads again when asked", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.kopuk = true;
    render(canli(cekirdek, 1));
    expect((await screen.findByRole("alert")).textContent).toContain("Oda okunamadı.");

    cekirdek.kopuk = false;
    await userEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));

    expect(await screen.findByText("zincir 2 / 8")).toBeTruthy();
  });

  it("asks nothing where there is no project", () => {
    const cekirdek = new SahteCekirdek();
    render(canli(cekirdek, 1, null));

    expect(screen.getByText(/önce bir proje klasörü seç/)).toBeTruthy();
    expect(cekirdek.istekler).toEqual([]);
  });

  it("opens the room only when the user says so", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.oda = KAPALI_ODA;
    render(canli(cekirdek, 1));
    await screen.findByText("odyssey: oda kapalı");
    cekirdek.oda = { ...KAPALI_ODA, open: true };

    await userEvent.click(screen.getByRole("button", { name: "Odayı aç" }));

    expect(cekirdek.istekler.at(-1)).toEqual({ ask: "set_open", folder: KLASOR, open: true });
    expect(await screen.findByText("Odada henüz mesaj yok.")).toBeTruthy();
  });
});

let seq = 0;
const olay = (kind: EventKind): Event => {
  seq += 1;
  return { seq, session_id: "s-1", at_ms: seq, ...kind } as Event;
};
const cagri = (tool: string, kimlik: string) => [
  olay({ type: "tool_started", tool_use_id: kimlik, tool, input: {} }),
  olay({ type: "tool_finished", tool_use_id: kimlik, is_error: false, output: "" }),
];

describe("what happens in the sessions", () => {
  it("is a reason to look again only when it can change the room", () => {
    const sayi = (...olaylar: Event[]) => odaHareketi(new Map([["s-1", olaylar]]));
    expect(sayi(...cagri("Bash", "a"), ...cagri("mcp__phoenix__search_memory", "b"))).toBe(0);
    expect(sayi(...cagri("mcp__phoenix__room_note", "c"))).toBe(1);
    const odadan: Event[] = [
      olay({
        type: "room_received",
        handoff_id: "h",
        from: { kind: "agent", member: PLANLAYICI },
        text: "Bak.",
        limit: null,
      }),
      olay({ type: "handoff_delivered", handoff_id: "h" }),
    ];
    expect(sayi(...odadan)).toBe(2);
  });
});

describe("in the chat", () => {
  const gelen = olay({
    type: "room_received",
    handoff_id: "h-1",
    from: { kind: "agent", member: PLANLAYICI },
    text: "Testi yaz.",
    limit: null,
  });

  it("a message from the room stands where its turn begins, once it has reached the agent", () => {
    const ogeler = (...olaylar: Event[]) => sohbetDurumu(olaylar, "claude").ogeler;
    expect(ogeler(gelen)).toEqual([]);
    expect(ogeler(gelen, olay({ type: "handoff_delivered", handoff_id: "h-1" }))).toMatchObject([
      { tur: "odadan", metin: "Testi yaz.", kimden: { member: { name: "Planlayıcı" } } },
    ]);
  });

  it("waits with its own words, not with the frame the agent reads", () => {
    const bekleyen = olay({
      type: "turn_waiting",
      text: "[Phoenix] çerçeve",
      reason: "capacity",
      handoff_id: "h-1",
    });
    expect(sohbetDurumu([gelen, bekleyen], "claude").kuyruk).toMatchObject([
      { metin: "Testi yaz." },
    ]);
  });

  it("says whom it is from and that the turn may do no more than that agent", () => {
    render(
      <OdadanMesaj
        gelen={{
          tur: "odadan",
          kimlik: 1,
          kimden: { kind: "agent", member: PLANLAYICI },
          metin: "Testi yaz.",
        }}
      />,
    );
    const mesaj = within(screen.getByRole("region", { name: "Odadan" }));
    expect(mesaj.getByText("Planlayıcı")).toBeTruthy();
    expect(mesaj.getByText("Bu turda en çok Planlayıcı kadar yetkili")).toBeTruthy();
  });

  it("names whom a call wrote to in the user's language, not by the tool's own word", () => {
    const { result } = renderHook(() => useOdaEylemi());
    const yazdi = (to: string) => result.current("mcp__phoenix__room_post", { to, text: "x" });

    expect(["room", " Room", "user", "Uygulayıcı"].map(yazdi)).toEqual([
      "odaya yazdı → Oda",
      "odaya yazdı → Oda",
      "odaya yazdı → Sen",
      "odaya yazdı → Uygulayıcı",
    ]);
  });

  it("asks about an agent's first message to another with the whole message in sight", async () => {
    const izin: Izin = {
      tur: "izin",
      istekKimligi: "p",
      parmakIzi: "f",
      arac: "mcp__phoenix__room_post",
      girdi: { to: "Uygulayıcı", text: "Testi yaz.\nSonra koş." },
      risk: "normal",
      oturumKapsami: null,
      projeKapsami: null,
      telefonaGitti: false,
      karar: null,
      kaynak: null,
    };
    const onYanit = vi.fn(async () => {});
    render(<IzinKarti izin={izin} ajan="claude" etkin={false} onYanit={onYanit} />);

    expect(
      screen.getByRole("group", {
        name: "Claude odadan Uygulayıcı adlı ajana iş vermek istiyor",
      }),
    ).toBeTruthy();
    expect(screen.getByRole("region", { name: "Gönderilecek mesaj" }).textContent).toBe(
      "Testi yaz.\nSonra koş.",
    );
    expect(screen.getAllByRole("button")).toHaveLength(2);
    await userEvent.click(screen.getAllByRole("button")[0] as HTMLElement);
    expect(onYanit).toHaveBeenCalledWith("allow_once");
  });
});

it.each(DILLER)("is written in %s", (dil) => {
  const { container } = render(
    <DilBaglami value={dil}>
      <EkipOdasi
        secici={null}
        proje="Odyssey"
        oda={LIDERLI_ODA}
        sor={async () => null}
        simdi={() => ODA_ANI}
      />
    </DilBaglami>,
  );
  expect(container.textContent).not.toMatch(/undefined|NaN|\[object/);
});

/** The body of a rule. */
function kural(secici: string): string {
  const bas = css.indexOf(`\n${secici} {`);
  return bas < 0 ? "" : css.slice(bas, css.indexOf("}", bas));
}

// The test page draws nothing, so the rules are read; the sizes were measured in a browser.
describe("the room stays inside the window", () => {
  it("scrolls only the messages and the notes", () => {
    for (const kap of [".oda .eko", ".eko-liste", ".eko-yan", ".eko-notlar"]) {
      expect(kural(kap), kap).toContain("min-height: 0");
    }
    expect(kural(".eko-liste")).toContain("overflow: hidden auto");
    expect(kural(".eko-notlar")).toContain("overflow: hidden auto");
    expect(kural(".oda .card.eko-oda")).toContain("overflow: hidden");
  });
});

describe("what an agent had waited for", () => {
  const HABER: RoomEvent = { what: "changed", member: UYGULAYICI, files: ["a.py", "b.py"] };

  it("is told in the user's words in the room, and not in the ones the agent got", () => {
    const [ilk] = LIDERLI_ODA.messages;
    if (!ilk) {
      throw new Error("the sample room has messages");
    }
    odayiCiz({
      ...LIDERSIZ_ODA,
      waits: [],
      messages: [
        {
          ...ilk,
          from: { kind: "event", event: { what: "stopped", member: UYGULAYICI } },
          to: { kind: "agent", member: INCELEYICI },
          text: "Uygulayıcı has ended its turn.",
        },
      ],
    });

    const oda = within(screen.getByRole("log", { name: "Oda" }));
    expect(oda.getByText("Uygulayıcı turunu bitirdi.")).toBeTruthy();
    expect(oda.getByText("haber")).toBeTruthy();
    expect(oda.queryByText(/has ended/)).toBeNull();
    expect(screen.getByText("Şu an bekleyen ajan yok.")).toBeTruthy();
  });

  it("says in the chat which files changed and that the turn only reads, in every language", () => {
    for (const dil of DILLER) {
      const { container, unmount } = render(
        <DilBaglami value={dil}>
          <OdadanMesaj
            gelen={{
              tur: "odadan",
              kimlik: 1,
              kimden: { kind: "event", event: HABER },
              metin: "in English",
            }}
          />
        </DilBaglami>,
      );
      expect(container.textContent).toContain("a.py, b.py");
      expect(container.textContent).not.toContain("in English");
      expect(container.querySelectorAll(".eko-hal")).toHaveLength(1);
      unmount();
    }
  });
});
