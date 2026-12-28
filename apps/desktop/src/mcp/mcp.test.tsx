import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Ayarlar } from "../ayarlar/Ayarlar";
import { DILLER, DilBaglami } from "../dil/dil";
import { sohbetDurumu } from "../durum/sohbet";
import type { Event } from "../protokol/uretilen/Event";
import type { McpCliFile } from "../protokol/uretilen/McpCliFile";
import type { McpReply } from "../protokol/uretilen/McpReply";
import type { McpRequest } from "../protokol/uretilen/McpRequest";
import type { McpServer } from "../protokol/uretilen/McpServer";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { BaglantiAcBaglami } from "../sohbet/AjanMesaji";
import { Akis } from "../sohbet/Akis";
import { AcilmayanSunucular } from "./AcilmayanSunucular";
import { adiBul, bosAd, HIZMETLER } from "./hizmetler";
import css from "./mcp.css?raw";
import { ceviriler } from "./metinler";
import { CLI_DOSYALARI, ODYSSEY_DB } from "./ornekMcp";

const DEGER = "cok-gizli-deger-11";

function sunucu(ek: Partial<McpServer> = {}): McpServer {
  return {
    ...ODYSSEY_DB,
    id: "s1",
    name: "db",
    endpoint: { kind: "command", command: "db", args: ["--ad=iki kelime", "$EV"] },
    variables: [{ name: "PAROLA", has_value: true }],
    fingerprint: "iz-1",
    approval: "never",
    enabled: false,
    last_trial: null,
    ...ek,
  };
}

/** The core's list of servers; `cevap` stands in for its answer to one kind of request. */
class SahteCekirdek {
  sunucular: McpServer[] = [];
  readonly istekler: McpRequest[] = [];
  readonly cevap = new Map<McpRequest["kind"], McpReply>();
  /** Answered only once that is over. */
  readonly beklet = new Map<McpRequest["kind"], Promise<void>>();
  hata: Error | null = null;

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "mcp") {
      return { type: "accepted" };
    }
    if (this.hata) {
      throw this.hata;
    }
    const { request } = istek.params;
    this.istekler.push(request);
    await this.beklet.get(request.kind);
    if (request.kind === "save") {
      const { name, endpoint } = request.draft;
      const yeni = { name, endpoint, id: `id-${name}`, fingerprint: name, variables: [] };
      this.sunucular.push(sunucu(yeni));
    } else if (request.kind === "remove") {
      this.sunucular = this.sunucular.filter(({ id }) => id !== request.id);
    }
    const cevap = this.cevap.get(request.kind);
    return {
      type: "mcp",
      reply: cevap ?? { kind: "servers", servers: structuredClone(this.sunucular) },
    };
  };

  /** What was asked beside the list itself. */
  get isler(): McpRequest[] {
    return this.istekler.filter(({ kind }) => kind !== "list");
  }
}

let cekirdek: SahteCekirdek;
const acilan = vi.fn<(adres: string) => void>();

function ciz(): void {
  render(
    <BaglantiAcBaglami value={acilan}>
      <Ayarlar
        cekirdek={cekirdek}
        kabuk={{ acilistaBaslat: async () => false, acilistaBaslatAyarla: async () => {} }}
        ajanRaporlari={null}
        kotalar={new Map()}
        onYenidenTara={() => {}}
        onGiris={() => {}}
        onSayfaAc={() => {}}
        tema="phoenix"
        onTema={() => {}}
        ilkSayfa="mcp"
        onKapat={() => {}}
        simdi={() => new Date(2026, 11, 22, 15, 0)}
      />
    </BaglantiAcBaglami>,
  );
}

async function sayfayiAc(): Promise<void> {
  ciz();
  await screen.findByText("Sunucular");
}

const dugme = (ad: string | RegExp) => screen.getByRole("button", { name: ad });
const pencere = () => within(screen.getByRole("dialog"));
const bas = (ad: string) => userEvent.click(pencere().getByRole("button", { name: ad }));

beforeEach(() => {
  cekirdek = new SahteCekirdek();
});

