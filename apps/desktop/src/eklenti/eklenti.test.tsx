import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import { PolitikaBaglami, SINIRSIZ } from "../politika/kilitler";
import { ORNEK_POLITIKA } from "../politika/ornekPolitika";
import { IstekHatasi } from "../protokol/istemci";
import type { Plugin } from "../protokol/uretilen/Plugin";
import type { PluginRefusal } from "../protokol/uretilen/PluginRefusal";
import type { PluginRequest } from "../protokol/uretilen/PluginRequest";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { retMetni } from "./EklentiIstekleri";
import { EklentilerSayfasi } from "./EklentilerSayfasi";
import { ceviriler } from "./metinler";
import { ORNEK_EKLENTILER, ORNEK_TEKLIF } from "./ornekEklentiler";

const [CI, INCELEYICI, DEGISEN] = ORNEK_EKLENTILER as [Plugin, Plugin, Plugin];
const HATA = new IstekHatasi({ code: "internal", message: "refused", agent_state: null });

/** A core that keeps what it was asked and answers from a list. */
class EklentiCekirdegi {
  readonly istekler: PluginRequest[] = [];
  ret: PluginRefusal | null = null;
  okunmaz = false;
  teklif = ORNEK_TEKLIF;
  constructor(public liste: Plugin[] = []) {}

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "plugins") {
      return { type: "accepted" };
    }
    const { request } = istek.params;
    if (this.okunmaz) {
      throw HATA;
    }
    if (request.kind !== "list") {
      this.istekler.push(request);
      if (this.ret) {
        return { type: "plugins", reply: { kind: "refused", refusal: this.ret } };
      }
    }
    if (request.kind === "look_at") {
      return { type: "plugins", reply: { kind: "offer", offer: this.teklif } };
    }
    if (request.kind === "set_value") {
      this.liste = this.liste.map((biri) => ({
        ...biri,
        values: biri.values.map((deger) =>
          deger.name === request.name ? { ...deger, has_value: true } : deger,
        ),
      }));
    }
    return { type: "plugins", reply: { kind: "plugins", plugins: this.liste } };
  };
}

async function ac(cekirdek: EklentiCekirdegi, klasor: string | null = "C:/eklenti") {
  const onMcp = vi.fn();
  render(<EklentilerSayfasi cekirdek={cekirdek} onKlasorSec={async () => klasor} onMcp={onMcp} />);
  await screen.findByRole("heading", { name: "Kurulu eklentiler" });
  return onMcp;
}

const dugme = (ad: string) => screen.getByRole("button", { name: ad });
const anahtar = (ad: string) => screen.getByRole("switch", { name: ad });
const kart = (ad: string) => within(screen.getByRole("listitem", { name: ad }));
const pencere = () => within(screen.getByRole("dialog"));

