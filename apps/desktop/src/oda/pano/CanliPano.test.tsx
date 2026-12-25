import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BaglantiKoptu, IstekHatasi } from "../../protokol/istemci";
import type { AgentDefinition } from "../../protokol/uretilen/AgentDefinition";
import type { AgentReport } from "../../protokol/uretilen/AgentReport";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import type { BoardLane } from "../../protokol/uretilen/BoardLane";
import type { BoardReply } from "../../protokol/uretilen/BoardReply";
import type { BoardRequest } from "../../protokol/uretilen/BoardRequest";
import type { CardStartPlan } from "../../protokol/uretilen/CardStartPlan";
import type { Request } from "../../protokol/uretilen/Request";
import type { ResponseBody } from "../../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../../protokol/uretilen/SessionSummary";
import { ORNEK_CEKIRDEK } from "../../sorulanModel/ornekModeller";
import type { OdaAjani } from "../odaDurumu";
import { CanliPano } from "./CanliPano";

const KLASOR = "C:/kod/odyssey";

const kart = (
  id: string,
  lane: BoardLane,
  title: string,
  ek: Partial<BoardCard> = {},
): BoardCard => ({
  id,
  lane,
  title,
  details: "",
  label: "",
  session_id: null,
  worker: null,
  branch: null,
  ...ek,
});

const UC_KART = [
  kart("a", "todo", "Arama kutusu", { details: "Başlığa göre süzsün." }),
  kart("b", "todo", "Örnek veri"),
  kart("c", "running", "Sürüm notu", {
    session_id: "s-1",
    worker: "Belgeci",
    branch: "phoenix/surum-notu",
  }),
];

const PLAN: CardStartPlan = {
  branch: "phoenix/arama-kutusu",
  base: "main",
  folder: "C:/kod/odyssey-wt/arama-kutusu",
  problem: null,
  access: { commands: "asked", files: "worktree_unasked", allow_rules: false },
};

const HAZIR = (agent: AgentReport["agent"]): AgentReport => ({
  agent,
  state: { status: "ready" },
  version: null,
});

const tanim = (name: string): AgentDefinition => ({
  id: `t-${name}`,
  name,
  role: "",
  permissions: { read_files: true, write_files: true, run_commands: true, use_web: false },
  role_id: null,
});

interface Ayar {
  kartlar?: BoardCard[];
  /** Answers instead of the board below; `undefined` leaves the request to it. */
  cevap?: (istek: BoardRequest) => BoardReply | Promise<BoardReply> | undefined;
  raporlar?: AgentReport[];
  tanimlar?: AgentDefinition[];
}

/** A core that keeps the cards the way the real one does. */
function sahteCekirdek({ kartlar = UC_KART, cevap, raporlar, tanimlar = [] }: Ayar = {}) {
  let pano = [...kartlar];
  const istekler: BoardRequest[] = [];
  const yanitla = (istek: BoardRequest): BoardReply => {
    switch (istek.kind) {
      case "add":
        pano.push(kart(`yeni-${pano.length}`, istek.lane, istek.draft.title, istek.draft));
        break;
      case "edit":
        pano = pano.map((aday) => (aday.id === istek.id ? { ...aday, ...istek.draft } : aday));
        break;
      case "remove":
        pano = pano.filter((aday) => aday.id !== istek.id);
        break;
      case "move": {
        const tasinan = pano.find((aday) => aday.id === istek.id);
        pano = pano.filter((aday) => aday.id !== istek.id);
        const yer = pano.findIndex((aday) => aday.id === istek.before);
        if (tasinan) {
          pano.splice(yer < 0 ? pano.length : yer, 0, { ...tasinan, lane: istek.lane });
        }
        break;
      }
      case "prepare_start":
        return { kind: "start_plan", plan: { ...PLAN, branch: istek.branch ?? PLAN.branch } };
      case "start":
        pano = pano.map((aday) =>
          aday.id === istek.id
            ? { ...aday, lane: "running", session_id: "s-9", branch: istek.branch }
            : aday,
        );
        return { kind: "started", session_id: "s-9", cards: [...pano] };
    }
    return { kind: "cards", cards: [...pano] };
  };
  const istek = async (gelen: Request): Promise<ResponseBody> => {
    if (gelen.method === "agent_status") {
      return { type: "agent_status", agents: raporlar ?? [HAZIR("claude"), HAZIR("codex")] };
    }
    if (gelen.method === "get_agent_definitions") {
      return { type: "agent_definitions", definitions: tanimlar, roles: [], standings: [] };
    }
    if (gelen.method === "list_models") {
      return ORNEK_CEKIRDEK.istek(gelen);
    }
    if (gelen.method !== "board") {
      throw new Error(`nobody asks ${gelen.method} here`);
    }
    const { request } = gelen.params;
    istekler.push(request);
    return { type: "board", reply: (await cevap?.(request)) ?? yanitla(request) };
  };
  return { cekirdek: { istek } as Parameters<typeof CanliPano>[0]["cekirdek"], istekler };
}