describe("the page of MCP servers", () => {
  it("is empty in a new installation and asks for nothing but the list", async () => {
    await sayfayiAc();

    expect(screen.getByText("Henüz sunucu yok")).toBeTruthy();
    expect(cekirdek.istekler).toEqual([{ kind: "list" }]);
  });

  it("says who gets the servers and that a running session is not touched", async () => {
    await sayfayiAc();

    expect(screen.getByText(/Claude, Codex ve Gemini oturumlarına verilir/)).toBeTruthy();
    expect(screen.getByText(/çalışan oturumlar etkilenmez/)).toBeTruthy();
  });

  it("says why the list could not be read", async () => {
    cekirdek.hata = new Error("kayıt bozuk");
    ciz();

    expect((await screen.findByRole("alert")).textContent).toContain("kayıt bozuk");
  });

  it("shows how the last try went, and none for an address", async () => {
    const at_ms = new Date(2026, 11, 22, 14, 52).getTime();
    cekirdek.sunucular = [
      sunucu({ last_trial: { at_ms, tools: 4 } }),
      sunucu({ id: "s2", name: "bozuk", last_trial: { at_ms, tools: null } }),
      sunucu({
        id: "s3",
        name: "uzak",
        endpoint: { kind: "address", url: "https://ornek.test/mcp" },
      }),
    ];
    await sayfayiAc();

    expect(screen.getByText(/4 araç · .*14:52/)).toBeTruthy();
    expect(screen.getByText(/cevap yok · .*14:52/)).toBeTruthy();
    expect(screen.getByText("denenemez")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "uzak: dene" })).toBeNull();
  });
});

