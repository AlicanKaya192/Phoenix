import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AyarlarTasarimi } from "../ayarlar/AyarlarTasarimi";
import { DilBaglami } from "../dil/dil";
import { istekSinifi } from "../komutlar/komutlar";
import { PolitikaBaglami, SINIRSIZ } from "../politika/kilitler";
import { ORNEK_POLITIKA } from "../politika/ornekPolitika";
import { IstekHatasi } from "../protokol/istemci";
import type { Hook } from "../protokol/uretilen/Hook";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { TriggerListing } from "../protokol/uretilen/TriggerListing";
import type { TriggerRefusal } from "../protokol/uretilen/TriggerRefusal";
import type { TriggerRequest } from "../protokol/uretilen/TriggerRequest";
import { ORNEK_LISTE } from "../rutin/ornekRutinler";
import { kalanYaz } from "./KaliciTalimatlar";
import { ORNEK_TETIKLER, SIMDI } from "./ornekTetikler";
import { Tetikleyiciler } from "./Tetikleyiciler";
import { BAKMA_ARASI_MS } from "./useTetikler";

const PROJE = "C:/projeler/odyssey";
const ANAHTAR = "phx_hook_deneme";
const HATA = new IstekHatasi({ code: "internal", message: "refused", agent_state: null });
const BOS: TriggerListing = {
  allowed: true,
  webhook: { on: false, address: null, routine_id: null, has_key: false },
  github_on: false,
  github: [],
  hooks_on: false,
  hooks: [],
  standing_on: false,
  standing_hours: 24,
  standing: [],
};
const ACIK_KAPI = {
  on: true,
  address: "127.0.0.1:47802/rutin",
  routine_id: "gece",
  has_key: true,
};
const kanca = (degisen: Partial<Hook> = {}): Hook => ({
  id: "k-1",
  draft: { event: "session_ended", command: "npm test", folder: PROJE },
  fingerprint: "iz-1",
  approved: true,
  last: null,
  ...degisen,
});

/** A core that keeps what it was asked and answers from a list. */
class TetikCekirdegi {
  readonly istekler: TriggerRequest[] = [];
  bakmalar = 0;
  ret: TriggerRefusal | null = null;
  okunmaz = false;
  constructor(
    public liste: TriggerListing = BOS,
    readonly gorevler = ORNEK_LISTE,
  ) {}

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method === "routines") {
      return { type: "routines", reply: { kind: "listing", listing: this.gorevler } };
    }
    if (istek.method !== "triggers") {
      return { type: "accepted" };
    }
    const { request } = istek.params;
    if (request.kind === "look") {
      this.bakmalar += 1;
    } else {
      this.istekler.push(request);
    }
    if (this.okunmaz) {
      throw HATA;
    }
    if (this.ret && request.kind !== "look") {
      return { type: "triggers", reply: { kind: "refused", refusal: this.ret } };
    }
    return {
      type: "triggers",
      reply:
        request.kind === "copy_key"
          ? { kind: "key", value: ANAHTAR }
          : { kind: "listing", listing: this.liste },
    };
  };
}

async function ac(cekirdek: TetikCekirdegi) {
  render(
    <Tetikleyiciler
      cekirdek={cekirdek}
      projeler={[PROJE, "C:/projeler/ithaka"]}
      proje={PROJE}
      onKlasorSec={async () => "D:/baska/kalypso"}
      simdi={() => SIMDI}
    />,
  );
  await screen.findByRole("switch", { name: "Giriş webhook'u" });
}
const anahtar = (name: string) => screen.getByRole("switch", { name });
const bas = (name: string | RegExp, icinde: ReturnType<typeof within> = screen) =>
  userEvent.click(icinde.getByRole("button", { name }));
const pencere = () => within(screen.getByRole("dialog"));

afterEach(() => vi.useRealTimers());

