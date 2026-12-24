import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { IstekHatasi } from "../protokol/istemci";
import type { FoundSkill } from "../protokol/uretilen/FoundSkill";
import type { LibraryEntry } from "../protokol/uretilen/LibraryEntry";
import type { LibraryListing } from "../protokol/uretilen/LibraryListing";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SkillChange } from "../protokol/uretilen/SkillChange";
import type { SkillFinds } from "../protokol/uretilen/SkillFinds";
import type { SkillProblem } from "../protokol/uretilen/SkillProblem";
import { CanliBeceriler } from "./CanliBeceriler";
import { ceviriler } from "./phoenixMetinleri";

const HAZIRLAR = ["clean-code", "tests-first"];

function bulunan(ek: Partial<FoundSkill>): FoundSkill {
  return {
    id: "b1",
    name: "changelog",
    description: "Writes a changelog",
    repository: "bir/beceriler",
    stars: 1240,
    license: "MIT",
    page: "https://github.com/bir/beceriler/tree/abc/changelog",
    files: 3,
    scripts: 0,
    hidden_text: false,
    taken: false,
    text: "1. <b>Oku</b>",
    ...ek,
  };
}

/** A core whose Phoenix skills are only names. */
class SahteCekirdek {
  readonly istekler: Request[] = [];
  bizimkiler: string[] = [];
  bulunacak: SkillFinds = { outcome: "found", skills: [bulunan({})] };
  ret: SkillProblem | null = null;
  duser = false;

  get degisiklikler(): SkillChange[] {
    return this.istekler.flatMap((istek) =>
      istek.method === "change_skills" ? [istek.params.change] : [],
    );
  }

  #liste(): LibraryListing {
    const beceri = (name: string, own: boolean): LibraryEntry => ({
      id: `${own}-${name}`,
      kind: "skill",
      agents: own ? ["claude", "codex", "gemini"] : ["codex"],
      own,
      project: null,
      name,
      description: `${name} açıklaması`,
      path: `C:/${name}/SKILL.md`,
      problem: null,
    });
    return {
      folders: [],
      entries: [...this.bizimkiler.map((ad) => beceri(ad, true)), beceri("codex-in", false)],
      ready: HAZIRLAR.map((name) => ({ name, added: this.bizimkiler.includes(name) })),
      shortened: false,
      looked_at_ms: 0,
    };
  }

  #degistir(change: SkillChange): ResponseBody {
    if (this.ret) {
      return { type: "skills_changed", changed: { outcome: "refused", problem: this.ret } };
    }
    const name =
      change.what === "copy" ? "codex-in" : change.what === "add_found" ? "changelog" : change.name;
    this.bizimkiler =
      change.what === "remove"
        ? this.bizimkiler.filter((ad) => ad !== name)
        : [...this.bizimkiler, name];
    const kept_at = change.what === "remove" ? `C:/veri/eski/${name}` : null;
    return { type: "skills_changed", changed: { outcome: "done", name, kept_at } };
  }

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    if (this.duser && istek.method !== "list_library") {
      throw new IstekHatasi({ code: "internal", message: "the core fell", agent_state: null });
    }
    switch (istek.method) {
      case "list_library":
        return { type: "library", listing: this.#liste() };
      case "open_library_file":
        return {
          type: "library_file",
          opening: { outcome: "opened", text: "x", version: "1", read_only: false },
        };
      case "change_skills":
        return this.#degistir(istek.params.change);
      case "find_skills":
        return { type: "skills_found", finds: this.bulunacak };
      default:
        return { type: "accepted" };
    }
  };
}

const dugme = (ad: string | RegExp) => screen.findByRole<HTMLButtonElement>("button", { name: ad });
const bolum = async (ad: string) => within(await screen.findByRole("region", { name: ad }));

async function ac(cekirdek = new SahteCekirdek(), onSayfaAc = vi.fn()) {
  render(<CanliBeceriler cekirdek={cekirdek} onSayfaAc={onSayfaAc} />);
  await bolum("Phoenix becerileri");
  return { cekirdek, onSayfaAc };
}

async function ara(kelime = "changelog") {
  await userEvent.click(await dugme("GitHub'da ara"));
  await userEvent.type(
    screen.getByRole("searchbox", { name: "GitHub'da beceri ara" }),
    `${kelime}{Enter}`,
  );
}

