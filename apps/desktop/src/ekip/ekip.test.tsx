import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentPermissions } from "../protokol/uretilen/AgentPermissions";
import type { AgentRole } from "../protokol/uretilen/AgentRole";
import type { Guideline } from "../protokol/uretilen/Guideline";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { CanliEkip } from "./CanliEkip";
import { bosAd } from "./ekip";
import { ORNEK_EKIP } from "./ornekEkip";
import { sormaZinciri, sorulabilenler } from "./sormaZinciri";
import { acilacaklar, BUTUN_YETKILER, YENI_AJAN_YETKISI, YETKILER } from "./yetkiler";

const HICBIRI: AgentPermissions = {
  read_files: false,
  write_files: false,
  run_commands: false,
  use_web: false,
};

/** Keeps the agents as the core does: a role narrows, and one that is in use is not removed. */
class SahteCekirdek {
  tanimlar: AgentDefinition[] = [];
  roller: AgentRole[] = [];
  kurallar: Guideline[] = [];
  yazilanlar: Request[] = [];
  reddet = false;
  /** The agents cannot be read. */
  okunmaz = false;
  /** Held until the test lets it go. */
  bekle: Promise<void> | null = null;

  istek = async (gelen: Request): Promise<ResponseBody> => {
    if (gelen.method === "get_agent_definitions") {
      if (this.okunmaz) {
        throw new Error("the core is away");
      }
      return {
        type: "agent_definitions",
        definitions: [...this.tanimlar],
        roles: [...this.roller],
        standings: this.tanimlar.map((tanim) => {
          const permissions = this.kalan(tanim);
          const codex = permissions.read_files && permissions.run_commands && permissions.use_web;
          return {
            definition_id: tanim.id,
            permissions,
            agents: codex ? ["claude", "codex", "gemini", "local"] : ["claude", "gemini", "local"],
          };
        }),
      };
    }
    if (gelen.method === "get_guidelines") {
      return { type: "guidelines", guidelines: [...this.kurallar] };
    }
    if (["list_models", "agent_status", "find_local_models"].includes(gelen.method)) {
      return ORNEK_CEKIRDEK.istek(gelen);
    }
    this.yazilanlar.push(gelen);
    await this.bekle;
    if (this.reddet) {
      throw new Error("every agent needs a name");
    }
    if (gelen.method === "set_agent_definitions") {
      this.tanimlar = gelen.params.definitions;
    } else if (gelen.method === "set_agent_roles") {
      const kalan = new Set(gelen.params.roles.map(({ id }) => id));
      const eksik = this.roller.some(
        ({ id }) => !kalan.has(id) && this.tanimlar.some(({ role_id }) => role_id === id),
      );
      if (eksik) {
        throw new Error("a role an agent has must stay");
      }
      this.roller = gelen.params.roles;
    } else if (gelen.method === "set_guidelines") {
      this.kurallar = gelen.params.guidelines;
    } else {
      throw new Error(`nobody asks ${gelen.method} here`);
    }
    return { type: "accepted" };
  };

  private kalan({ permissions, role_id }: AgentDefinition): AgentPermissions {
    if (role_id === null) {
      return permissions;
    }
    const sinir = this.roller.find(({ id }) => id === role_id)?.limit ?? HICBIRI;
    return Object.fromEntries(
      YETKILER.map((yetki) => [yetki, permissions[yetki] && sinir[yetki]]),
    ) as unknown as AgentPermissions;
  }
}

const ajan = (id: string, ek: Partial<AgentDefinition> = {}): AgentDefinition => ({
  id,
  name: id,
  role: "",
  permissions: BUTUN_YETKILER,
  role_id: null,
  ...ek,
});

const rol = (id: string, limit: AgentPermissions, asks: string | null = null): AgentRole => ({
  id,
  name: id,
  instruction: "",
  asks,
  limit,
});

async function ac(cekirdek: SahteCekirdek) {
  const cizilen = render(<CanliEkip cekirdek={cekirdek} />);
  await screen.findByRole("button", { name: "Roller" });
  return cizilen;
}

const dugme = (name: string | RegExp) => screen.getByRole("button", { name });
const anahtar = (name: string) => screen.getByRole("switch", { name });
const alan = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });

