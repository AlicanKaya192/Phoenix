import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { DosyaSecimi, SaklananDosya } from "../uygulama/kabuk";
import { SesAyarlari } from "./SesAyarlari";
import { SesSaglayici } from "./SesSaglayici";
import {
  HAZIR_SESLER,
  kayitliSesler,
  type SesAyari,
  sesleriKaydet,
  VARSAYILAN_SESLER,
} from "./sesAyari";
import type { SesCalar } from "./sesCalar";
import { ARA_MS, sesOlayi, TOPLAMA_MS } from "./sesOlayi";

const SIMDI = new Date(2026, 11, 22, 10, 0).getTime();

const izin = { type: "permission_requested", request_id: "i", fingerprint: "p", tool: "Bash" };
const bitti = { type: "turn_finished", is_error: false, context: null };
const hata = { type: "turn_finished", is_error: true, context: null };
const mesaj = { type: "handoff_received", handoff_id: "h", from_session_id: "s", note: "" };

let seq = 0;
const olay = (govde: Record<string, unknown>, at_ms = Date.now()): Event => {
  seq += 1;
  return { seq, session_id: "s-1", at_ms, ...govde } as Event;
};

const TAMPON = { duration: 1 } as AudioBuffer;
const zilDosyasi = (ad = "zil.wav"): SaklananDosya => ({
  status: "ready",
  name: ad,
  dosya: new Blob(["ses"]),
});

let dinleyici: ((olay: Event) => void) | null;
let calinan: { ses: string; duzey: number }[];
let calar: SesCalar;
let secilecek: DosyaSecimi;
let saklanan: SaklananDosya;
const kaydet = vi.fn<(ayar: SesAyari) => void>();
const zilSec = vi.fn(async () => secilecek);
const zilOku = vi.fn(async () => saklanan);

beforeEach(() => {
  localStorage.clear();
  dinleyici = null;
  calinan = [];
  secilecek = { status: "stored" };
  saklanan = zilDosyasi();
  kaydet.mockReset();
  zilSec.mockClear();
  zilOku.mockClear();
  calar = {
    cal: async (ses, duzey) => {
      calinan.push({ ses: typeof ses === "string" ? ses : "dosya", duzey });
      return true;
    },
    sus: vi.fn(),
    coz: async () => TAMPON,
  };
});

afterEach(() => vi.useRealTimers());

function ac(ayar: Partial<SesAyari> = {}) {
  return render(
    <SesSaglayici
      cekirdek={{
        olaylariDinle: (yeni) => {
          dinleyici = yeni;
          return () => {
            dinleyici = null;
          };
        },
      }}
      kabuk={{ zilSec, zilOku }}
      calar={calar}
      ilkAyar={{ ...VARSAYILAN_SESLER, ...ayar }}
      kaydet={kaydet}
    >
      <SesAyarlari />
    </SesSaglayici>,
  );
}

const yayinla = (...olaylar: Event[]) => {
  for (const biri of olaylar) {
    dinleyici?.(biri);
  }
};
const gec = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
const sesler = () => calinan.map(({ ses }) => ses);
const anaAnahtar = () => screen.getByRole("switch", { name: "Bildirim sesleri" });
const alan = (ad: string) => screen.getByRole("button", { name: new RegExp(`^${ad}: `) });

async function sec(ad: string, secenek: string): Promise<void> {
  await userEvent.click(alan(ad));
  await userEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: secenek }));
}

describe("what calls for a sound", () => {
  it("is a card, the end of a turn, a failure, and a message between agents", () => {
    expect(sesOlayi(olay(izin))).toBe("onay");
    expect(sesOlayi(olay({ type: "question_asked" }))).toBe("onay");
    expect(sesOlayi(olay({ type: "secret_requested" }))).toBe("onay");
    expect(sesOlayi(olay(bitti))).toBe("bitti");
    expect(sesOlayi(olay(hata))).toBe("hata");
    expect(sesOlayi(olay({ type: "session_ended", reason: "agent_exited" }))).toBe("hata");
    expect(sesOlayi(olay(mesaj))).toBe("mesaj");
  });

  it("is nothing else: neither what a rule settles nor what the user stopped", () => {
    expect(sesOlayi(olay({ ...izin, fingerprint: "" }))).toBeNull();
    expect(sesOlayi(olay({ type: "session_ended", reason: "stopped" }))).toBeNull();
    expect(sesOlayi(olay({ type: "assistant_text", text: "x" }))).toBeNull();
  });
});

