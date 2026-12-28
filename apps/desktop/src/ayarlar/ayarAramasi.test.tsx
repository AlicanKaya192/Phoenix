import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GorunumSaglayici } from "../gorunum/GorunumSaglayici";
import { VARSAYILAN_GORUNUM } from "../gorunum/gorunumAyari";
import type { PermissionConfig } from "../protokol/uretilen/PermissionConfig";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { Ayarlar, type CanliSayfa } from "./Ayarlar";

const IZINLER: PermissionConfig = {
  shell_mode: "ask_always",
  file_mode: "free_in_project",
  rules: [],
  codex: { approval: "every_action", write_scope: "project_folder" },
  codex_warning_hidden: false,
  saved_rules_on: false,
  secret_files_unasked: false,
  spoken_harm_unasked: false,
  spoken_search_unasked: false,
  opened: [],
  computer: "off",
};

/** Answers what the pages of plain settings need; the rest is never told. */
const istek = async ({ method }: Request): Promise<ResponseBody> => {
  switch (method) {
    case "get_permission_settings":
      return { type: "permission_settings", settings: IZINLER };
    case "get_workspace_settings":
      return {
        type: "workspace_settings",
        settings: {
          worktree_per_session: false,
          moving_chats_on: false,
          skill_suggestions_on: false,
        },
      };
    case "get_agent_limits":
      return { type: "agent_limits", limits: { max_running_turns: 4 }, paused: false };
    default:
      return new Promise(() => {});
  }
};

const gidilen = vi.fn();

function ac(ilkSayfa: CanliSayfa = "genel") {
  return render(
    <GorunumSaglayici ilkAyar={VARSAYILAN_GORUNUM}>
      <Ayarlar
        cekirdek={{ istek }}
        kabuk={{ acilistaBaslat: async () => false, acilistaBaslatAyarla: async () => {} }}
        ajanRaporlari={[]}
        kotalar={new Map()}
        bildirim={{ acik: true, onDegistir: vi.fn() }}
        onYenidenTara={vi.fn()}
        onGiris={vi.fn()}
        onSayfaAc={vi.fn()}
        tema="phoenix"
        onTema={vi.fn()}
        ilkSayfa={ilkSayfa}
        onKapat={vi.fn()}
      />
    </GorunumSaglayici>,
  );
}

const alan = () => screen.getByRole("searchbox", { name: "Ayarlarda ara" });
const bulunanlar = () =>
  within(screen.getByRole("navigation", { name: "Ayarlarda ara" })).queryAllByRole("button");

beforeEach(() => {
  gidilen.mockClear();
  Element.prototype.scrollIntoView = function (this: Element) {
    gidilen(this);
  };
});

describe("Ayarlar: the search", () => {
  it("finds a setting by a word of its name and leads to its row", async () => {
    ac();
    await userEvent.type(alan(), "bilgisayar kullan");

    const [ilk] = bulunanlar();
    expect(ilk?.textContent).toMatch(/bilgisayar/i);
    expect(ilk?.textContent).toContain("Güvenlik ve izinler");
    await userEvent.click(ilk as HTMLElement);

    await waitFor(() => expect(document.querySelector(".ay-bulundu")).not.toBeNull());
    expect(document.querySelector(".ay-bulundu")?.textContent).toMatch(/bilgisayar/i);
    expect(gidilen).toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Güvenlik ve izinler");
    // The menu is back.
    expect(screen.getByRole("button", { name: "Görünüm" })).toBeTruthy();
  });

  it("does not mind capitals and Turkish letters, and opens the first with Enter", async () => {
    ac();
    await userEvent.type(alan(), "KABUK KOMUTLARI{Enter}");

    await waitFor(() =>
      expect(document.querySelector(".ay-bulundu")?.textContent).toContain("Kabuk komutları"),
    );
  });

  it("says when nothing is found, and Escape brings the menu back", async () => {
    ac();
    await userEvent.type(alan(), "zzz");
    expect(bulunanlar()).toHaveLength(0);
    expect(screen.getByText("Bu adla bir ayar yok")).toBeTruthy();

    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Görünüm" })).toBeTruthy();
  });

  it.each(["genel", "guvenlik", "gorunum", "hesaplar"] as const)(
    "knows every setting the page %s shows",
    async (sayfa) => {
      const { container } = ac(sayfa);
      await waitFor(() => expect(container.querySelector(".sbody .sgrp")).not.toBeNull());
      const adlar = [...container.querySelectorAll(".sbody .srow2 .lbl b")].map(
        (oge) => oge.textContent ?? "",
      );
      expect(adlar.length + container.querySelectorAll(".sbody .sgrp").length).toBeGreaterThan(1);

      const bilinmeyen: string[] = [];
      // When the audit last ran is no setting.
      const ayarlar = new Set(adlar.filter((ad) => ad !== "Henüz denetlenmedi"));
      for (const ad of ayarlar) {
        await userEvent.clear(alan());
        await userEvent.click(alan());
        await userEvent.paste(ad);
        const cikan = bulunanlar().map((oge) => oge.querySelector(".sbul-ad")?.textContent);
        if (!cikan.includes(ad)) {
          bilinmeyen.push(ad);
        }
      }
      expect(bilinmeyen).toEqual([]);
    },
  );
});