describe("agents", () => {
  it("keeps an agent that was added elsewhere while the page is open", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Yazar")];
    await ac(cekirdek);
    cekirdek.tanimlar = [...cekirdek.tanimlar, ajan("Karttan")];

    await userEvent.type(alan("Ajan adı"), "2");
    await userEvent.tab();

    await waitFor(() => expect(cekirdek.yazilanlar).toHaveLength(1));
    expect(cekirdek.tanimlar.map(({ name }) => name)).toEqual(["Yazar2", "Karttan"]);
  });

  it("writes nothing when the list cannot be read first, and says so", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Yazar")];
    await ac(cekirdek);
    cekirdek.okunmaz = true;

    await userEvent.type(alan("Ajan adı"), "2");
    await userEvent.tab();

    expect((await screen.findByRole("alert")).textContent).toContain("the core is away");
    expect(cekirdek.yazilanlar).toEqual([]);
  });

  it("adds one that only reads, and names the next one apart", async () => {
    const cekirdek = new SahteCekirdek();
    await ac(cekirdek);
    expect(screen.getByText("Henüz ajan yok")).toBeTruthy();

    await userEvent.click(dugme("Yeni ajan"));
    await waitFor(() => expect(alan("Ajan adı").value).toBe("Yeni ajan"));
    await userEvent.click(dugme("Yeni ajan"));
    await waitFor(() => expect(cekirdek.tanimlar).toHaveLength(2));

    expect(cekirdek.tanimlar.map(({ name }) => name)).toEqual(["Yeni ajan", "Yeni ajan 2"]);
    expect(cekirdek.tanimlar[0]?.permissions).toEqual(YENI_AJAN_YETKISI);
    expect(new Set(cekirdek.tanimlar.map(({ id }) => id)).size).toBe(2);
    await waitFor(() => expect(alan("Ajan adı").value).toBe("Yeni ajan 2"));
  });

  it("saves a name on Enter, takes it back on Escape and never leaves it empty", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci")];
    await ac(cekirdek);

    await userEvent.clear(alan("Ajan adı"));
    await userEvent.tab();
    expect(alan("Ajan adı").value).toBe("Belgeci");
    await userEvent.type(alan("Ajan adı"), " iki{Escape}");
    expect(alan("Ajan adı").value).toBe("Belgeci");
    expect(cekirdek.yazilanlar).toHaveLength(0);

    await userEvent.type(alan("Ajan adı"), " iki{Enter}");
    await waitFor(() => expect(cekirdek.tanimlar[0]?.name).toBe("Belgeci iki"));
    expect(cekirdek.yazilanlar).toHaveLength(1);
  });

  it("keeps the model of any AI the user gives it, and lets go of it again", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci")];
    await ac(cekirdek);

    await userEvent.click(dugme("Gemini"));
    await userEvent.click(await screen.findByRole("button", { name: "Gemini 4 Flash" }));
    await waitFor(() =>
      expect(cekirdek.tanimlar[0]?.runs_on).toEqual({ agent: "gemini", model: "gemini-4-flash" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Yüksek" }));
    await waitFor(() => expect(cekirdek.tanimlar[0]?.effort).toBe("high"));

    await userEvent.click(await screen.findByRole("button", { name: "Seçimi kaldır" }));
    await waitFor(() => expect(cekirdek.tanimlar[0]?.runs_on).toBeUndefined());
    expect(cekirdek.tanimlar[0]?.effort).toBeUndefined();
  });

  it("loses neither of two changes when the second comes before the first is kept", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci")];
    await ac(cekirdek);
    let birak = () => {};
    cekirdek.bekle = new Promise((coz) => {
      birak = coz;
    });

    await userEvent.type(alan("Ajan adı"), " iki");
    await userEvent.click(anahtar("Kabuk komutu"));
    await userEvent.click(anahtar("Web"));
    birak();

    await waitFor(() => expect(cekirdek.yazilanlar).toHaveLength(3));
    await waitFor(() => expect(anahtar("Web").getAttribute("aria-checked")).toBe("false"));
    expect(cekirdek.tanimlar[0]).toMatchObject({
      name: "Belgeci iki",
      permissions: { ...BUTUN_YETKILER, run_commands: false, use_web: false },
    });
  });

  it("says that Codex is not started once something it does unasked is closed", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci")];
    await ac(cekirdek);
    expect(screen.queryByText("başlatılmaz")).toBeNull();

    await userEvent.click(anahtar("Kabuk komutu"));

    const codex = (await screen.findByText("başlatılmaz")).closest("li");
    expect(codex?.textContent).toContain("Codex");
    expect(screen.getByText(/Codex dosya okurken/)).toBeTruthy();
  });

  it("asks before a role is taken that holds the agent back, and names what opens", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.roller = [rol("İnceleyici", YENI_AJAN_YETKISI)];
    cekirdek.tanimlar = [
      ajan("Belgeci", {
        permissions: { ...BUTUN_YETKILER, use_web: false },
        role_id: "İnceleyici",
      }),
    ];
    await ac(cekirdek);
    expect(screen.getAllByText("rol daralttı")).toHaveLength(2);

    await userEvent.click(dugme("Rolsüz"));
    const pencere = screen.getByRole("dialog", { name: "Ajan rolsüz kalsın mı?" });
    expect(within(pencere).getByRole("list").textContent).toBe("BelgeciDosya yazma, Kabuk komutu");
    await userEvent.click(within(pencere).getByRole("button", { name: "İptal" }));
    expect(cekirdek.yazilanlar).toHaveLength(0);

    await userEvent.click(dugme("Rolsüz"));
    await userEvent.click(dugme("Değiştir"));
    await waitFor(() => expect(cekirdek.tanimlar[0]?.role_id).toBeNull());
  });

  it("gives a role that only narrows without a question", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.roller = [rol("İnceleyici", YENI_AJAN_YETKISI)];
    cekirdek.tanimlar = [ajan("Belgeci")];
    await ac(cekirdek);

    await userEvent.click(
      within(screen.getByRole("group", { name: "Rol" })).getByText("İnceleyici"),
    );

    await waitFor(() => expect(cekirdek.tanimlar[0]?.role_id).toBe("İnceleyici"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says why an agent whose role is gone does nothing", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci", { role_id: "yok" })];
    await ac(cekirdek);

    expect(screen.getByText("rol bulunamadı")).toBeTruthy();
    expect(screen.getByText(/Bu ajanın rolü artık yok/)).toBeTruthy();
  });

  it("writes, rests and deletes the agent's own rules and no one else's", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci")];
    cekirdek.kurallar = [
      {
        id: "genel",
        text: "Cevaplar Türkçe.",
        label: "",
        scope: { kind: "general", definition_ids: [] },
        on: true,
      },
    ];
    await ac(cekirdek);
    expect(screen.queryByText("Cevaplar Türkçe.")).toBeNull();

    await userEvent.click(dugme("Kural ekle"));
    await userEvent.type(alan("Kural metni"), "Kod yazma.");
    await userEvent.type(alan("Etiket"), "belge");
    await userEvent.type(alan("Kural metni"), "{Enter}");
    await screen.findByText("Kod yazma.");
    expect(cekirdek.kurallar[1]).toMatchObject({
      text: "Kod yazma.",
      label: "belge",
      scope: { kind: "agent", definition_id: "Belgeci" },
      on: true,
    });

    await userEvent.click(anahtar("Kod yazma."));
    await waitFor(() => expect(cekirdek.kurallar[1]?.on).toBe(false));
    await userEvent.click(dugme("Sil: Kod yazma."));
    await waitFor(() => expect(cekirdek.kurallar.map(({ id }) => id)).toEqual(["genel"]));
  });

  it("deletes an agent with its own rules after saying what becomes of its sessions", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci"), ajan("Planlayıcı")];
    const kural = (id: string, ajani: string): Guideline => ({
      id,
      text: id,
      label: "",
      scope: { kind: "agent", definition_id: ajani },
      on: true,
    });
    cekirdek.kurallar = [kural("b", "Belgeci"), kural("p", "Planlayıcı")];
    await ac(cekirdek);

    await userEvent.click(dugme("Sil"));
    const pencere = screen.getByRole("dialog", { name: '"Belgeci" silinsin mi?' });
    expect(pencere.textContent).toContain("artık hiçbir araç kullanamaz");
    expect(pencere.textContent).toContain("Ona özel 1 kural da silinir.");
    await userEvent.click(within(pencere).getByRole("button", { name: "Sil" }));

    await waitFor(() => expect(cekirdek.kurallar.map(({ id }) => id)).toEqual(["p"]));
    expect(cekirdek.tanimlar.map(({ id }) => id)).toEqual(["Planlayıcı"]);
  });

  it("tells why a change was not kept and shows what is", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci")];
    await ac(cekirdek);
    cekirdek.reddet = true;

    await userEvent.click(anahtar("Web"));

    expect((await screen.findByRole("alert")).textContent).toContain("every agent needs a name");
    expect(anahtar("Web").getAttribute("aria-checked")).toBe("true");
  });
});