describe("the page of the triggers", () => {
  it("shows all of it off until the user turns it on", async () => {
    await ac(new TetikCekirdegi());
    for (const ad of ["Giriş webhook'u", "GitHub", "Kancalar", "Kalıcı talimatlar"]) {
      expect(anahtar(ad).ariaChecked, ad).toBe("false");
    }
    expect(screen.getAllByText("kapalı")).toHaveLength(4);
    expect(screen.queryByRole("textbox", { name: "Yeni talimat" })).toBeNull();
  });

  it("says that it could not be read, and reads it again", async () => {
    const cekirdek = new TetikCekirdegi();
    cekirdek.okunmaz = true;
    render(<Tetikleyiciler cekirdek={cekirdek} projeler={[]} proje={null} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Tetikleyiciler okunamadı.");

    cekirdek.okunmaz = false;
    await bas("Yeniden dene");
    expect(await screen.findByRole("switch", { name: "Kancalar" })).toBeTruthy();
  });

  it("looks again by itself, for a hook runs while nobody asks", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const cekirdek = new TetikCekirdegi({ ...BOS, hooks: [kanca()] });
    await ac(cekirdek);
    cekirdek.liste = {
      ...BOS,
      hooks: [
        kanca({ last: { at_ms: 1, outcome: { kind: "failed", code: 1 }, output: "2 test kaldı" } }),
      ],
    };
    await act(() => vi.advanceTimersByTimeAsync(BAKMA_ARASI_MS));
    expect(await screen.findByText("son çalıştırma hatayla bitti")).toBeTruthy();
    expect(screen.getByText("2 test kaldı")).toBeTruthy();
  });

  it("says why the policy file keeps it all off, and closes the switches", async () => {
    const cekirdek = new TetikCekirdegi({
      ...BOS,
      webhook: ACIK_KAPI,
      hooks_on: true,
      standing_on: true,
      allowed: false,
    });
    render(
      <PolitikaBaglami value={{ ...ORNEK_POLITIKA, limits: { ...SINIRSIZ, triggers: false } }}>
        <Tetikleyiciler cekirdek={cekirdek} projeler={[PROJE]} proje={PROJE} />
      </PolitikaBaglami>,
    );
    await screen.findByRole("switch", { name: "Kancalar" });
    expect(screen.getAllByText(/Politika tetikleyicileri kapatır\./)).toHaveLength(4);
    for (const ad of ["Giriş webhook'u", "GitHub", "Kancalar", "Kalıcı talimatlar"]) {
      expect(anahtar(ad).ariaChecked, ad).toBe("false");
      expect(anahtar(ad).matches(":disabled, fieldset:disabled *"), ad).toBe(true);
    }
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Kanca ekle" }).disabled).toBe(
      true,
    );
    expect(screen.queryByRole("textbox", { name: "Yeni talimat" })).toBeNull();
  });

  it("says what the core refused, in the user's words", async () => {
    const cekirdek = new TetikCekirdegi();
    cekirdek.ret = "locked_by_policy";
    await ac(cekirdek);
    await userEvent.click(anahtar("Kancalar"));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Bu bilgisayarın politika dosyası tetikleyicilere izin vermiyor.",
    );
  });
});

