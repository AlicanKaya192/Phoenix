import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { sohbetDurumu } from "../durum/sohbet";
import { escPencereye } from "../ortak/pencereOdagi";
import type { Event } from "../protokol/uretilen/Event";
import type { PhoneReply } from "../protokol/uretilen/PhoneReply";
import type { PhoneRequest } from "../protokol/uretilen/PhoneRequest";
import type { PhoneState } from "../protokol/uretilen/PhoneState";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { Akis } from "../sohbet/Akis";
import { kalanSure } from "./kalanSure";
import { ceviriler } from "./metinler";
import { ORNEK_AN, ORNEK_DAVET, ORNEK_DOGRULAMA, ORNEK_TELEFON } from "./ornekTelefon";
import { TELEFON_YOK, Telefon } from "./Telefon";
import { useTelefondaGoster } from "./useTelefondaGoster";

afterEach(cleanup);

const m = ceviriler.tr;
const ACIK: PhoneState = { ...TELEFON_YOK, on: true, listens: true };

class SahteCekirdek {
  istekler: PhoneRequest[] = [];
  red: PhoneReply | null = null;

  constructor(public durum: PhoneState) {}

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "phones") {
      throw new Error(`unexpected request ${istek.method}`);
    }
    const { request } = istek.params;
    if (request.do !== "look") {
      this.istekler.push(request);
      if (this.red) {
        return { type: "phones", reply: this.red };
      }
    }
    if (request.do === "switch") {
      this.durum = { ...this.durum, on: request.on, listens: request.on };
    } else if (request.do === "invite") {
      this.durum = { ...this.durum, invitation: ORNEK_DAVET };
    } else if (request.do === "show") {
      this.durum = { ...this.durum, shown: request.on ? [request.session_id] : [] };
    }
    return { type: "phones", reply: { kind: "state", state: this.durum } };
  };
}

function ac(durum: PhoneState) {
  const cekirdek = new SahteCekirdek(durum);
  render(<Telefon cekirdek={cekirdek} simdi={() => ORNEK_AN} />);
  return { cekirdek, kullanici: userEvent.setup() };
}

describe("phones in the settings", () => {
  it("lets no phone in until the user has read what that opens", async () => {
    const { cekirdek, kullanici } = ac(TELEFON_YOK);
    await kullanici.click(await screen.findByRole("switch", { name: m.ayar }));
    expect(cekirdek.istekler).toEqual([]);
    const pencere = screen.getByRole("dialog", { name: m.uyari.baslik });
    await kullanici.click(within(pencere).getByRole("button", { name: m.uyari.ac }));
    await waitFor(() => expect(cekirdek.istekler).toEqual([{ do: "switch", on: true }]));
    expect(await screen.findByText(m.telefonlar)).toBeTruthy();
  });

  it("shows a code to read, and how long it holds", async () => {
    const { kullanici } = ac(ACIK);
    await kullanici.click(await screen.findByRole("button", { name: m.kodGoster }));
    expect(await screen.findByRole("img", { name: m.kodResmi })).toBeTruthy();
    expect(screen.getByText(m.kalan("4:52"))).toBeTruthy();
  });

  it("asks the user to compare the codes, and says that the phone has to agree too", async () => {
    const { cekirdek, kullanici } = ac({ ...ACIK, invitation: ORNEK_DOGRULAMA });
    expect((await screen.findByLabelText(m.kod)).textContent).toBe("482 913");
    await kullanici.click(screen.getByRole("button", { name: m.ayni }));
    expect(cekirdek.istekler).toEqual([{ do: "codes_match" }]);
    expect(await screen.findByText(m.telefondaOnayla)).toBeTruthy();
    expect(screen.queryByRole("button", { name: m.ayni })).toBeNull();
  });

  it("turns a phone away whose code differs", async () => {
    const { cekirdek, kullanici } = ac({ ...ACIK, invitation: ORNEK_DOGRULAMA });
    await kullanici.click(await screen.findByRole("button", { name: m.degil }));
    expect(cekirdek.istekler).toEqual([{ do: "cancel_invitation" }]);
  });

  it("gives one phone one right and leaves the other as it is", async () => {
    const { cekirdek, kullanici } = ac(ORNEK_TELEFON);
    await kullanici.click(await screen.findByRole("button", { name: `${m.yetkiler}: Tablet` }));
    const pencere = within(screen.getByRole("dialog", { name: "Tablet" }));
    await kullanici.click(pencere.getByRole("switch", { name: m.yazar }));
    expect(cekirdek.istekler).toEqual([
      {
        do: "set_rights",
        id: "b",
        rights: { writes: true, answers: false, used: false, reads_vault: false },
      },
    ]);
  });

  it("lets agents work only on a phone that has hands for them", async () => {
    const { kullanici } = ac(ORNEK_TELEFON);
    for (const [ad, anahtar] of [
      ["Galaxy S24", 1],
      ["Tablet", 0],
    ] as const) {
      await kullanici.click(await screen.findByRole("button", { name: `${m.yetkiler}: ${ad}` }));
      const pencere = within(screen.getByRole("dialog", { name: ad }));
      expect(pencere.queryAllByRole("switch", { name: m.kullanilsin })).toHaveLength(anahtar);
      await kullanici.keyboard("{Escape}");
    }
  });

  it("closes the rights on Escape also after a switch was pressed", async () => {
    document.addEventListener("keydown", escPencereye, true);
    const { cekirdek, kullanici } = ac(ORNEK_TELEFON);
    await kullanici.click(await screen.findByRole("button", { name: `${m.yetkiler}: Tablet` }));
    const gonder = cekirdek.istek;
    let bitir = () => {};
    cekirdek.istek = async (istek) => {
      await new Promise<void>((tamam) => {
        bitir = tamam;
      });
      return gonder(istek);
    };
    await kullanici.click(screen.getByRole("switch", { name: m.yazar }));
    // In a browser a control that is switched off meanwhile has the focus no longer.
    (document.activeElement as HTMLElement).blur();
    bitir();
    await kullanici.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    document.removeEventListener("keydown", escPencereye, true);
  });

  it("tells the phones apart by their names and by what each may do", async () => {
    ac(ORNEK_TELEFON);
    const satir = (ad: string) => screen.getByText(ad).closest(".srow2")?.textContent;
    await screen.findByText("Tablet");
    expect(satir("Galaxy S24")).toContain(`${m.yetkiOzeti["true-true"]} · ${m.kullanilir}`);
    expect(satir("Tablet")).toContain(m.yetkiOzeti["false-false"]);
    // The rights are not on the page itself, where they could be taken for another phone's.
    expect(screen.queryByRole("switch", { name: m.yazar })).toBeNull();
  });

  it("says why nothing has changed", async () => {
    const { cekirdek, kullanici } = ac(ACIK);
    cekirdek.red = { kind: "refused", refusal: "no_network" };
    await kullanici.click(await screen.findByRole("button", { name: m.kodGoster }));
    expect((await screen.findByRole("alert")).textContent).toContain(m.sorun.no_network);
  });

  it("counts down as a clock does", () => {
    expect([kalanSure(292_000), kalanSure(9_001), kalanSure(-5)]).toEqual(["4:52", "0:10", "0:00"]);
  });
});

