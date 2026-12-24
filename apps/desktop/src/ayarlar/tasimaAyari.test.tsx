import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { WorkspaceSettings } from "../protokol/uretilen/WorkspaceSettings";
import { ceviriler } from "../tasima/metinler";
import { TasimaAyari } from "../tasima/TasimaAyari";
import { Ayarlar } from "./Ayarlar";

const AD = "Sohbeti başka sağlayıcıya taşıma";

class SahteCekirdek {
  ayar: WorkspaceSettings = {
    worktree_per_session: true,
    moving_chats_on: false,
    skill_suggestions_on: false,
  };
  readonly kayitlar: WorkspaceSettings[] = [];

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method === "get_workspace_settings") {
      return { type: "workspace_settings", settings: this.ayar };
    }
    if (istek.method === "set_workspace_settings") {
      this.ayar = istek.params.settings;
      this.kayitlar.push(this.ayar);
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
const uyari = () => within(screen.getByRole("dialog", { name: "Sohbet taşımayı aç" }));

beforeEach(() => {
  cekirdek = new SahteCekirdek();
});

describe("the setting that lets a chat move", () => {
  it("is off in a new installation", async () => {
    ac();

    expect(await durumu()).toBe("false");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says where the history goes before it is turned on, and changes nothing until then", async () => {
    ac();
    await userEvent.click(await anahtar());

    expect(
      uyari().getByText("Seçilen sohbet geçmişi başka sağlayıcının servisine gönderilir."),
    ).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("İptal");
    expect(cekirdek.kayitlar).toEqual([]);
    await userEvent.click(uyari().getByRole("button", { name: "İptal" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.kayitlar).toEqual([]);
    expect(await durumu()).toBe("false");
  });

  it("is saved once the user agrees and leaves the other settings alone", async () => {
    ac();
    await userEvent.click(await anahtar());
    await userEvent.click(uyari().getByRole("button", { name: "Aç" }));

    await waitFor(async () => expect(await durumu()).toBe("true"));
    expect(cekirdek.kayitlar).toEqual([
      { worktree_per_session: true, moving_chats_on: true, skill_suggestions_on: false },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is turned off at once, without a question", async () => {
    cekirdek.ayar = {
      worktree_per_session: false,
      moving_chats_on: true,
      skill_suggestions_on: false,
    };
    ac();
    await userEvent.click(await anahtar());

    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(async () => expect(await durumu()).toBe("false"));
    expect(cekirdek.kayitlar).toEqual([
      { worktree_per_session: false, moving_chats_on: false, skill_suggestions_on: false },
    ]);
  });

  it("keeps the keyboard in the warning and closes it with Escape", async () => {
    ac();
    await userEvent.click(await anahtar());
    for (let adim = 0; adim < 5; adim += 1) {
      await userEvent.tab();
      expect(document.activeElement?.closest("[role=dialog]"), `step ${adim}`).toBeTruthy();
    }

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(await anahtar());
  });
});

it.each(DILLER)("the warning is there in %s", async (dil) => {
  render(
    <DilBaglami value={dil}>
      <TasimaAyari acik={false} onDegistir={() => {}} bekliyor={false} />
    </DilBaglami>,
  );
  await userEvent.click(screen.getByRole("switch"));

  expect(screen.getByRole("dialog").textContent).toContain(ceviriler[dil].uyari);
});