describe("switching a server on", () => {
  it("shows the whole command and the names first, and echoes what was seen", async () => {
    cekirdek.sunucular = [sunucu()];
    await sayfayiAc();
    await userEvent.click(screen.getByRole("switch", { name: "db" }));

    expect(cekirdek.isler).toEqual([]);
    expect(pencere().getByText('db "--ad=iki kelime" $EV')).toBeTruthy();
    expect(pencere().getByText("PAROLA")).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("İptal");
    await bas("Onayla ve aç");

    expect(cekirdek.isler).toEqual([{ kind: "switch_on", id: "s1", fingerprint: "iz-1" }]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("changes nothing when the user gives it up", async () => {
    cekirdek.sunucular = [sunucu()];
    await sayfayiAc();
    await userEvent.click(screen.getByRole("switch", { name: "db" }));
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.isler).toEqual([]);
  });

  it("asks nothing again while the yes still holds", async () => {
    cekirdek.sunucular = [sunucu({ approval: "approved" })];
    await sayfayiAc();
    await userEvent.click(screen.getByRole("switch", { name: "db" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.isler).toEqual([{ kind: "switch_on", id: "s1", fingerprint: "iz-1" }]);
  });

  it("asks again once the command has changed", async () => {
    cekirdek.sunucular = [sunucu({ approval: "changed" })];
    await sayfayiAc();

    expect(screen.getByText(/Komut değişti/)).toBeTruthy();
    await userEvent.click(dugme("İncele ve onayla"));

    expect(pencere().getByText("db açılsın mı?")).toBeTruthy();
  });

  it("keeps the dialog open with the core's reason", async () => {
    cekirdek.sunucular = [sunucu()];
    cekirdek.cevap.set("switch_on", {
      kind: "refused",
      refusal: { reason: "value_missing", name: "PAROLA" },
    });
    await sayfayiAc();
    await userEvent.click(screen.getByRole("switch", { name: "db" }));
    await bas("Onayla ve aç");

    const neden = await pencere().findByRole("alert");
    expect(neden.textContent).toContain("“PAROLA” değeri");
    // Beside the part that scrolls, not at the end of it.
    expect(neden.closest(".mcp-govde")).toBeNull();
  });

  it("leads to the missing value instead", async () => {
    cekirdek.sunucular = [sunucu({ variables: [{ name: "PAROLA", has_value: false }] })];
    await sayfayiAc();
    await userEvent.click(dugme("Değeri gir"));

    expect(pencere().getByLabelText("1. değişkenin değeri")).toBeTruthy();
  });
});

describe("adding and changing a server", () => {
  it("sends the program, each argument and each value apart", async () => {
    await sayfayiAc();
    await userEvent.click(dugme("Sunucu ekle"));
    await userEvent.type(pencere().getByLabelText("Ad"), "db");
    await userEvent.type(pencere().getByLabelText("Komut ya da adres"), 'npx -y "iki kelime"');
    await bas("Değişken ekle");
    await userEvent.type(pencere().getByLabelText("1. değişkenin adı"), "PAROLA");
    await userEvent.type(pencere().getByLabelText("1. değişkenin değeri"), DEGER);

    // Nowhere on the screen, not even while it is typed.
    expect(pencere().getByLabelText("1. değişkenin değeri").getAttribute("type")).toBe("password");
    expect(document.body.textContent).not.toContain(DEGER);
    await bas("Ekle");

    expect(cekirdek.isler).toEqual([
      {
        kind: "save",
        id: null,
        draft: {
          name: "db",
          endpoint: { kind: "command", command: "npx", args: ["-y", "iki kelime"] },
          variables: [{ name: "PAROLA", value: DEGER }],
        },
      },
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("takes an address in the same field, with headers", async () => {
    await sayfayiAc();
    await userEvent.click(dugme("Sunucu ekle"));
    await userEvent.type(pencere().getByLabelText("Komut ya da adres"), "https://ornek.test/mcp");

    expect(pencere().getByRole("button", { name: "Başlık ekle" })).toBeTruthy();
  });

  it("says that an address with a header is for Claude alone", async () => {
    await sayfayiAc();
    await userEvent.click(dugme("Sunucu ekle"));
    const komut = pencere().getByLabelText("Komut ya da adres");
    await userEvent.type(komut, "https://ornek.test/mcp");
    expect(pencere().getByText("Claude, Codex, Gemini")).toBeTruthy();

    await userEvent.click(pencere().getByRole("button", { name: "Başlık ekle" }));
    await userEvent.type(pencere().getByLabelText("1. değişkenin adı"), "X-Anahtar");
    expect(pencere().getByText("Yalnızca Claude")).toBeTruthy();

    // A program gets its value from Phoenix, whichever agent starts it.
    await userEvent.clear(komut);
    await userEvent.type(komut, "npx sunucu");
    expect(pencere().getByText("Claude, Codex, Gemini")).toBeTruthy();
  });

  it("cannot be saved while a quote is open", async () => {
    await sayfayiAc();
    await userEvent.click(dugme("Sunucu ekle"));
    await userEvent.type(pencere().getByLabelText("Komut ya da adres"), 'db "a');

    expect(pencere().getByText("Tırnak kapatılmamış.")).toBeTruthy();
    expect(pencere().getByRole("button", { name: "Ekle" }).hasAttribute("disabled")).toBe(true);
  });

  it("keeps a stored value that is left alone, and warns before the yes falls", async () => {
    cekirdek.sunucular = [sunucu({ approval: "approved", enabled: true })];
    await sayfayiAc();
    await userEvent.click(dugme("db: düzenle"));

    const komut = pencere().getByLabelText("Komut ya da adres") as HTMLInputElement;
    expect(komut.value).toBe('db "--ad=iki kelime" $EV');
    expect(pencere().queryByText(/onay düşer/)).toBeNull();
    await userEvent.type(komut, " --yaz");
    expect(pencere().getByText(/onay düşer/)).toBeTruthy();
    await bas("Kaydet");

    expect(cekirdek.isler).toEqual([
      {
        kind: "save",
        id: "s1",
        draft: {
          name: "db",
          endpoint: { kind: "command", command: "db", args: ["--ad=iki kelime", "$EV", "--yaz"] },
          variables: [{ name: "PAROLA", value: null }],
        },
      },
    ]);
  });

  it("removes one from its own row, once the user says so again", async () => {
    cekirdek.sunucular = [sunucu()];
    await sayfayiAc();
    await userEvent.click(dugme("Kaldır: db"));
    expect(cekirdek.isler).toEqual([]);
    await bas("İptal");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(dugme("Kaldır: db"));
    await bas("Kaldır");

    expect(cekirdek.isler).toEqual([{ kind: "remove", id: "s1" }]);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Kaldır: db" })).toBeNull());
  });

  it("removes one only on a second press", async () => {
    cekirdek.sunucular = [sunucu()];
    await sayfayiAc();
    await userEvent.click(dugme("db: düzenle"));
    await bas("Kaldır");
    expect(cekirdek.isler).toEqual([]);
    await bas("Değerleriyle birlikte kaldır");

    expect(cekirdek.isler).toEqual([{ kind: "remove", id: "s1" }]);
  });
});

describe("trying a server", () => {
  async function dene(cevap: McpReply) {
    cekirdek.sunucular = [sunucu()];
    cekirdek.cevap.set("try", cevap);
    await sayfayiAc();
    await userEvent.click(dugme("db: dene"));
    expect(cekirdek.isler).toEqual([]);
    expect(pencere().getByText('db "--ad=iki kelime" $EV')).toBeTruthy();
    await bas("Çalıştır");
    expect(cekirdek.isler).toEqual([{ kind: "try", id: "s1", fingerprint: "iz-1" }]);
  }

  it("runs it on that press alone and shows what it offers as plain text", async () => {
    const description = '<img src=x onerror="alert(1)"> **oku**';
    await dene({
      kind: "tried",
      trial: { kind: "answered", tools: [{ name: "oku", description }], more: true },
    });

    expect(await pencere().findByText(description)).toBeTruthy();
    expect(document.querySelector("img, strong")).toBeNull();
    expect(pencere().getByText(/devamı var/)).toBeTruthy();
    expect(pencere().queryByRole("button", { name: "Çalıştır" })).toBeNull();
  });

  it("says how it failed", async () => {
    await dene({ kind: "tried", trial: { kind: "ended", code: 3 } });

    expect((await pencere().findByRole("alert")).textContent).toContain("çıkış kodu 3");
  });

  it("says that the server is another one now", async () => {
    await dene({ kind: "refused", refusal: { reason: "not_what_was_seen" } });

    expect((await pencere().findByRole("alert")).textContent).toContain("sen bakarken değişti");
  });
});

describe("importing", () => {
  it("reads the files only when asked, and names each one", async () => {
    cekirdek.cevap.set("read_cli_files", { kind: "cli_files", files: CLI_DOSYALARI });
    await sayfayiAc();
    expect(cekirdek.isler).toEqual([]);
    await userEvent.click(dugme("İçe aktar"));

    expect(cekirdek.isler).toEqual([{ kind: "read_cli_files" }]);
    expect(pencere().getByText("~/.claude.json")).toBeTruthy();
    expect(pencere().getByText("~/.codex/config.toml")).toBeTruthy();
  });

  it("sends the picked ones with what was seen, and offers none that cannot come", async () => {
    const files: McpCliFile[] = [
      ...CLI_DOSYALARI,
      { agent: "claude", path: "bos.json", state: "missing", servers: [] },
      {
        agent: "codex",
        path: "baska.toml",
        state: "read",
        servers: [
          {
            name: "acik",
            endpoint: { kind: "address", url: "http://ornek.test" },
            variables: [],
            fingerprint: "",
            state: { kind: "refused", refusal: { reason: "address_not_allowed" } },
          },
          {
            name: "yarim",
            endpoint: null,
            variables: [],
            fingerprint: "",
            state: { kind: "not_understood" },
          },
        ],
      },
    ];
    cekirdek.cevap.set("read_cli_files", { kind: "cli_files", files });
    await sayfayiAc();
    await userEvent.click(dugme("İçe aktar"));

    for (const ad of ["vault-arama", "acik", "yarim"]) {
      expect(pencere().getByRole("checkbox", { name: ad }).hasAttribute("disabled")).toBe(true);
    }
    expect(pencere().getByText(/Yalnızca https:/)).toBeTruthy();
    expect(pencere().getByText("Dosya yok.")).toBeTruthy();
    await userEvent.click(pencere().getByRole("checkbox", { name: "log-okuyucu" }));
    await bas("İçe aktar (1)");

    expect(cekirdek.isler.at(-1)).toEqual({
      kind: "import",
      picks: [{ agent: "claude", name: "log-okuyucu", fingerprint: "log-okuyucu" }],
    });
  });
});

describe("a session without one of its servers", () => {
  it("names it in the chat", () => {
    const ortak = { session_id: "s", at_ms: 0 };
    const { ogeler } = sohbetDurumu([
      { seq: 1, ...ortak, type: "user_message", text: "merhaba" },
      { seq: 2, ...ortak, type: "mcp_servers_failed", names: ["bozuk", "eksik"] },
    ] satisfies Event[]);
    render(<Akis ogeler={ogeler} />);

    expect(screen.getByRole("alert").textContent).toContain("bozuk, eksik");
  });
});

describe("the words", () => {
  it.each(DILLER)("are there in %s, with the names kept", (dil) => {
    const { unmount } = render(
      <DilBaglami value={dil}>
        <AcilmayanSunucular adlar={["bozuk"]} />
      </DilBaglami>,
    );
    expect(screen.getByRole("alert").textContent).toContain("bozuk");
    unmount();

    const m = ceviriler[dil];
    expect(m.retAdli.value_missing("PAROLA")).toContain("PAROLA");
    expect(m.deneme.argument_not_safe("a&b")).toContain("a&b");
    expect(m.deneme.ended(3)).toContain("3");
    expect(m.denetim(2)).toContain("2");
    expect(m.aktarmaKurallari).toHaveLength(4);
  });
});

// The test page draws nothing, so the rules are read.
describe("the look", () => {
  const kural = (secici: string): string => {
    const bas = css.indexOf(`\n${secici} {`);
    return bas < 0 ? "" : css.slice(bas, css.indexOf("}", bas));
  };

  it("keeps the dialogs inside the window, with their buttons in reach", () => {
    expect(kural(".mcp-pencere")).toContain("max-height: calc(100vh");
    expect(kural(".mcp-govde")).toContain("overflow: hidden auto");
  });

  it("does not let the column squeeze the list to nothing", () => {
    expect(kural(".mcp-kutu")).toContain("flex: none");
  });

  it("breaks a command that is approved and cuts the one in the list", () => {
    expect(kural(".mcp-komut > span:last-child")).toContain("overflow-wrap: anywhere");
    expect(kural(".mcp-ad > *")).toContain("text-overflow: ellipsis");
    expect(kural(".mcp-tablo td:has(> .mcp-ad)")).toContain("max-width: 0");
  });

  it("makes the column of the buttons as wide as they are in the user's language", () => {
    expect(kural(".mcp-tablo")).not.toContain("table-layout: fixed");
    expect(kural(".mcp-tablo th:last-child")).toContain("width: 1px");
    expect(kural(".btn2.mcp-kucuk")).toContain("white-space: nowrap");
  });
});

describe("an account of the user's", () => {
  const SAYFA = "https://giris.example/onay?x=1";
  const bagliHali = (kisi: Partial<McpServer> = {}) =>
    sunucu({
      name: "notion",
      endpoint: { kind: "address", url: "https://mcp.notion.com/mcp" },
      variables: [],
      approval: "approved",
      enabled: true,
      account: "connected",
      ...kisi,
    });
  const ac = async () => {
    ciz();
    await userEvent.click(await screen.findByRole("button", { name: "Hesap bağla" }));
    return screen.getByRole("dialog");
  };

  it("is connected on the service's own page, and the window closes by itself", async () => {
    cekirdek.cevap.set("connect", { kind: "sign_in", url: SAYFA });
    let geldi = () => {};
    cekirdek.beklet.set("await_account", new Promise((bitir) => (geldi = bitir)));
    cekirdek.cevap.set("await_account", { kind: "servers", servers: [bagliHali()] });
    const pencere = await ac();
    expect(cekirdek.isler).toEqual([]);

    await userEvent.click(within(pencere).getByRole("button", { name: "Notion hesabını bağla" }));

    expect(await screen.findByText(/Tarayıcıda açılan Notion sayfasında/)).toBeTruthy();
    expect(acilan.mock.calls).toEqual([[SAYFA]]);
    await userEvent.click(screen.getByRole("button", { name: "Sayfayı yeniden aç" }));
    expect(acilan).toHaveBeenCalledTimes(2);
    expect(cekirdek.isler).toEqual([
      {
        kind: "save",
        id: null,
        draft: {
          name: "notion",
          endpoint: { kind: "address", url: "https://mcp.notion.com/mcp" },
          variables: [],
        },
      },
      { kind: "connect", id: "id-notion", fingerprint: "notion" },
      {
        kind: "await_account",
        id: "id-notion",
        fingerprint: "notion",
        said: "Phoenix'e dönebilirsin; bu sekmeyi kapatabilirsin.",
      },
    ]);

    geldi();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("hesap bağlı")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /hesabın bağlantısını kes/ }));
    expect(cekirdek.isler.at(-1)).toEqual({ kind: "disconnect", id: "s1" });
  });

  it("leaves nothing behind where it cannot be connected, and says why", async () => {
    cekirdek.cevap.set("connect", {
      kind: "refused",
      refusal: { reason: "sign_in_needs_registration" },
    });
    const pencere = await ac();
    await userEvent.type(
      within(pencere).getByLabelText("Başka bir hizmetin MCP adresi"),
      "https://mcp.ornek.com/x{Enter}",
    );
    expect((await screen.findByRole("alert")).textContent).toContain("önceden kaydedilmiş");
    expect(cekirdek.isler.at(0)).toMatchObject({ draft: { name: "ornek" } });
    await waitFor(() => expect(cekirdek.sunucular).toEqual([]));
    expect(acilan).not.toHaveBeenCalled();
    // Another can be tried right away.
    expect(screen.getByRole("button", { name: "Linear hesabını bağla" })).toBeTruthy();
  });

  it("is given up with the window, or when the page is left", async () => {
    cekirdek.cevap.set("connect", { kind: "sign_in", url: SAYFA });
    cekirdek.beklet.set("await_account", new Promise(() => {}));
    const pencere = await ac();
    await userEvent.click(within(pencere).getByRole("button", { name: "Sentry hesabını bağla" }));
    await screen.findByText(/Tarayıcıda açılan Sentry/);
    await userEvent.click(screen.getByRole("button", { name: "İptal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(cekirdek.sunucular).toEqual([]));
    expect(cekirdek.isler.map(({ kind }) => kind)).toContain("give_up_account");
  });

  it("is given up as well when its page comes after the user has left the settings", async () => {
    cekirdek.sunucular = [bagliHali({ account: "ended" })];
    let geldi = () => {};
    cekirdek.beklet.set("connect", new Promise<void>((bitir) => (geldi = bitir)));
    cekirdek.cevap.set("connect", { kind: "sign_in", url: SAYFA });
    ciz();
    await userEvent.click(await screen.findByRole("button", { name: "Yeniden bağla" }));
    cleanup();
    const birakilan = () => cekirdek.isler.filter(({ kind }) => kind === "give_up_account").length;
    await waitFor(() => expect(birakilan()).toBe(1));
    geldi();
    await waitFor(() => expect(birakilan()).toBe(2));
    expect(acilan).not.toHaveBeenCalled();
  });

  it("says that it ended, and is connected again without being added twice", async () => {
    cekirdek.sunucular = [bagliHali({ account: "ended" })];
    cekirdek.cevap.set("connect", { kind: "sign_in", url: SAYFA });
    cekirdek.beklet.set("await_account", new Promise(() => {}));
    ciz();
    expect(await screen.findByText(/oturumu sona erdi/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Yeniden bağla" }));
    await waitFor(() => expect(acilan).toHaveBeenCalledOnce());
    expect(cekirdek.isler.map(({ kind }) => kind)).toEqual(["connect", "await_account"]);
    await userEvent.click(screen.getByRole("button", { name: "İptal" }));
    // The server was the user's before.
    await waitFor(() => expect(cekirdek.isler.at(-1)?.kind).toBe("give_up_account"));
    expect(cekirdek.sunucular).toHaveLength(1);
  });

  it("is named by its site, as the core takes names", () => {
    expect(adiBul("https://mcp.ornek.com/mcp")).toBe("ornek");
    expect(adiBul("https://www.a-b.co.uk")).toBe("a-b");
    expect(adiBul("http://127.0.0.1:8080/mcp")).toMatch(/^[a-zA-Z0-9-]+$/);
    expect(adiBul("bozuk adres")).toMatch(/^[a-zA-Z0-9-]+$/);
    expect(bosAd("notion", ["Notion", "notion-2"])).toBe("notion-3");
    for (const { ad, adres } of HIZMETLER) {
      expect(ad).toMatch(/^[a-z]+$/);
      expect(adres).toMatch(/^https:\/\/mcp\./);
    }
  });
});