const ozet = { session_id: "s-1", agent: "codex", running: false } as SessionSummary;

function panoyuAc(ayar: Ayar = {}, ek: Partial<Parameters<typeof CanliPano>[0]> = {}) {
  const { cekirdek, istekler } = sahteCekirdek(ayar);
  const onListeyiYenile = vi.fn(async () => {});
  const onOturumuAc = vi.fn();
  const ciz = (fark: Partial<Parameters<typeof CanliPano>[0]> = {}) => (
    <CanliPano
      cekirdek={cekirdek}
      klasor={KLASOR}
      proje="odyssey"
      calisanlar={[]}
      oturumlar={[ozet]}
      onListeyiYenile={onListeyiYenile}
      onOturumuAc={onOturumuAc}
      {...ek}
      {...fark}
    />
  );
  const { rerender } = render(ciz());
  return {
    istekler,
    onListeyiYenile,
    onOturumuAc,
    guncelle: (fark: Partial<Parameters<typeof CanliPano>[0]>) => rerender(ciz(fark)),
  };
}

const dugme = (ad: string) => screen.getByRole<HTMLButtonElement>("button", { name: ad });
const serit = (ad: string) => within(screen.getByRole("region", { name: ad }));
const duyuru = () => screen.getAllByRole("status").map((oge) => oge.textContent);
const son = (istekler: BoardRequest[]) => istekler[istekler.length - 1];
const menudenSec = async (kartAdi: string, oge: string) => {
  await userEvent.click(dugme(`Kart işlemleri: ${kartAdi}`));
  await userEvent.click(screen.getByRole("menuitem", { name: oge }));
};
const paneliAc = async (kartAdi = "Arama kutusu") => {
  await userEvent.click(await screen.findByRole("button", { name: kartAdi }));
  await userEvent.click(dugme("Ajan başlat"));
};
const baslatDugmesi = () => dugme("Ajanı başlat");

describe("reading the board", () => {
  it("asks for the project's own cards and draws each in its lane", async () => {
    const { istekler } = panoyuAc();

    expect(await screen.findByRole("button", { name: "Arama kutusu" })).toBeTruthy();
    expect(istekler).toEqual([{ kind: "cards", folder: KLASOR }]);
    expect(serit("Yapılacak").getAllByRole("listitem")).toHaveLength(2);
    expect(serit("Sürüyor").getByText("phoenix/surum-notu")).toBeTruthy();
    expect(serit("Bitti").getByText("Bu şeritte kart yok.")).toBeTruthy();
    expect(screen.getByText("3 kart · 0 ajan çalışıyor")).toBeTruthy();
  });

  it("says what is missing without a project, and asks nothing", () => {
    const { istekler } = panoyuAc({}, { klasor: null, proje: null });

    expect(screen.getByText("Görev panosunu görmek için önce bir proje klasörü seç.")).toBeTruthy();
    expect(istekler).toEqual([]);
  });

  it("says that it could not be read, and reads it again on request", async () => {
    let kopuk = true;
    panoyuAc({
      cevap: () => {
        if (kopuk) {
          throw new BaglantiKoptu();
        }
        return undefined;
      },
    });

    expect((await screen.findByRole("alert")).textContent).toContain("Pano okunamadı.");
    kopuk = false;
    await userEvent.click(dugme("Yeniden dene"));
    expect(await screen.findByRole("button", { name: "Arama kutusu" })).toBeTruthy();
  });
});

