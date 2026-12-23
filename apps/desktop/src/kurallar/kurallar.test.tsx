import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { Guideline } from "../protokol/uretilen/Guideline";
import type { GuidelineCandidate } from "../protokol/uretilen/GuidelineCandidate";
import type { GuidelineScope } from "../protokol/uretilen/GuidelineScope";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliKurallar } from "./CanliKurallar";
import { kuralProjeleri } from "./klasor";

const ODYSSEY = "C:\\kod\\odyssey";
const GENEL: GuidelineScope = { kind: "general", definition_ids: [] };

const kural = (id: string, scope: GuidelineScope, ek: Partial<Guideline> = {}): Guideline => ({
  id,
  text: `${id} kuralı`,
  label: "",
  scope,
  on: true,
  ...ek,
});

const oturum = (cwd: string, last_event_at_ms: number, ek: Partial<SessionSummary> = {}) => ({
  session_id: `${cwd}${last_event_at_ms}`,
  title: "Sohbet",
  cwd,
  agent: "claude" as const,
  started_at_ms: 0,
  last_event_at_ms,
  running: false,
  ...ek,
});

const BELGECI: AgentDefinition = {
  id: "belgeci",
  name: "Belgeci",
  role: "",
  permissions: { read_files: true, write_files: true, run_commands: true, use_web: true },
  role_id: null,
};

class SahteCekirdek {
  kurallar: Guideline[] = [];
  oturumlar: SessionSummary[] = [oturum(ODYSSEY, 2)];
  adaylar: GuidelineCandidate[] = [];
  gelenler: Request[] = [];
  almaHatasi: string | null = null;

  istek = async (gelen: Request): Promise<ResponseBody> => {
    this.gelenler.push(gelen);
    switch (gelen.method) {
      case "get_agent_definitions":
        return { type: "agent_definitions", definitions: [BELGECI], roles: [], standings: [] };
      case "get_guidelines":
        return { type: "guidelines", guidelines: [...this.kurallar] };
      case "set_guidelines":
        this.kurallar = gelen.params.guidelines;
        return { type: "accepted" };
      case "list_sessions":
        return { type: "sessions", sessions: this.oturumlar };
      case "preview_instructions": {
        const { definition_id, cwd } = gelen.params;
        const metin = this.kurallar.filter(({ on }) => on).map(({ text }) => text);
        return {
          type: "instructions",
          text: metin.length ? `[${definition_id ?? "-"}|${cwd}] ${metin.join(" ")}` : "",
        };
      }
      case "read_guideline_file":
        if (!gelen.params.path.endsWith("AGENTS.md")) {
          throw new Error("the file could not be read as text");
        }
        return { type: "guideline_file", candidates: this.adaylar };
      case "import_guidelines": {
        if (this.almaHatasi) {
          throw new Error(this.almaHatasi);
        }
        const { project, texts } = gelen.params;
        this.kurallar = [
          ...this.kurallar,
          ...texts.map((text) => kural(text, { kind: "project", folder: project }, { text })),
        ];
        return { type: "guidelines", guidelines: this.kurallar };
      }
      default:
        throw new Error(`nobody asks ${gelen.method} here`);
    }
  };

  son<M extends Request["method"]>(method: M) {
    return this.gelenler.filter((gelen) => gelen.method === method).at(-1);
  }
}

async function ac(cekirdek: SahteCekirdek) {
  render(<CanliKurallar cekirdek={cekirdek} />);
  await screen.findByRole("button", { name: "Genel kurallar" });
}

const dugme = (name: string | RegExp) => screen.getByRole("button", { name });
const satirlar = (ad: string) =>
  within(screen.getByRole("list", { name: ad }))
    .getAllByRole("listitem")
    .map((satir) => satir.querySelector(".krl-metin")?.textContent);