describe("roles", () => {
  const rollereGec = () => userEvent.click(dugme("Roller"));

  it("offers ready ones at first, and gives none to an agent by itself", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.tanimlar = [ajan("Belgeci")];
    await ac(cekirdek);
    await rollereGec();

    for (const ad of ["Planlayıcı", "Uygulayıcı", "İnceleyici", "Belgeci"]) {
      expect(dugme(`Ekle: ${ad}`)).toBeTruthy();
    }
    await userEvent.click(dugme("Ekle: İnceleyici"));

    await waitFor(() => expect(cekirdek.roller).toHaveLength(1));
    expect(cekirdek.roller[0]).toMatchObject({ name: "İnceleyici", limit: YENI_AJAN_YETKISI });
    expect(cekirdek.tanimlar[0]?.role_id).toBeNull();
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Ekle:/ })).toBeNull());
  });

  it("shows what is in effect as the core says it, and why", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.roller = [rol("İnceleyici", { ...BUTUN_YETKILER, write_files: false })];
    cekirdek.tanimlar = [
      ajan("Bir", {
        permissions: { ...BUTUN_YETKILER, run_commands: false },
        role_id: "İnceleyici",
      }),
    ];
    await ac(cekirdek);
    await rollereGec();

    const satir = (ad: string) =>
      [...screen.getByRole("row", { name: new RegExp(`^${ad}`) }).querySelectorAll("td")].map(
        (hucre) => hucre.textContent,
      );
    expect(satir("Dosya okuma")).toEqual(["açık", "", "açık"]);
    expect(satir("Dosya yazma")).toEqual(["açık", "", "kapalırol daralttı"]);
    expect(satir("Kabuk komutu")).toEqual(["kapalı", "", "kapalıajanda kapalı; rol açamaz"]);

    await userEvent.click(anahtar("Rol sınırı: Web"));
    await waitFor(() => expect(satir("Web")).toEqual(["açık", "", "kapalırol daralttı"]));
  });

  it("names every agent a deleted role lets do more, and takes it from them first", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.roller = [rol("İnceleyici", YENI_AJAN_YETKISI)];
    cekirdek.tanimlar = [
      ajan("Bir", { role_id: "İnceleyici" }),
      ajan("Okur", { permissions: YENI_AJAN_YETKISI, role_id: "İnceleyici" }),
    ];
    await ac(cekirdek);
    await rollereGec();

    await userEvent.click(dugme("Sil"));
    const pencere = screen.getByRole("dialog", { name: '"İnceleyici" rolü silinsin mi?' });
    expect(within(pencere).getAllByRole("listitem")).toHaveLength(1);
    expect(within(pencere).getByRole("listitem").textContent).toBe(
      "BirDosya yazma, Kabuk komutu, Web",
    );
    await userEvent.click(within(pencere).getByRole("button", { name: "Sil" }));

    await waitFor(() => expect(cekirdek.roller).toEqual([]));
    expect(cekirdek.tanimlar.map(({ role_id }) => role_id)).toEqual([null, null]);
    expect(cekirdek.yazilanlar.map(({ method }) => method)).toEqual([
      "set_agent_definitions",
      "set_agent_roles",
    ]);
  });

  it("asks when an agent leaves the role and not when it gets it", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.roller = [rol("İnceleyici", YENI_AJAN_YETKISI)];
    cekirdek.tanimlar = [ajan("Bir")];
    await ac(cekirdek);
    await rollereGec();
    const alanlar = () => within(screen.getByRole("group", { name: "Bu rolü alan ajanlar" }));

    await userEvent.click(alanlar().getByText("Bir"));
    await waitFor(() => expect(cekirdek.tanimlar[0]?.role_id).toBe("İnceleyici"));
    await waitFor(() =>
      expect(alanlar().getByText("Bir").getAttribute("aria-pressed")).toBe("true"),
    );
    await userEvent.click(alanlar().getByText("Bir"));

    expect(screen.getByRole("dialog", { name: "Ajan rolsüz kalsın mı?" })).toBeTruthy();
    expect(cekirdek.tanimlar[0]?.role_id).toBe("İnceleyici");
  });
});