describe("Phoenix's own skills", () => {
  it("are off until the user adds a ready one, and can be taken away again", async () => {
    const { cekirdek } = await ac();
    expect((await bolum("Phoenix becerileri")).getByText("Henüz beceri eklemedin.")).toBeTruthy();
    expect(cekirdek.istekler.map((istek) => istek.method)).toEqual(["list_library"]);

    await userEvent.click(await dugme("Ekle: Temiz kod"));

    expect(cekirdek.degisiklikler).toEqual([{ what: "add_ready", name: "clean-code" }]);
    const kaldir = await dugme("Kaldır: clean-code");
    expect((await bolum("Hazır beceriler")).getByText("Eklendi")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ekle: Temiz kod" })).toBeNull();
    // Phoenix's own is not listed among the programs' again.
    expect(screen.getAllByText("clean-code")).toHaveLength(1);

    await userEvent.click(kaldir);
    expect((await screen.findByRole("status")).textContent).toContain("C:/veri/eski/clean-code");
    expect(await dugme("Ekle: Temiz kod")).toBeTruthy();
  });

  it("can be written by the user, whose text stays when it is refused", async () => {
    const { cekirdek } = await ac();
    await userEvent.click(await dugme("Yeni beceri"));
    const kaydet = await dugme("Kaydet");
    await userEvent.type(screen.getByRole("textbox", { name: "Adı" }), "Surum Notu");
    await userEvent.type(
      screen.getByRole("textbox", { name: "Ne zaman kullanılsın" }),
      "Sürüm çıkarken",
    );
    expect(kaydet.disabled).toBe(true);
    await userEvent.type(screen.getByRole("textbox", { name: "Ne yapsın" }), "1. Oku.");
    cekirdek.ret = "taken";
    await userEvent.click(kaydet);
    expect((await screen.findByRole("alert")).textContent).toContain("zaten var");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Ne yapsın" }).value).toBe(
      "1. Oku.",
    );

    cekirdek.ret = null;
    await userEvent.click(kaydet);
    expect(await dugme("Düzenle: surum-notu")).toBeTruthy();
    expect(cekirdek.degisiklikler.at(-1)).toEqual({
      what: "write",
      name: "surum-notu",
      description: "Sürüm çıkarken",
      text: "1. Oku.",
    });
    expect(screen.queryByRole("form", { name: "Yeni beceri" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("take over one that only an agent's program reads", async () => {
    const { cekirdek } = await ac();
    await userEvent.click(await dugme(/^codex-in/));
    await userEvent.click(await dugme("Phoenix'e ekle"));
    expect(await screen.findByText("Eklendi")).toBeTruthy();
    expect(cekirdek.degisiklikler).toEqual([{ what: "copy", id: "false-codex-in" }]);
    await userEvent.click(await dugme("İptal"));
    expect(await dugme("Kaldır: codex-in")).toBeTruthy();
  });

  it("say what the core said when it could not answer", async () => {
    const { cekirdek } = await ac();
    cekirdek.duser = true;
    await userEvent.click(await dugme("Ekle: Önce test"));
    expect((await screen.findByRole("alert")).textContent).toContain("Beceri eklenemedi");
    expect((await dugme("Ekle: Önce test")).disabled).toBe(false);
  });
});

describe("skills on GitHub", () => {
  it("are looked for only when asked and added with one press", async () => {
    const { cekirdek, onSayfaAc } = await ac();
    await userEvent.click(await dugme("GitHub'da ara"));
    const kutu = screen.getByRole("searchbox", { name: "GitHub'da beceri ara" });
    await userEvent.type(kutu, "changelog");
    expect(cekirdek.istekler.some((istek) => istek.method === "find_skills")).toBe(false);
    await userEvent.type(kutu, "{Enter}");

    const sonuc = within(await screen.findByRole("list", { name: "GitHub'da beceri ara" }));
    expect(sonuc.getByText("1.240 yıldız")).toBeTruthy();
    expect(sonuc.getByText("MIT")).toBeTruthy();
    await userEvent.click(sonuc.getByRole("button", { name: "bir/beceriler" }));
    expect(onSayfaAc).toHaveBeenCalledWith("https://github.com/bir/beceriler/tree/abc/changelog");

    await userEvent.click(await dugme("İndir ve ekle: changelog"));
    expect(await dugme("Kaldır: changelog")).toBeTruthy();
    expect(cekirdek.degisiklikler).toEqual([{ what: "add_found", id: "b1" }]);
    // The results stay, and the one that was added says so.
    expect(sonuc.getByText("Eklendi")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "İndir ve ekle: changelog" })).toBeNull();
  });

  it("show their text as text and warn of programs and of what cannot be seen", async () => {
    const { cekirdek } = await ac();
    cekirdek.bulunacak = {
      outcome: "found",
      skills: [
        bulunan({ scripts: 2, license: null }),
        bulunan({ id: "b2", name: "gizli", hidden_text: true }),
      ],
    };
    await ara();
    expect(await screen.findByText(/^2 program dosyası var/)).toBeTruthy();
    expect(screen.getByText("lisans belirtilmemiş")).toBeTruthy();
    expect(screen.getByText(/Bunları başkaları yazdı/)).toBeTruthy();
    expect(screen.getByText(/görünmeyen karakterler var; eklenemez/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "İndir ve ekle: gizli" })).toBeNull();

    await userEvent.click(await dugme("Metnini gör: changelog"));
    expect(screen.getByText("1. <b>Oku</b>").querySelector("b")).toBeNull();
    await userEvent.click(await dugme("Metni gizle: changelog"));
    expect(screen.queryByText("1. <b>Oku</b>")).toBeNull();
  });

  it("say why there is nothing to show", async () => {
    const { cekirdek } = await ac();
    cekirdek.bulunacak = { outcome: "failed", problem: "too_many" };
    await ara();
    expect((await screen.findByRole("alert")).textContent).toContain("Bir dakika sonra");
    cekirdek.bulunacak = { outcome: "found", skills: [] };
    await userEvent.click(await dugme("Ara"));
    expect(await screen.findByText("Eşleşen beceri bulunamadı.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

it("every ready skill has its words in every language", () => {
  const adlar = Object.keys(ceviriler.tr.hazir);
  expect(adlar).toHaveLength(6);
  for (const metinler of Object.values(ceviriler)) {
    expect(Object.keys(metinler.hazir)).toEqual(adlar);
  }
});