describe("who works on a card", () => {
  it("follows the session while the board stands open", async () => {
    const calisan = { kimlik: "s-1", ajan: "codex", ad: "Belgeci", durum: "calisiyor" } as OdaAjani;
    const { guncelle, istekler } = panoyuAc();
    await screen.findByRole("button", { name: "Arama kutusu" });
    expect(serit("Sürüyor").getByText("Durmuş")).toBeTruthy();

    guncelle({ calisanlar: [calisan] });
    expect(serit("Sürüyor").getByText("Çalışıyor")).toBeTruthy();
    expect(screen.getByText("3 kart · 1 ajan çalışıyor")).toBeTruthy();

    guncelle({ calisanlar: [{ ...calisan, durum: "izin" }] });
    expect(serit("Sürüyor").getByText("Onay bekliyor")).toBeTruthy();
    // It waits for the user, which is not work; and no card was asked for again.
    expect(screen.getByText("3 kart · 0 ajan çalışıyor")).toBeTruthy();
    expect(istekler).toHaveLength(1);
  });

  it("opens the chat of a card, and offers no second agent while one works", async () => {
    const calisan = { kimlik: "s-1", ajan: "codex", ad: null, durum: "calisiyor" } as OdaAjani;
    const { onOturumuAc } = panoyuAc({}, { calisanlar: [calisan] });
    await screen.findByRole("button", { name: "Arama kutusu" });

    await userEvent.click(dugme("Kart işlemleri: Sürüm notu"));
    expect(screen.queryByRole("menuitem", { name: "Ajan başlat" })).toBeNull();
    await userEvent.click(screen.getByRole("menuitem", { name: "Sohbeti aç" }));
    expect(onOturumuAc).toHaveBeenCalledExactlyOnceWith("s-1");
  });
});