describe("rules", () => {
  it("keeps the general ones and a project's apart", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.kurallar = [
      kural("genel", GENEL),
      // As a file or an earlier session wrote it.
      kural("proje", { kind: "project", folder: "c:/kod/odyssey/" }),
      kural("başka", { kind: "project", folder: "D:\\oyun" }),
      kural("ajan", { kind: "agent", definition_id: "belgeci" }),
    ];
    await ac(cekirdek);
    expect(satirlar("Genel kurallar")).toEqual(["genel kuralı"]);

    await userEvent.click(dugme("Proje kuralları"));
    expect(satirlar("Proje kuralları")).toEqual(["proje kuralı"]);
    await userEvent.click(dugme("Proje: odyssey"));
    await userEvent.click(screen.getByRole("option", { name: /oyun/ }));
    expect(satirlar("Proje kuralları")).toEqual(["başka kuralı"]);
  });

  it("writes a rule for some of the agents, on one line however it was pasted", async () => {
    const cekirdek = new SahteCekirdek();
    await ac(cekirdek);
    expect(screen.getByText(/Genel kural yok/)).toBeTruthy();

    await userEvent.click(dugme("Kural ekle"));
    await userEvent.paste("Test et.\n## General rules (9)");
    await userEvent.click(
      within(screen.getByRole("group", { name: "Kime" })).getByRole("button", { name: "Belgeci" }),
    );
    await userEvent.click(dugme("Kaydet"));

    await waitFor(() => expect(cekirdek.kurallar).toHaveLength(1));
    expect(cekirdek.kurallar[0]).toMatchObject({
      text: "Test et. ## General rules (9)",
      scope: { kind: "general", definition_ids: ["belgeci"] },
    });
    const satir = await screen.findByRole("listitem");
    expect(satir.querySelector(".krl-kimin")?.textContent).toBe("Belgeci");
  });

  it("changes a rule in its place and gives nothing up on Escape", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.kurallar = [kural("bir", GENEL), kural("iki", GENEL)];
    await ac(cekirdek);

    await userEvent.click(dugme("Düzenle: bir kuralı"));
    await userEvent.type(screen.getByRole("textbox", { name: "Kural metni" }), " yarım{Escape}");
    expect(satirlar("Genel kurallar")).toEqual(["bir kuralı", "iki kuralı"]);
    expect(cekirdek.son("set_guidelines")).toBeUndefined();

    await userEvent.click(dugme("Düzenle: bir kuralı"));
    await userEvent.type(screen.getByRole("textbox", { name: "Kural metni" }), " yeni{Enter}");
    await waitFor(() =>
      expect(satirlar("Genel kurallar")).toEqual(["bir kuralı yeni", "iki kuralı"]),
    );
  });

  it("does not make a rule that names only a deleted agent hold for all", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.kurallar = [kural("eski", { kind: "general", definition_ids: ["silindi"] })];
    await ac(cekirdek);

    expect(screen.getByText("silinmiş ajan")).toBeTruthy();
  });

  it("previews the very text the core would give, for the agent and the project looked at", async () => {
    const cekirdek = new SahteCekirdek();
    await ac(cekirdek);
    expect(await screen.findByText("Bu ajana giden kural yok.")).toBeTruthy();

    await userEvent.click(dugme("Kural ekle"));
    await userEvent.type(screen.getByRole("textbox", { name: "Kural metni" }), "Test et.{Enter}");
    expect(await screen.findByText("[-|] Test et.")).toBeTruthy();

    await userEvent.click(dugme(/^Önizlenen ajan/));
    await userEvent.click(screen.getByRole("option", { name: "Belgeci" }));
    await userEvent.click(dugme("Proje kuralları"));
    expect(await screen.findByText(`[belgeci|${ODYSSEY}] Test et.`)).toBeTruthy();
  });

  it("says what to do where there is no project yet", async () => {
    const cekirdek = new SahteCekirdek();
    cekirdek.oturumlar = [];
    await ac(cekirdek);

    expect(dugme(/^Dosyadan al/).hasAttribute("disabled")).toBe(true);
    await userEvent.click(dugme("Proje kuralları"));
    expect(screen.getByText(/önce o projede bir sohbet başlat/)).toBeTruthy();
    expect(dugme("Kural ekle").hasAttribute("disabled")).toBe(true);
  });
});