describe("the sounds", () => {
  beforeEach(() => vi.useFakeTimers({ now: SIMDI }));

  it("come switched off, and then no event makes one", async () => {
    ac();
    yayinla(olay(izin), olay(bitti), olay(hata), olay(mesaj));
    await gec(ARA_MS * 3);

    expect(VARSAYILAN_SESLER.acik).toBe(false);
    expect(calinan).toEqual([]);
  });

  it("are the ones the design gives each event", async () => {
    ac({ acik: true });
    for (const biri of [izin, bitti, hata, mesaj]) {
      yayinla(olay(biri));
      await gec(ARA_MS + TOPLAMA_MS);
    }
    expect(calinan).toEqual([
      { ses: "kisa-can", duzey: 60 },
      { ses: "yumusak", duzey: 60 },
      { ses: "iki-vurus", duzey: 60 },
    ]);
  });

  it("make one of many that come together: the most pressing", async () => {
    ac({ acik: true });
    yayinla(olay(bitti), olay(bitti), olay(izin), olay(hata), olay(bitti));
    await gec(ARA_MS * 3);
    expect(sesler()).toEqual(["kisa-can"]);
  });

  it("wait for each other, and what came in between is one sound more", async () => {
    ac({ acik: true });
    yayinla(olay(bitti));
    await gec(TOPLAMA_MS);
    expect(sesler()).toEqual(["yumusak"]);
    for (let sayi = 0; sayi < 10; sayi += 1) {
      yayinla(olay(izin));
      await gec(100);
    }
    expect(sesler()).toEqual(["yumusak"]);
    await gec(ARA_MS);
    expect(sesler()).toEqual(["yumusak", "kisa-can"]);
  });

  it("are not kept back by an event without a sound", async () => {
    ac({ acik: true, olaylar: { ...VARSAYILAN_SESLER.olaylar, onay: "yok" } });
    yayinla(olay(izin), olay(bitti));
    await gec(ARA_MS);
    expect(sesler()).toEqual(["yumusak"]);
  });

  it("are not made for what is read from the record", async () => {
    ac({ acik: true });
    yayinla(olay(izin, SIMDI - 60_000), olay(bitti, SIMDI - 11_000));
    await gec(ARA_MS * 2);
    expect(calinan).toEqual([]);
  });

  it("stop at once when they are switched off", async () => {
    ac({ acik: true });
    yayinla(olay(izin));
    fireEvent.click(anaAnahtar());
    await gec(ARA_MS * 2);

    expect(calinan).toEqual([]);
    expect(calar.sus).toHaveBeenCalled();
    expect(kaydet).toHaveBeenLastCalledWith({ ...VARSAYILAN_SESLER, acik: false });
  });
});