describe("writing cards", () => {
  it("adds one to the lane it was asked in, and Enter saves it", async () => {
    const { istekler } = panoyuAc();
    await screen.findByRole("button", { name: "Arama kutusu" });
    await userEvent.click(dugme("Kart ekle: İncelemede"));
    const pencere = within(screen.getByRole("dialog", { name: "Yeni kart" }));
    expect(pencere.getByRole<HTMLButtonElement>("button", { name: "Ekle" }).disabled).toBe(true);

    await userEvent.type(pencere.getByLabelText("Yapılacak iş"), "birinci{Enter}ikinci");
    await userEvent.type(pencere.getByLabelText("Etiket"), "arayüz");
    await userEvent.type(pencere.getByLabelText("Başlık"), "Yeni iş{Enter}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(son(istekler)).toEqual({
      kind: "add",
      folder: KLASOR,
      lane: "review",
      draft: { title: "Yeni iş", details: "birinci\nikinci", label: "arayüz" },
    });
    expect(serit("İncelemede").getByRole("button", { name: "Yeni iş" })).toBeTruthy();
    expect(duyuru()).toContain("Yeni iş: İncelemede şeridine eklendi.");
  });

  it("does not save a word that is still being put together", async () => {
    const { istekler } = panoyuAc();
    await screen.findByRole("button", { name: "Arama kutusu" });
    await userEvent.click(dugme("Kart ekle"));
    const baslik = screen.getByLabelText("Başlık");
    await userEvent.type(baslik, "かな");
    fireEvent.keyDown(baslik, { key: "Enter", isComposing: true });

    expect(istekler).toHaveLength(1);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("edits a card, and keeps what was written when the core refuses it", async () => {
    let red = true;
    const { istekler } = panoyuAc({
      cevap: (istek) =>
        istek.kind === "edit" && red ? { kind: "refused", refusal: "too_long" } : undefined,
    });
    await screen.findByRole("button", { name: "Arama kutusu" });
    await menudenSec("Arama kutusu", "Düzenle");
    const baslik = screen.getByLabelText<HTMLInputElement>("Başlık");
    expect(baslik.value).toBe("Arama kutusu");
    await userEvent.type(baslik, " 2");
    await userEvent.click(dugme("Kaydet"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Yazı çok uzun; kısaltman gerekiyor.",
    );
    expect(baslik.value).toBe("Arama kutusu 2");
    red = false;
    await userEvent.click(dugme("Kaydet"));
    expect(await screen.findByRole("button", { name: "Arama kutusu 2" })).toBeTruthy();
    expect(son(istekler)).toMatchObject({ kind: "edit", id: "a" });
  });
});

describe("moving cards", () => {
  it("goes with Ctrl and an arrow, says where it went, and keeps the focus on the card", async () => {
    const { istekler } = panoyuAc();
    const ilk = await screen.findByRole("button", { name: "Arama kutusu" });
    act(() => ilk.focus());
    await userEvent.keyboard("{Control>}{ArrowRight}{/Control}");

    await waitFor(() =>
      expect(serit("Sürüyor").getByRole("button", { name: "Arama kutusu" })).toBeTruthy(),
    );
    expect(son(istekler)).toEqual({ kind: "move", id: "a", lane: "running", before: "c" });
    await waitFor(() =>
      expect(duyuru()).toContain("Arama kutusu: Sürüyor şeridinde, 2 karttan 1. sırada."),
    );
    expect(document.activeElement).toBe(dugme("Arama kutusu"));
  });

  it("walks between the cards with the arrows alone, and asks nothing for it", async () => {
    const { istekler } = panoyuAc();
    const ilk = await screen.findByRole("button", { name: "Arama kutusu" });
    act(() => ilk.focus());
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(dugme("Örnek veri"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dugme("Sürüm notu"));
    expect(istekler).toHaveLength(1);
  });

  it("goes from the menu to any lane", async () => {
    const { istekler } = panoyuAc();
    await screen.findByRole("button", { name: "Arama kutusu" });
    await menudenSec("Örnek veri", "Taşı: Bitti");

    await waitFor(() =>
      expect(serit("Bitti").getByRole("button", { name: "Örnek veri" })).toBeTruthy(),
    );
    expect(son(istekler)).toEqual({ kind: "move", id: "b", lane: "done", before: null });
  });

  it("is dragged with the mouse to another lane; a click alone moves nothing", async () => {
    const { istekler } = panoyuAc();
    const tutulan = await screen.findByRole("button", { name: "Örnek veri" });
    await userEvent.click(tutulan);
    expect(istekler).toHaveLength(1);

    const bitti = screen.getByRole("region", { name: "Bitti" });
    fireEvent.pointerDown(tutulan, { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(bitti, { clientX: 90, clientY: 0 });
    expect(bitti.className).toContain("ustunde");
    fireEvent.pointerUp(bitti, { clientX: 90, clientY: 0 });

    await waitFor(() =>
      expect(son(istekler)).toEqual({ kind: "move", id: "b", lane: "done", before: null }),
    );
  });

  it("says why a card stayed where it was", async () => {
    panoyuAc({
      cevap: (istek) => {
        if (istek.kind === "move") {
          throw new BaglantiKoptu();
        }
        return undefined;
      },
    });
    await screen.findByRole("button", { name: "Arama kutusu" });
    await menudenSec("Arama kutusu", "Taşı: Bitti");

    expect((await screen.findByRole("alert")).textContent).toBe("Olmadı. Birazdan yeniden dene.");
    expect(serit("Yapılacak").getByRole("button", { name: "Arama kutusu" })).toBeTruthy();
  });
});

describe("deleting a card", () => {
  it("says that the worktree, the branch and the agent stay, then removes only the card", async () => {
    const calisan = { kimlik: "s-1", ajan: "codex", ad: "Belgeci", durum: "calisiyor" } as OdaAjani;
    const { istekler } = panoyuAc({}, { calisanlar: [calisan] });
    await screen.findByRole("button", { name: "Arama kutusu" });
    await menudenSec("Sürüm notu", "Sil");
    const pencere = screen.getByRole("dialog", { name: "Kart silinsin mi?" });
    expect(pencere.textContent).toContain("Worktree ve phoenix/surum-notu dalı yerinde kalır");
    expect(pencere.textContent).toContain("Belgeci çalışmayı sürdürür");
    // The safe choice is the one Enter would take.
    expect(document.activeElement).toBe(within(pencere).getByRole("button", { name: "İptal" }));
    expect(istekler).toHaveLength(1);

    await userEvent.click(within(pencere).getByRole("button", { name: "Sil" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(istekler.slice(1)).toEqual([{ kind: "remove", id: "c" }]);
    expect(screen.queryByRole("button", { name: "Sürüm notu" })).toBeNull();
    expect(duyuru()).toContain("Sürüm notu: kart silindi.");
  });

  it("promises nothing about a branch the card never had", async () => {
    panoyuAc();
    await screen.findByRole("button", { name: "Arama kutusu" });
    await menudenSec("Arama kutusu", "Sil");

    const pencere = screen.getByRole("dialog");
    expect(pencere.textContent).not.toContain("Worktree");
    expect(pencere.textContent).toContain("Bu geri alınamaz.");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("starting an agent from a card", () => {
  it("shows what goes to whom and where, and starts exactly that", async () => {
    const { istekler, onListeyiYenile } = panoyuAc({
      tanimlar: [tanim("Uygulayıcı"), tanim("Planlayıcı")],
    });
    await paneliAc();
    const panel = within(screen.getByRole("region", { name: "Karttan ajan başlat" }));
    await panel.findByRole("button", { name: "Uygulayıcı · Claude" });
    expect(panel.getByText("Başlığa göre süzsün.")).toBeTruthy();
    await userEvent.click(panel.getByRole("button", { name: "Planlayıcı" }));
    await userEvent.click(panel.getByRole("button", { name: "Codex" }));
    await waitFor(() => expect(baslatDugmesi().disabled).toBe(false));
    expect(panel.getByText("C:/kod/odyssey-wt/arama-kutusu")).toBeTruthy();
    await waitFor(() =>
      expect(son(istekler)).toEqual({
        kind: "prepare_start",
        id: "a",
        agent: "codex",
        definition_id: "t-Planlayıcı",
        branch: null,
      }),
    );
    // Nothing starts by looking.
    expect(istekler.some((istek) => istek.kind === "start")).toBe(false);

    await userEvent.click(baslatDugmesi());
    await waitFor(() => expect(onListeyiYenile).toHaveBeenCalledOnce());
    expect(son(istekler)).toEqual({
      kind: "start",
      id: "a",
      agent: "codex",
      definition_id: "t-Planlayıcı",
      branch: "phoenix/arama-kutusu",
    });
    expect(serit("Sürüyor").getByRole("button", { name: "Arama kutusu" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Karttan ajan başlat" })).toBeNull();
    expect(duyuru()).toContain("Arama kutusu: ajan başlatıldı.");
  });

  it("starts with the AI and model the user's agent was given, or the one picked here", async () => {
    const modelli: AgentDefinition = {
      ...tanim("Uygulayıcı"),
      runs_on: { agent: "codex", model: "gpt-6-mini" },
    };
    const { istekler } = panoyuAc({ tanimlar: [modelli] });
    await paneliAc();
    const panel = within(screen.getByRole("region", { name: "Karttan ajan başlat" }));
    await panel.findByRole("button", { name: "Uygulayıcı · Codex" });
    await panel.findByRole("button", { name: "Model: GPT-6 mini" });

    await userEvent.click(panel.getByRole("button", { name: "Claude" }));
    await userEvent.click(await panel.findByRole("button", { name: "Model: Ajanın varsayılanı" }));
    await userEvent.click(await panel.findByRole("option", { name: "Opus 5.6" }));
    await waitFor(() => expect(baslatDugmesi().disabled).toBe(false));
    await userEvent.click(baslatDugmesi());

    await waitFor(() =>
      expect(son(istekler)).toMatchObject({ kind: "start", agent: "claude", model: "opus-5.6" }),
    );
  });

  it("shows the user's agents by their characters, and one without by its letter", async () => {
    panoyuAc({ tanimlar: [{ ...tanim("Uygulayıcı"), character: "limon" }, tanim("Belgeci")] });
    await paneliAc();
    const panel = within(screen.getByRole("region", { name: "Karttan ajan başlat" }));

    const uygulayici = await panel.findByRole("button", { name: /^Uygulayıcı/ });
    expect(uygulayici.querySelector("[data-karakter=limon]")).toBeTruthy();
    const belgeci = panel.getByRole("button", { name: "Belgeci" });
    expect(belgeci.querySelector("[data-karakter]")).toBeNull();
    expect(belgeci.querySelector(".av")?.textContent).toBe("B");
  });

  it("writes the permissions the core gives, not a fixed sentence", async () => {
    panoyuAc({
      cevap: (istek) =>
        istek.kind === "prepare_start"
          ? {
              kind: "start_plan",
              plan: {
                ...PLAN,
                access:
                  istek.agent === "codex"
                    ? { commands: "unasked", files: "everywhere_unasked", allow_rules: true }
                    : { commands: "asked", files: "asked", allow_rules: true },
              },
            }
          : undefined,
    });
    await paneliAc();
    expect(
      await screen.findByText("İzin: her seferinde sor · her komut izin kartından geçer"),
    ).toBeTruthy();
    expect(screen.getByText("Her dosya değişikliği izin kartından geçer")).toBeTruthy();
    expect(screen.getByText("İzin verdiğin komut kuralları sorulmadan geçer")).toBeTruthy();

    await userEvent.click(dugme("Codex"));
    expect(await screen.findByText("İzin: komutlar sorulmadan çalışır")).toBeTruthy();
    expect(screen.getByText("Bilgisayardaki dosyaları sormadan değiştirebilir")).toBeTruthy();
    // Where nothing is asked, a rule about not asking says nothing.
    expect(screen.queryByText("İzin verdiğin komut kuralları sorulmadan geçer")).toBeNull();
  });

  it("does not start on a branch that is taken, and does once another name is written", async () => {
    const { istekler } = panoyuAc({
      cevap: (istek) =>
        istek.kind === "prepare_start"
          ? {
              kind: "start_plan",
              plan: {
                ...PLAN,
                branch: istek.branch ?? PLAN.branch,
                problem: istek.branch === "main" ? "branch_taken" : null,
              },
            }
          : undefined,
    });
    await paneliAc();
    await waitFor(() => expect(baslatDugmesi().disabled).toBe(false));
    const dal = screen.getByLabelText("Yeni dalın adı");
    await userEvent.clear(dal);
    await userEvent.type(dal, "main");
    // Until git was asked about this very name, nothing can be started with it.
    expect(baslatDugmesi().disabled).toBe(true);
    expect((await screen.findByRole("alert")).textContent).toContain("bir dal zaten var");
    await userEvent.keyboard("{Enter}");
    expect(istekler.some((istek) => istek.kind === "start")).toBe(false);

    await userEvent.type(dal, "-2");
    await waitFor(() => expect(baslatDugmesi().disabled).toBe(false));
    await userEvent.click(baslatDugmesi());
    await waitFor(() => expect(son(istekler)).toMatchObject({ kind: "start", branch: "main-2" }));
  });

  it("says what the core refused, and leaves the panel to try again", async () => {
    panoyuAc({
      cevap: (istek) => {
        if (istek.kind === "start") {
          throw new IstekHatasi({ code: "locked_by_policy", message: "locked", agent_state: null });
        }
        return undefined;
      },
    });
    await paneliAc();
    await waitFor(() => expect(baslatDugmesi().disabled).toBe(false));
    await userEvent.click(baslatDugmesi());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Bu bilgisayarın politika dosyası buna izin vermiyor.",
    );
    expect(baslatDugmesi().disabled).toBe(false);
    expect(serit("Yapılacak").getByRole("button", { name: "Arama kutusu" })).toBeTruthy();
  });

  it("offers neither a program that cannot run nor a local model", async () => {
    panoyuAc({
      raporlar: [
        HAZIR("local"),
        { agent: "claude", state: { status: "cli_missing" }, version: null },
        HAZIR("codex"),
      ],
    });
    await paneliAc();
    expect(
      (await screen.findByRole("button", { name: "Codex" })).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(dugme("Claude").disabled).toBe(true);
    const programlar = within(screen.getByRole("group", { name: "Ajan" }));
    expect(programlar.getAllByRole("button").map((oge) => oge.textContent)).toEqual([
      "Claude",
      "Codex",
    ]);
  });

  it("explains itself where no agent can be started", async () => {
    const { istekler } = panoyuAc({ raporlar: [] });
    await paneliAc();

    expect(await screen.findByText(/Şu an başlatılabilecek bir ajan yok/)).toBeTruthy();
    expect(baslatDugmesi().disabled).toBe(true);
    expect(istekler).toHaveLength(1);
  });
});