describe("the plugins' page", () => {
  it("says what a plugin is while there is none, and leads to the MCP servers", async () => {
    const onMcp = await ac(new EklentiCekirdegi());

    expect(screen.getByText("Kurulu eklenti yok")).toBeTruthy();
    expect(screen.getByText("0 eklenti · 0 açık")).toBeTruthy();
    await userEvent.click(dugme("MCP sunucuları ve hesaplar"));
    expect(onMcp).toHaveBeenCalledOnce();
  });

  it("installs only what the user was shown, and then asks what it may do", async () => {
    const cekirdek = new EklentiCekirdegi();
    await ac(cekirdek);

    await userEvent.click(dugme("Klasörden kur"));

    expect(await screen.findByText("Haber alır: iş bitti")).toBeTruthy();
    expect(pencere().getByText("python {folder}/incele.py --model qwen3-coder:30b")).toBeTruthy();
    expect(pencere().getByText("denetlenemiyor")).toBeTruthy();
    cekirdek.liste = [INCELEYICI];
    await userEvent.click(dugme("Kur"));

    const { folder, fingerprint } = ORNEK_TEKLIF;
    expect(cekirdek.istekler).toEqual([
      { kind: "look_at", folder: "C:/eklenti" },
      { kind: "install", folder, fingerprint },
    ]);
    expect(screen.getByRole("dialog", { name: "Yerel inceleyici eklentisini aç" })).toBeTruthy();
    expect(anahtar("Yerel inceleyici").getAttribute("aria-checked")).toBe("false");
  });

  it("does nothing when no folder is picked", async () => {
    const cekirdek = new EklentiCekirdegi();
    await ac(cekirdek, null);
    await userEvent.click(dugme("Klasörden kur"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.istekler).toEqual([]);
  });

  it("says why a folder is none to install", async () => {
    const cekirdek = new EklentiCekirdegi();
    cekirdek.ret = { reason: "no_plugin_file" };
    await ac(cekirdek);
    await userEvent.click(dugme("Klasörden kur"));

    expect((await screen.findByRole("alert")).textContent).toContain("phoenix-eklenti.json");
    expect((dugme("Kur") as HTMLButtonElement).disabled).toBe(true);
  });

  it("switches one on without any permission the user did not give", async () => {
    const cekirdek = new EklentiCekirdegi([INCELEYICI]);
    await ac(cekirdek);

    await userEvent.click(anahtar("Yerel inceleyici"));
    expect(pencere().getByText(/senin yetkinle çalışır/)).toBeTruthy();
    expect(cekirdek.istekler).toEqual([]);
    await userEvent.click(anahtar("Sohbetlere mesaj yazsın"));
    await userEvent.click(dugme("Aç"));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.istekler).toEqual([
      {
        kind: "switch_on",
        id: "yerel-inceleyici",
        fingerprint: "iz-yerel-inceleyici",
        may_read: false,
        may_write: true,
      },
    ]);
  });

  it("says of an agent it brings that it need not ask", async () => {
    const m = ceviriler.tr;
    const agent = { command: "node", args: ["{folder}/ajan.mjs"] };
    const getiren = { ...INCELEYICI, about: { ...INCELEYICI.about, agent } };
    await ac(new EklentiCekirdegi([getiren]));
    await userEvent.click(anahtar(INCELEYICI.about.name));

    expect(pencere().getByText(m.istek.ajan)).toBeTruthy();
    expect(pencere().getByText(m.ajan.sormayabilir)).toBeTruthy();
    expect(pencere().getByText(m.ajan.aciklama)).toBeTruthy();
  });

  it("switches one off at once", async () => {
    const cekirdek = new EklentiCekirdegi([CI]);
    await ac(cekirdek);
    await userEvent.click(anahtar("Odyssey CI"));
    expect(cekirdek.istekler).toEqual([{ kind: "switch_off", id: "odyssey-ci" }]);
  });

  it("asks for the values first, and never shows one", async () => {
    const anahtarli: Plugin = {
      ...CI,
      enabled: false,
      values: [{ name: "PAROLA", has_value: false }],
    };
    const cekirdek = new EklentiCekirdegi([anahtarli]);
    await ac(cekirdek);

    await userEvent.click(anahtar("Odyssey CI"));
    const alan = pencere().getByLabelText(/PAROLA/);
    expect(alan.getAttribute("type")).toBe("password");
    await userEvent.type(alan, "cok-gizli");
    await userEvent.click(dugme("Kaydet"));

    expect(await screen.findByRole("dialog", { name: "Odyssey CI eklentisini aç" })).toBeTruthy();
    expect(cekirdek.istekler).toEqual([
      { kind: "set_value", id: "odyssey-ci", name: "PAROLA", value: "cok-gizli" },
    ]);
    expect(document.body.textContent).not.toContain("cok-gizli");
  });

  it("tells which file has changed, and what became of a program", async () => {
    const duran: Plugin = {
      ...INCELEYICI,
      enabled: true,
      may_read: true,
      state: { kind: "ended", code: 3 },
    };
    const cekirdek = new EklentiCekirdegi([DEGISEN, duran]);
    await ac(cekirdek);

    expect(
      kart("Sürüm notu").getByText(/“dinle.js” dosyası kurulduğundan beri değişti/),
    ).toBeTruthy();
    expect(
      kart("Yerel inceleyici").getByText("Program kendiliğinden kapandı (kod 3)."),
    ).toBeTruthy();
    // It may read, and was not let write.
    expect(kart("Yerel inceleyici").getAllByText("izin vermedin")).toHaveLength(1);
    await userEvent.click(dugme("Yeniden başlat"));
    expect(cekirdek.istekler).toEqual([
      expect.objectContaining({ kind: "switch_on", may_read: true, may_write: false }),
    ]);
  });

  it("removes one only after saying what goes", async () => {
    const cekirdek = new EklentiCekirdegi([CI]);
    await ac(cekirdek);

    await userEvent.click(dugme("Odyssey CI: seçenekler"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Kaldır" }));
    expect(pencere().getByText(/Kurduğun klasöre dokunulmaz/)).toBeTruthy();
    expect(cekirdek.istekler).toEqual([]);
    await userEvent.click(pencere().getByRole("button", { name: "Kaldır" }));

    expect(cekirdek.istekler).toEqual([{ kind: "remove", id: "odyssey-ci" }]);
  });

  it("closes everything the policy file closes, and says why", async () => {
    const politika = { ...ORNEK_POLITIKA, limits: { ...SINIRSIZ, plugins: false } };
    render(
      <PolitikaBaglami value={politika}>
        <EklentilerSayfasi
          cekirdek={new EklentiCekirdegi([INCELEYICI])}
          onKlasorSec={async () => null}
        />
      </PolitikaBaglami>,
    );
    const acma = (await screen.findByRole("switch", {
      name: "Yerel inceleyici",
    })) as HTMLButtonElement;
    expect(acma.disabled).toBe(true);
    expect((dugme("Klasörden kur") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Politika eklentileri kapatır.")).toBeTruthy();
  });

  it("offers to try again when the list cannot be read", async () => {
    const cekirdek = new EklentiCekirdegi([CI]);
    cekirdek.okunmaz = true;
    render(<EklentilerSayfasi cekirdek={cekirdek} />);
    expect(await screen.findByText("Eklentiler okunamadı.")).toBeTruthy();
    cekirdek.okunmaz = false;
    await userEvent.click(dugme("Yeniden dene"));
    expect(await screen.findByText("Odyssey CI")).toBeTruthy();
  });

  it("has a reason in every language for each refusal", () => {
    const redler: PluginRefusal[] = [
      { reason: "unknown" },
      { reason: "folder_unreadable" },
      { reason: "no_plugin_file" },
      { reason: "file_not_understood", why: "AYRINTI" },
      { reason: "made_for_newer" },
      { reason: "id_invalid" },
      { reason: "name_taken" },
      { reason: "asks_nothing" },
      { reason: "command_invalid", command: "AYRINTI" },
      { reason: "value_name_invalid", name: "AYRINTI" },
      { reason: "too_large" },
      { reason: "link_inside", file: "AYRINTI" },
      { reason: "secret_in_text" },
      { reason: "not_what_was_seen" },
      { reason: "changed", file: "AYRINTI" },
      { reason: "value_missing", name: "AYRINTI" },
      { reason: "vault_failed" },
      { reason: "copy_failed" },
      { reason: "locked_by_policy" },
    ];
    for (const metinler of Object.values(ceviriler)) {
      const yazilanlar = redler.map((ret) => retMetni(metinler, "ilke", ret));
      expect(new Set(yazilanlar).size).toBe(redler.length);
      expect(yazilanlar.filter((yazi) => yazi.includes("AYRINTI"))).toHaveLength(6);
    }
  });

  it.each(DILLER)("fits the page together in %s", async (dil) => {
    render(
      <DilBaglami value={dil}>
        <EklentilerSayfasi cekirdek={new EklentiCekirdegi(ORNEK_EKLENTILER)} />
      </DilBaglami>,
    );
    expect(await screen.findByRole("heading", { name: ceviriler[dil].baslik })).toBeTruthy();
    expect(screen.getByText(ceviriler[dil].ozet(3, 1))).toBeTruthy();
  });
});