describe("the settings", () => {
  it("leave everything but the switch out of reach while off", async () => {
    ac();
    const secenekler = screen.getByRole("group", { name: "Ses seçenekleri" });
    expect(secenekler).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Dinle: Bitti" }).matches(":disabled")).toBe(true);

    await userEvent.click(anaAnahtar());
    expect(secenekler).toHaveProperty("disabled", false);
  });

  it("let the user listen, at the chosen loudness", async () => {
    ac({ acik: true });
    fireEvent.change(screen.getByRole("slider", { name: "Ses düzeyi" }), {
      target: { value: "25" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Dinle: Hata" }));

    expect(calinan).toEqual([{ ses: "iki-vurus", duzey: 25 }]);
    expect(kaydet).toHaveBeenLastCalledWith({ ...VARSAYILAN_SESLER, acik: true, duzey: 25 });
  });

  it("change the sound of an event, and offer nothing to listen to without one", async () => {
    ac({ acik: true });
    await sec("Bitti", "İki vuruş");
    await userEvent.click(screen.getByRole("button", { name: "Dinle: Bitti" }));
    expect(sesler()).toEqual(["iki-vurus"]);

    await sec("Bitti", "Yok");
    expect(screen.queryByRole("button", { name: "Dinle: Bitti" })).toBeNull();
    expect(kaydet.mock.lastCall?.[0].olaylar.bitti).toBe("yok");
  });
});

describe("the user's own sound", () => {
  it("is asked for without naming a file, and only then can be given to an event", async () => {
    ac({ acik: true });
    await userEvent.click(alan("Bitti"));
    expect(screen.queryByRole("option", { name: "Özel zil" })).toBeNull();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("button", { name: "Dosya seç" }));
    expect(zilSec.mock.calls).toEqual([[]]);
    expect(await screen.findByText("zil.wav")).toBeTruthy();

    await sec("Bitti", "Özel zil");
    await userEvent.click(screen.getByRole("button", { name: "Dinle: Bitti" }));
    expect(sesler()).toEqual(["dosya"]);
    // Only the name is shown, and not even that is kept in the page's storage.
    expect(JSON.stringify(kaydet.mock.lastCall)).not.toContain("zil.wav");
  });

  const OZEL: Partial<SesAyari> = {
    acik: true,
    dosyadan: true,
    olaylar: { ...VARSAYILAN_SESLER.olaylar, bitti: "ozel", mesaj: "ozel" },
  };

  it.each([
    ["is gone", { status: "unusable", name: "zil.wav", problem: "missing" }, /yerinde yok/],
    ["grew", { status: "unusable", name: "zil.wav", problem: "too_large" }, /en çok 2 MB/],
    ["is no sound", { status: "unusable", name: "zil.wav", problem: "unsupported" }, /WAV ve MP3/],
    ["was forgotten", { status: "none" }, /yerinde yok/],
  ] as const)(
    "gives way to a ready one when it %s, and the page says so",
    async (_, cevap, metin) => {
      saklanan = cevap;
      ac(OZEL);
      await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(metin));
      expect(screen.getByRole("status").textContent).toContain("Yerine hazır ses çalınıyor.");

      await userEvent.click(screen.getByRole("button", { name: "Dinle: Bitti" }));
      // The event that has no sound of its own by default still makes one.
      await userEvent.click(screen.getByRole("button", { name: "Dinle: Ajan mesajı" }));
      expect(sesler()).toEqual(["yumusak", "kisa-can"]);
    },
  );

  it("gives way when the file does not open", async () => {
    calar.coz = async () => {
      throw new Error("broken");
    };
    ac(OZEL);
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toMatch(/zil\.wav: .*bozuk/),
    );
    await userEvent.click(screen.getByRole("button", { name: "Dinle: Bitti" }));
    expect(sesler()).toEqual(["yumusak"]);
  });

  it("stays as it was when the new one is refused or the dialog is closed", async () => {
    ac(OZEL);
    expect(await screen.findByText("zil.wav")).toBeTruthy();
    secilecek = { status: "cancelled" };
    await userEvent.click(screen.getByRole("button", { name: "Dosya seç" }));
    expect(screen.getByRole("status").textContent).toBe("");

    secilecek = { status: "refused", name: "film.mp4", problem: "unsupported" };
    await userEvent.click(screen.getByRole("button", { name: "Dosya seç" }));
    expect(screen.getByRole("status").textContent).toBe(
      "film.mp4: Yalnızca WAV ve MP3 dosyaları çalınır.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Dinle: Bitti" }));
    expect(sesler()).toEqual(["dosya"]);
  });

  it("can be left; its events go back to their own sounds", async () => {
    ac(OZEL);
    await screen.findByText("zil.wav");
    await sec("Özel zil", "Yok");

    expect(kaydet).toHaveBeenLastCalledWith({ ...VARSAYILAN_SESLER, acik: true });
  });

  it("is not read while the sounds are off", () => {
    ac({ ...OZEL, acik: false });
    expect(zilOku).not.toHaveBeenCalled();
  });
});

describe("between starts", () => {
  it("keeps the choice", () => {
    const ayar: SesAyari = {
      acik: true,
      olaylar: { onay: "yok", bitti: "ozel", hata: "kisa-can", mesaj: "yumusak" },
      dosyadan: true,
      duzey: 35,
    };
    sesleriKaydet(ayar);
    expect(kayitliSesler()).toEqual(ayar);
  });

  it.each([
    ["no JSON", "{"],
    ["nothing", "null"],
    ["nonsense", JSON.stringify({ acik: "evet", olaylar: { onay: "siren" }, duzey: 400 })],
    ["a file that is not chosen", JSON.stringify({ olaylar: { bitti: "ozel" } })],
    ["events of another shape", JSON.stringify({ olaylar: 5, duzey: 1.5 })],
  ])("comes back to the defaults, switched off, for %s", (_, kayit) => {
    localStorage.setItem("phoenix.sesler", kayit);
    expect(kayitliSesler()).toEqual(VARSAYILAN_SESLER);
  });
});

it("nothing is shown where no sound can be made", () => {
  cleanup();
  const { container } = render(<SesAyarlari />);
  expect(container.innerHTML).toBe("");
  expect(HAZIR_SESLER).toHaveLength(3);
});