describe("whom a role asks when it is stuck", () => {
  const roller = [
    rol("Uygulayıcı", BUTUN_YETKILER, "İnceleyici"),
    rol("İnceleyici", BUTUN_YETKILER, "Planlayıcı"),
    rol("Planlayıcı", BUTUN_YETKILER),
  ];
  const [uygulayici, inceleyici, planlayici] = roller as [AgentRole, AgentRole, AgentRole];

  it("follows the chain, and offers nobody whose question would come back", () => {
    const adlar = (liste: AgentRole[]) => liste.map(({ id }) => id);

    expect(adlar(sormaZinciri(uygulayici, roller))).toEqual(["İnceleyici", "Planlayıcı"]);
    expect(adlar(sorulabilenler(uygulayici, roller))).toEqual(["İnceleyici", "Planlayıcı"]);
    expect(adlar(sorulabilenler(inceleyici, roller))).toEqual(["Planlayıcı"]);
    expect(adlar(sorulabilenler(planlayici, roller))).toEqual([]);
  });

  it("is chosen by a click, and the user is the last one asked", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.roller = [rol("Uygulayıcı", BUTUN_YETKILER), inceleyici, planlayici];
    await ac(cekirdek);
    await userEvent.click(dugme("Roller"));
    const alan = () => within(screen.getByRole("group", { name: "Takılınca kime sorar" }));
    expect(alan().getByText("Sana").getAttribute("aria-pressed")).toBe("true");

    await userEvent.click(alan().getByText("İnceleyici"));

    await waitFor(() => expect(cekirdek.roller[0]?.asks).toBe("İnceleyici"));
    await waitFor(() =>
      expect(document.querySelector(".ekp-zincir")?.textContent).toBe(
        "UygulayıcıİnceleyiciPlanlayıcıSana",
      ),
    );
  });

  it("is handed on when the role in between is deleted", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.roller = [inceleyici, uygulayici, planlayici];
    await ac(cekirdek);
    await userEvent.click(dugme("Roller"));

    await userEvent.click(dugme("Sil"));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sil" }));

    await waitFor(() => expect(cekirdek.roller).toHaveLength(2));
    expect(cekirdek.roller[0]).toMatchObject({ id: "Uygulayıcı", asks: "Planlayıcı" });
  });
});