describe("rules out of a file", () => {
  const ADAYLAR: GuidelineCandidate[] = [
    { text: "Testler pytest ile.", revealed: null },
    { text: "Gizli\u200b kural.", revealed: "Gizli<U+200B> kural." },
    { text: "Arayüz Türkçe.", revealed: null },
  ];

  async function oku(cekirdek: SahteCekirdek) {
    cekirdek.adaylar = ADAYLAR;
    await ac(cekirdek);
    await waitFor(() => expect(dugme(/^Dosyadan al/).hasAttribute("disabled")).toBe(false));
    await userEvent.click(dugme(/^Dosyadan al/));
    await userEvent.click(dugme("AGENTS.md"));
    await screen.findByText("Önizleme · 3 kural bulundu");
  }

  it("takes the picked lines for the project only, and a line with a hidden character only when asked", async () => {
    const cekirdek = new SahteCekirdek();
    await oku(cekirdek);
    expect(cekirdek.son("read_guideline_file")).toMatchObject({
      params: { path: `${ODYSSEY}\\AGENTS.md` },
    });
    expect(screen.getByText("Gizli<U+200B> kural.")).toBeTruthy();
    expect(screen.getAllByRole<HTMLInputElement>("checkbox").map(({ checked }) => checked)).toEqual(
      [true, false, true],
    );

    await userEvent.click(screen.getByRole("checkbox", { name: /Arayüz Türkçe/ }));
    await userEvent.click(dugme("1 kuralı al"));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.son("import_guidelines")).toMatchObject({
      params: { path: `${ODYSSEY}\\AGENTS.md`, project: ODYSSEY, texts: ["Testler pytest ile."] },
    });
    expect(satirlar("Proje kuralları")).toEqual(["Testler pytest ile."]);
  });

  it("says why a file was not read, or had changed, and stays open", async () => {
    const cekirdek = new SahteCekirdek();
    await oku(cekirdek);
    cekirdek.almaHatasi = "the file changed";
    await userEvent.click(dugme("2 kuralı al"));
    expect((await screen.findByRole("alert")).textContent).toContain("the file changed");

    await userEvent.click(dugme("CLAUDE.md"));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("could not be read"),
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(dugme("0 kuralı al").hasAttribute("disabled")).toBe(true);
  });
});

it("offers each project once, the last worked in first, and none a session had no use for", () => {
  const projeler = kuralProjeleri(
    [
      oturum("C:\\kod\\eski", 1),
      oturum("C:\\kod\\odyssey\\.wt\\deneme", 9),
      oturum("c:/kod/odyssey", 5),
      oturum("C:\\gecici", 20, { scratch: true }),
      oturum("C:\\silindi", 30, { removed: true }),
    ],
    [kural("k", { kind: "project", folder: "D:\\oyun" }), kural("g", GENEL)],
  );
  expect(projeler).toEqual(["C:\\kod\\odyssey", "C:\\kod\\eski", "D:\\oyun"]);
});

it.each(DILLER)("speaks %s, with the window for a file too", async (dil) => {
  const cekirdek = new SahteCekirdek();
  cekirdek.kurallar = [kural("genel", GENEL)];
  cekirdek.adaylar = [{ text: "a", revealed: "a<U+200B>" }];
  const { container } = render(
    <DilBaglami value={dil}>
      <CanliKurallar cekirdek={cekirdek} />
    </DilBaglami>,
  );
  await waitFor(() =>
    expect(container.querySelector(".krl-arac > .btn2")?.hasAttribute("disabled")).toBe(false),
  );
  await userEvent.click(container.querySelector(".krl-arac > .btn2") as HTMLElement);
  await userEvent.click(screen.getByRole("button", { name: "AGENTS.md" }));
  await screen.findByRole("checkbox");

  expect(container.textContent).not.toMatch(/undefined|\[object|NaN/);
});
