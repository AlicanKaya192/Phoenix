import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { Ayarlar } from "./Ayarlar";

const AD = "Her ajan görevi ayrı çalışma kopyasında (worktree)";

/** The core with only the sessions' settings; a new installation has them off. */
class SahteCekirdek {
  acik = false;
  readonly kayitlar: boolean[] = [];
  okumaHatasi: Error | null = null;
  kayitHatasi: Error | null = null;

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method === "get_workspace_settings") {
      if (this.okumaHatasi) {
        throw this.okumaHatasi;
      }
      return {
        type: "workspace_settings",
        settings: {
          worktree_per_session: this.acik,
          moving_chats_on: false,
          skill_suggestions_on: false,
        },
      };
    }
    if (istek.method === "set_workspace_settings") {
      const { worktree_per_session } = istek.params.settings;
      this.kayitlar.push(worktree_per_session);
      if (this.kayitHatasi) {
        throw this.kayitHatasi;
      }
      this.acik = worktree_per_session;
    }
    return { type: "accepted" };
  };
}

let cekirdek: SahteCekirdek;

function ac() {
  render(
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
      onKapat={() => {}}
    />,
  );
}

const anahtar = () => screen.findByRole("switch", { name: AD });
const durumu = async () => (await anahtar()).getAttribute("aria-checked");

beforeEach(() => {
  cekirdek = new SahteCekirdek();
});

describe("the worktree switch on the general page", () => {
  it("is off in a new installation and says what it does", async () => {
    ac();

    expect(await durumu()).toBe("false");
    const grup = within(screen.getByRole("region", { name: "Oturumlar" }));
    expect(
      grup.getByText(
        "Yalnızca git depolarında ve yeni oturumlarda geçerlidir. Değişiklikler kendi dalında kalır.",
      ),
    ).toBeTruthy();
    // Beside it moving chats and showing the agent's page work; the design's other rows have nothing behind them yet.
    expect(grup.getAllByRole("switch").map((dugme) => dugme.getAttribute("aria-label"))).toEqual([
      AD,
      "Sohbeti başka sağlayıcıya taşıma",
      "Ajanın açtığı sayfa sağda görünsün",
    ]);
    expect(grup.queryAllByRole("button")).toEqual([]);
    expect(cekirdek.kayitlar).toEqual([]);
  });

  it("is saved when pressed, and shows what the core holds", async () => {
    ac();
    await userEvent.click(await anahtar());

    await waitFor(async () => expect(await durumu()).toBe("true"));
    expect(cekirdek.kayitlar).toEqual([true]);
    await userEvent.click(await anahtar());
    await waitFor(async () => expect(await durumu()).toBe("false"));
    expect(cekirdek.kayitlar).toEqual([true, false]);
  });

  it("goes back and says so when it could not be saved", async () => {
    cekirdek.kayitHatasi = new Error("the disk is full");
    ac();
    await userEvent.click(await anahtar());

    expect((await screen.findByRole("alert")).textContent).toContain("the disk is full");
    expect(await durumu()).toBe("false");
    expect(((await anahtar()) as HTMLButtonElement).disabled).toBe(false);
  });

  it("is not drawn as off when it could not be read, and is read again on return", async () => {
    cekirdek.okumaHatasi = new Error("no answer");
    ac();
    expect((await screen.findByRole("alert")).textContent).toContain("no answer");
    expect(screen.queryByRole("switch", { name: AD })).toBeNull();
    expect(screen.getByRole("switch", { name: "Bilgisayar açılınca başlat" })).toBeTruthy();

    cekirdek.okumaHatasi = null;
    cekirdek.acik = true;
    await userEvent.click(screen.getByRole("button", { name: "Görünüm" }));
    await userEvent.click(screen.getByRole("button", { name: "Genel" }));

    expect(await durumu()).toBe("true");
  });
});