function Secici({ cekirdek }: { cekirdek: SahteCekirdek }) {
  const { secilir, gosterilen, goster } = useTelefondaGoster(cekirdek, true);
  return secilir ? (
    <button type="button" onClick={() => void goster("s", !gosterilen("s"))}>
      {gosterilen("s") ? m.gizle : m.goster}
    </button>
  ) : null;
}

describe("a chat on the phone", () => {
  it("is picked by the user, and taken back", async () => {
    const cekirdek = new SahteCekirdek(ACIK);
    const kullanici = userEvent.setup();
    render(<Secici cekirdek={cekirdek} />);
    await kullanici.click(await screen.findByRole("button", { name: m.goster }));
    await kullanici.click(await screen.findByRole("button", { name: m.gizle }));
    expect(cekirdek.istekler).toEqual([
      { do: "show", session_id: "s", on: true },
      { do: "show", session_id: "s", on: false },
    ]);
  });

  it("says which words were written there", () => {
    const olay = (seq: number, kind: object) =>
      ({ seq, session_id: "s", at_ms: seq, ...kind }) as unknown as Event;
    const { ogeler } = sohbetDurumu(
      [
        olay(1, {
          type: "written_by_bridge",
          writer_id: "k",
          name: "Alo",
          is_held: true,
          by_phone: true,
        }),
        olay(2, { type: "user_message", text: "merhaba" }),
      ],
      "claude",
    );
    render(<Akis ogeler={ogeler} />);
    expect(screen.getByText(`${m.telefon} · Alo`)).toBeTruthy();
  });

  it("keeps the phone's name to what was sent from it, not to what is written after a move", () => {
    const olay = (seq: number, kind: object) =>
      ({ seq, session_id: "s", at_ms: seq, ...kind }) as unknown as Event;
    const { ogeler } = sohbetDurumu(
      [
        olay(1, {
          type: "conversation_received",
          handoff_id: "h",
          from_session_id: "eski",
          from_agent: "claude",
          title: "Araba çiz",
          messages: [],
        }),
        olay(2, {
          type: "written_by_bridge",
          writer_id: "k",
          name: "Alo",
          is_held: true,
          by_phone: true,
        }),
        olay(3, { type: "handoff_delivered", handoff_id: "h" }),
        olay(4, { type: "user_message", text: "bilgisayardan" }),
      ],
      "codex",
    );
    const yazilan = ogeler.find((oge) => oge.tur === "kullanici");
    expect(yazilan).toMatchObject({ metin: "bilgisayardan" });
    expect(yazilan).not.toHaveProperty("yazan");
  });
});