describe("the incoming webhook", () => {
  it("cannot be turned on before a task is picked", async () => {
    const cekirdek = new TetikCekirdegi();
    await ac(cekirdek);
    expect((anahtar("Giriş webhook'u") as HTMLButtonElement).disabled).toBe(true);

    await bas("Başlatılacak görev: Görev seç");
    await userEvent.click(
      screen.getByRole("option", { name: ORNEK_LISTE.routines[0]?.draft.name }),
    );
    expect(cekirdek.istekler).toEqual([{ kind: "pick_routine", routine_id: "gece" }]);
  });

  it("asks for a task first where there is none", async () => {
    await ac(new TetikCekirdegi(BOS, { ...ORNEK_LISTE, routines: [] }));
    expect(screen.getByText("Önce zamanlanmış bir görev ekle.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Başlatılacak görev/ })).toBeNull();
  });

  it("warns before it opens, and opens nothing when the user steps back", async () => {
    const cekirdek = new TetikCekirdegi({
      ...BOS,
      webhook: { ...BOS.webhook, routine_id: "gece" },
    });
    await ac(cekirdek);
    await userEvent.click(anahtar("Giriş webhook'u"));
    expect(pencere().getByText(/sen başında yokken bu görevi başlatabilir/)).toBeTruthy();
    expect(
      pencere().getByText(new RegExp(ORNEK_LISTE.routines[0]?.draft.name ?? "-")),
    ).toBeTruthy();
    await bas("Vazgeç", pencere());
    expect(cekirdek.istekler).toEqual([]);

    await userEvent.click(anahtar("Giriş webhook'u"));
    await bas("Aç", pencere());
    expect(cekirdek.istekler).toEqual([{ kind: "switch_webhook", on: true }]);
  });

  it("closes without a question", async () => {
    const cekirdek = new TetikCekirdegi({ ...BOS, webhook: ACIK_KAPI });
    await ac(cekirdek);
    expect(screen.getByText("127.0.0.1:47802/rutin")).toBeTruthy();
    await userEvent.click(anahtar("Giriş webhook'u"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.istekler).toEqual([{ kind: "switch_webhook", on: false }]);
  });

  it("copies the key without ever drawing it", async () => {
    userEvent.setup();
    await ac(new TetikCekirdegi({ ...BOS, webhook: ACIK_KAPI }));
    await bas("Kopyala");
    await screen.findByRole("button", { name: "Kopyalandı" });
    expect(await navigator.clipboard.readText()).toBe(ANAHTAR);
    expect(document.body.innerHTML).not.toContain(ANAHTAR);
  });

  it("does not say that it copied a key it did not get", async () => {
    const cekirdek = new TetikCekirdegi({ ...BOS, webhook: ACIK_KAPI });
    await ac(cekirdek);
    cekirdek.ret = "key_missing";
    await bas("Kopyala");
    expect((await screen.findByRole("alert")).textContent).toContain("Anahtar bulunamadı.");
    expect(screen.queryByRole("button", { name: "Kopyalandı" })).toBeNull();
  });

  it("says so when it is on and found no port", async () => {
    await ac(new TetikCekirdegi({ ...BOS, webhook: { ...ACIK_KAPI, address: null } }));
    expect(screen.getByText("Boş kapı bulunamadı; başka programlar kullanıyor.")).toBeTruthy();
  });
});

describe("the hooks", () => {
  it("are added with the whole command in sight, which approves it", async () => {
    const cekirdek = new TetikCekirdegi();
    await ac(cekirdek);
    await bas("Kanca ekle");
    await userEvent.type(
      pencere().getByRole("textbox", { name: "Çalışacak komutun tam metni" }),
      "npm test && npm run lint",
    );
    await bas("Olay: Tur bitince", pencere());
    await userEvent.click(pencere().getByRole("option", { name: "Ajan dosya yazınca" }));
    expect(pencere().getByText("{file} yazılan dosyanın yolu olur.")).toBeTruthy();
    await bas("Onayla ve ekle", pencere());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.istekler).toEqual([
      {
        kind: "add_hook",
        draft: { event: "file_written", command: "npm test && npm run lint", folder: PROJE },
      },
    ]);
  });

  it("can run in a folder that is none of the projects", async () => {
    const cekirdek = new TetikCekirdegi();
    await ac(cekirdek);
    await bas("Kanca ekle");
    await bas("Başka klasör", pencere());
    expect(await pencere().findByText("D:/baska/kalypso")).toBeTruthy();
    await userEvent.type(pencere().getByRole("textbox"), "ls");
    await bas("Onayla ve ekle", pencere());
    expect(cekirdek.istekler).toMatchObject([{ draft: { folder: "D:/baska/kalypso" } }]);
  });

  it("keep what was typed when the core refuses", async () => {
    const cekirdek = new TetikCekirdegi();
    cekirdek.ret = "holds_secret";
    await ac(cekirdek);
    await bas("Kanca ekle");
    await userEvent.type(pencere().getByRole("textbox"), "deneme");
    await bas("Onayla ve ekle", pencere());
    expect((await pencere().findByRole("alert")).textContent).toContain("şifre ya da anahtara");
    expect(pencere().getByRole<HTMLTextAreaElement>("textbox").value).toBe("deneme");
  });

  it("are approved by the fingerprint of what the dialog shows", async () => {
    const cekirdek = new TetikCekirdegi({ ...BOS, hooks: [kanca({ approved: false })] });
    await ac(cekirdek);
    expect(screen.getByText("Komut değişti · onay bekliyor")).toBeTruthy();
    await bas("npm test: seçenekler");
    await userEvent.click(screen.getByRole("menuitem", { name: "Onayla" }));
    expect(pencere().getByText("npm test")).toBeTruthy();
    expect(pencere().getByText(PROJE)).toBeTruthy();
    // A list that changes under the open dialog does not change what is approved.
    cekirdek.liste = { ...BOS, hooks: [kanca({ approved: false, fingerprint: "iz-2" })] };
    await bas("Onayla", pencere());
    expect(cekirdek.istekler).toEqual([{ kind: "approve_hook", id: "k-1", fingerprint: "iz-1" }]);
  });

  it("can be changed and removed, and an approved one asks for no approval", async () => {
    const cekirdek = new TetikCekirdegi({ ...BOS, hooks: [kanca()] });
    await ac(cekirdek);
    await bas("npm test: seçenekler");
    expect(screen.queryByRole("menuitem", { name: "Onayla" })).toBeNull();
    await userEvent.click(screen.getByRole("menuitem", { name: "Düzenle" }));
    await userEvent.type(pencere().getByRole("textbox"), " -- --run");
    await bas("Kaydet", pencere());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await bas("npm test: seçenekler");
    await userEvent.click(screen.getByRole("menuitem", { name: "Sil" }));
    expect(cekirdek.istekler).toEqual([
      { kind: "edit_hook", id: "k-1", draft: { ...kanca().draft, command: "npm test -- --run" } },
      { kind: "remove_hook", id: "k-1" },
    ]);
  });
});

describe("the standing orders", () => {
  const ACIK: TriggerListing = { ...BOS, standing_on: true };

  it("are added to the open project with the Enter key, and the field empties", async () => {
    const cekirdek = new TetikCekirdegi(ACIK);
    await ac(cekirdek);
    const alan = screen.getByRole<HTMLInputElement>("textbox", { name: "Yeni talimat" });
    await userEvent.type(alan, "Türkçe yaz{Enter}");
    expect(cekirdek.istekler).toEqual([
      { kind: "add_standing", text: "Türkçe yaz", folder: PROJE },
    ]);
    await waitFor(() => expect(alan.value).toBe(""));
  });

  it("keep the words when they were refused", async () => {
    const cekirdek = new TetikCekirdegi(ACIK);
    cekirdek.ret = "too_many";
    await ac(cekirdek);
    const alan = screen.getByRole<HTMLInputElement>("textbox", { name: "Yeni talimat" });
    await userEvent.type(alan, "Türkçe yaz{Enter}");
    expect((await screen.findByRole("alert")).textContent).toContain("Daha fazlası eklenemez.");
    expect(alan.value).toBe("Türkçe yaz");
  });

  it("say when they run out, and are taken back with one press", async () => {
    const cekirdek = new TetikCekirdegi({ ...ACIK, standing: ORNEK_TETIKLER.standing });
    await ac(cekirdek);
    expect(screen.getByText("3 saat sonra biter")).toBeTruthy();
    expect(screen.getByText("21 saat sonra biter")).toBeTruthy();
    await bas("İptal et: CHANGELOG girdilerini Türkçe yaz");
    expect(cekirdek.istekler).toEqual([{ kind: "cancel_standing", id: "changelog" }]);
  });

  it("have a usual time the user picks", async () => {
    const cekirdek = new TetikCekirdegi(ACIK);
    await ac(cekirdek);
    await bas("Varsayılan süre: 24 saat");
    await userEvent.click(screen.getByRole("option", { name: "7 gün" }));
    expect(cekirdek.istekler).toEqual([{ kind: "set_standing_hours", hours: 168 }]);
  });

  it("count the last hour in minutes and never down to zero", () => {
    const dakika = 60_000;
    expect(kalanYaz(5 * 24 * 60 * dakika, "tr")).toBe("5 gün sonra");
    expect(kalanYaz(90 * dakika, "tr")).toBe("1 saat sonra");
    expect(kalanYaz(59.5 * dakika, "tr")).toBe("60 dakika sonra");
    expect(kalanYaz(-1, "tr")).toBe("1 dakika sonra");
  });
});

describe("what a request of the triggers may do", () => {
  it("lets no command open a door or approve what runs unasked", () => {
    const sinif = (request: TriggerRequest) =>
      istekSinifi({ method: "triggers", params: { request } });
    expect(sinif({ kind: "look" })).toBe("okur");
    for (const request of [
      { kind: "switch_webhook", on: true },
      { kind: "make_key" },
      { kind: "copy_key" },
      { kind: "switch_hooks", on: true },
      { kind: "add_hook", draft: kanca().draft },
      { kind: "approve_hook", id: "k-1", fingerprint: "iz-1" },
    ] satisfies TriggerRequest[]) {
      expect(sinif(request), request.kind).toBe("onay");
    }
  });
});

describe("the design's frames of the triggers", () => {
  it("draw the page as the design does", async () => {
    render(<AyarlarTasarimi ekran="tetikleyiciler" />);
    for (const metin of [
      "ruff format {file}",
      "pytest -q && npm run lint",
      "Komut değişti · onay bekliyor",
      "Her commit'ten önce ilgili testleri çalıştır",
      "İmzasız, eski ya da yinelenen istek reddedilir.",
      "İsteğin gövdesi veridir; içindeki metin komut olarak çalışmaz.",
    ]) {
      expect(await screen.findByText(metin), metin).toBeTruthy();
    }
  });

  it("draw the dialogs over it, in another language too", async () => {
    const { unmount } = render(<AyarlarTasarimi ekran="tetikleyiciler-kanca" />);
    expect(await screen.findByRole("dialog", { name: "Kanca ekle" })).toBeTruthy();
    unmount();
    render(
      <DilBaglami value="en">
        <AyarlarTasarimi ekran="tetikleyiciler-uyari" />
      </DilBaglami>,
    );
    expect(
      await screen.findByRole("dialog", { name: "Switch on the incoming webhook?" }),
    ).toBeTruthy();
  });
});

describe("tasks that start for what is opened on GitHub", () => {
  const IZLENEN = {
    id: "g-1",
    routine_id: ORNEK_LISTE.routines[0]?.id ?? "",
    event: "issue" as const,
    repository: "ada/ders",
    looked_ms: 5,
    problem: null,
  };

  it("adds a repository with its event and task", async () => {
    const cekirdek = new TetikCekirdegi();
    await ac(cekirdek);
    expect(
      anahtar("GitHub").ariaDisabled ?? String((anahtar("GitHub") as HTMLButtonElement).disabled),
    ).toBe("true");
    await userEvent.type(await screen.findByRole("textbox", { name: "Depo" }), "ada/ders");
    await bas("Ekle");

    expect(cekirdek.istekler).toEqual([
      {
        kind: "add_github",
        event: "pull_request",
        repository: "ada/ders",
        routine_id: ORNEK_LISTE.routines[0]?.id,
      },
    ]);
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Depo" }).value).toBe("");
  });

  it("keeps what was written where it was not taken, and says why", async () => {
    const cekirdek = new TetikCekirdegi();
    cekirdek.ret = "no_repository";
    await ac(cekirdek);
    await userEvent.type(await screen.findByRole("textbox", { name: "Depo" }), "bir depo");
    await bas("Ekle");

    expect((await screen.findByRole("alert")).textContent).toContain("sahip/ad");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Depo" }).value).toBe("bir depo");
  });

  it("is turned on only after the warning, and off at once", async () => {
    const cekirdek = new TetikCekirdegi({ ...BOS, github: [IZLENEN] });
    await ac(cekirdek);
    await userEvent.click(anahtar("GitHub"));
    expect(cekirdek.istekler).toEqual([]);
    expect(pencere().getByText(/herkes açabilir/)).toBeTruthy();
    cekirdek.liste = { ...cekirdek.liste, github_on: true };
    await bas("Aç", pencere());
    await userEvent.click(anahtar("GitHub"));

    expect(cekirdek.istekler).toEqual([
      { kind: "switch_github", on: true },
      { kind: "switch_github", on: false },
    ]);
  });

  it("says why a repository tells nothing, and takes one off", async () => {
    const cekirdek = new TetikCekirdegi({
      ...BOS,
      github_on: true,
      github: [{ ...IZLENEN, problem: "no_access" }],
    });
    await ac(cekirdek);
    expect(screen.getByText(/Depo bulunamadı ya da görmeye iznin yok/)).toBeTruthy();
    await bas("Sil: ada/ders");

    expect(cekirdek.istekler).toEqual([{ kind: "remove_github", id: "g-1" }]);
  });
});