it("works out what a change of role opens from both the agent and the new role", () => {
  const kapali = { definition_id: "a", permissions: HICBIRI, agents: [] };
  expect(acilacaklar(ajan("a"), kapali, null)).toEqual([...YETKILER]);
  expect(acilacaklar(ajan("a"), kapali, rol("r", YENI_AJAN_YETKISI))).toEqual(["read_files"]);
  expect(acilacaklar(ajan("a", { permissions: HICBIRI }), kapali, null)).toEqual([]);
  expect(acilacaklar(ajan("a"), { ...kapali, permissions: BUTUN_YETKILER }, null)).toEqual([]);
});

it("finds a name nobody has", () => {
  const alinmis = [{ name: "Rol" }, { name: "Rol 2" }];
  expect(bosAd("Rol", alinmis)).toBe("Rol 3");
  expect(bosAd("Başka", alinmis)).toBe("Başka");
});

it.each(DILLER)("speaks %s on both pages", async (dil) => {
  const cekirdek = new SahteCekirdek();
  cekirdek.tanimlar = [...ORNEK_EKIP.tanimlar];
  cekirdek.roller = [...ORNEK_EKIP.roller];
  cekirdek.kurallar = [...ORNEK_EKIP.kurallar];
  const { container } = render(
    <DilBaglami value={dil}>
      <CanliEkip cekirdek={cekirdek} />
    </DilBaglami>,
  );
  await waitFor(() => expect(container.querySelector(".ekp-sag")).toBeTruthy());
  const ajanlar = container.textContent ?? "";
  await userEvent.click(container.querySelectorAll(".ekp-arac .seg button")[1] as HTMLElement);
  const roller = container.textContent ?? "";

  expect(roller).not.toBe(ajanlar);
  expect(`${ajanlar}${roller}`).not.toMatch(/undefined|\[object|NaN/);
});
