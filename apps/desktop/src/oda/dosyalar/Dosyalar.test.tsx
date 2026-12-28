import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ChangedFile } from "../../protokol/uretilen/ChangedFile";
import type { Event } from "../../protokol/uretilen/Event";
import type { FileDifference } from "../../protokol/uretilen/FileDifference";
import type { ProjectChanges } from "../../protokol/uretilen/ProjectChanges";
import type { Request } from "../../protokol/uretilen/Request";
import type { ResponseBody } from "../../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../../protokol/uretilen/SessionSummary";
import type { WorktreeInfo } from "../../protokol/uretilen/WorktreeInfo";
import type { WorktreeRemoval } from "../../protokol/uretilen/WorktreeRemoval";
import { CanliOda } from "../CanliOda";

const PROJE = "C:\\kod\\odyssey";
const WT_KONUM = `${PROJE}\\.wt\\konum`;
const WT_BELGE = `${PROJE}\\.wt\\belge`;
const SIMDI = new Date(2026, 11, 18, 15, 0);
const an = (dakika: number) => new Date(2026, 11, 18, 14, dakika, 7).getTime();

const dosya = (path: string, ek: Partial<ChangedFile> = {}): ChangedFile => ({
  path,
  old_path: null,
  kind: "modified",
  added: 1,
  removed: 1,
  binary: false,
  hidden: false,
  ...ek,
});
const degisiklikler = (root: string, files: ChangedFile[]): ProjectChanges => ({
  root,
  branch: "main",
  base: null,
  ahead: null,
  behind: null,
  files,
});
const worktree = (path: string, ek: Partial<WorktreeInfo> = {}): WorktreeInfo => ({
  path,
  branch: `phoenix/${path.split("\\").at(-1)}`,
  base: "main",
  changes: 0,
  ahead: 1,
  behind: 0,
  open_sessions: [],
  ...ek,
});

/** The folders as git would describe them. */
class SahteCekirdek {
  readonly istekler: Request[] = [];
  klasorler: Record<string, ProjectChanges | null> = {
    [PROJE]: degisiklikler(PROJE, [dosya("app/ana.py")]),
  };
  farklar: Record<string, Partial<FileDifference> | null> = {};
  worktreeler: WorktreeInfo[] = [];
  sonuc: WorktreeRemoval | Error = { outcome: "removed" };
  olaylariTamamla = vi.fn(async () => {});

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "project_changes": {
        const { folder } = istek.params;
        const changes = this.klasorler[folder];
        if (changes === undefined) {
          throw new Error(`no such folder: ${folder}`);
        }
        return { type: "project_changes", changes };
      }
      case "file_difference": {
        const { folder, path } = istek.params;
        const fark = this.farklar[path];
        const file = this.klasorler[folder]?.files.find((aday) => aday.path === path);
        return {
          type: "file_difference",
          difference:
            fark === null || !file ? null : { file, truncated: false, hunks: [HUNK], ...fark },
        };
      }
      case "list_worktrees":
        return { type: "worktrees", worktrees: this.worktreeler };
      case "remove_worktree":
        if (this.sonuc instanceof Error) {
          throw this.sonuc;
        }
        if (this.sonuc.outcome === "removed") {
          this.worktreeler = this.worktreeler.filter(({ path }) => path !== istek.params.path);
          delete this.klasorler[istek.params.path];
        }
        return { type: "worktree_removal", removal: this.sonuc };
      default:
        return { type: "accepted" };
    }
  };

  sorulan(yontem: Request["method"]): unknown[] {
    return this.istekler.flatMap((istek) =>
      istek.method === yontem && "params" in istek ? [istek.params] : [],
    );
  }
}

const HUNK = {
  old_start: 1,
  old_count: 1,
  new_start: 1,
  new_count: 1,
  heading: "",
  lines: [
    { old_line: 1, new_line: null, kind: "removed" as const, text: "eski satır" },
    { old_line: null, new_line: 1, kind: "added" as const, text: "yeni satır" },
  ],
};

let seq = 0;
const olay = (kimlik: string, anMs: number, govde: Record<string, unknown>): Event => {
  seq += 1;
  return { seq, session_id: kimlik, at_ms: anMs, ...govde } as Event;
};
const basladi = (kimlik: string, agent: string, cwd: string) =>
  olay(kimlik, 0, { type: "session_started", agent, model: null, cwd });
const arac = (kimlik: string, anMs: number, tool: string, file_path: string) => {
  const tool_use_id = `t-${seq}`;
  return [
    olay(kimlik, anMs, { type: "tool_started", tool_use_id, tool, input: { file_path } }),
    olay(kimlik, anMs, { type: "tool_finished", tool_use_id, is_error: false, output: "" }),
  ];
};
const oturum = (kimlik: string, cwd: string, running = true): SessionSummary => ({
  session_id: kimlik,
  title: `iş ${kimlik}`,
  cwd,
  agent: "claude",
  started_at_ms: 0,
  last_event_at_ms: seq,
  running,
});

let cekirdek: SahteCekirdek;
let olaylar: Map<string, Event[]>;
let oturumlar: SessionSummary[];
let olaylariYaz: (yeni: Map<string, Event[]>) => void;
const onListeyiYenile = async () => {};
const simdi = () => SIMDI;

const onFarkiAc = vi.fn<(yol: string) => void>();

function Oda({ klasor, sohbetsiz }: { klasor: string | null; sohbetsiz?: boolean }) {
  const [canli, setCanli] = useState(olaylar);
  olaylariYaz = setCanli;
  return (
    <CanliOda
      cekirdek={cekirdek}
      proje="odyssey"
      klasor={klasor}
      oturumlar={oturumlar}
      olaylar={canli}
      onListeyiYenile={onListeyiYenile}
      onKapat={() => {}}
      onFarkiAc={sohbetsiz ? undefined : onFarkiAc}
      simdi={simdi}
    />
  );
}

async function sekmeyiAc(klasor: string | null = PROJE): Promise<void> {
  render(<Oda klasor={klasor} />);
  await userEvent.click(screen.getByRole("button", { name: "Dosyalar" }));
}

const bolge = (ad: string) => within(screen.getByRole("region", { name: ad }));
const dosyaDugmesi = (ad: RegExp) => screen.findByRole("button", { name: ad });

beforeEach(() => {
  cekirdek = new SahteCekirdek();
  olaylar = new Map();
  oturumlar = [];
});

describe("the files tab", () => {
  it("shows who changed a file, its difference and its history", async () => {
    oturumlar = [oturum("s-1", PROJE), oturum("s-2", PROJE)];
    olaylar = new Map([
      ["s-1", [basladi("s-1", "claude", PROJE), ...arac("s-1", an(51), "Read", "app/ana.py")]],
      [
        "s-2",
        [
          basladi("s-2", "codex", PROJE),
          ...arac("s-2", an(53), "Edit", "c:/KOD/odyssey/app/ana.py"),
        ],
      ],
    ]);
    await sekmeyiAc();

    const satir = await dosyaDugmesi(/^app\/ana\.py, değiştirildi, Codex$/);
    expect(satir.querySelector("[data-ajan=codex]")).not.toBeNull();
    expect(cekirdek.sorulan("file_difference")).toEqual([]);
    await userEvent.click(satir);

    expect(satir.getAttribute("aria-pressed")).toBe("true");
    const panel = bolge("ana.py");
    expect(await panel.findByText("yeni satır")).toBeTruthy();
    expect(panel.getByText("Codex · 14:53")).toBeTruthy();
    expect(panel.getAllByRole("listitem").map((iz) => iz.textContent)).toEqual([
      "14:53:07Codex düzenledi",
      "14:51:07Claude okudu",
    ]);
    // Shown by the design, but nothing reports them yet.
    expect(screen.queryByText("CI geçti")).toBeNull();
  });

  it("opens a file's difference in the chat, where it can be commented", async () => {
    onFarkiAc.mockReset();
    await sekmeyiAc();
    await userEvent.click(await dosyaDugmesi(/^app\/ana\.py/));

    await userEvent.click(bolge("ana.py").getByRole("button", { name: "Farkı aç" }));

    expect(onFarkiAc.mock.calls).toEqual([["app/ana.py"]]);
  });

  it("does not offer that for a folder the chat does not work in", async () => {
    cekirdek.worktreeler = [worktree(WT_BELGE)];
    cekirdek.klasorler[WT_BELGE] = degisiklikler(WT_BELGE, [dosya("app/ana.py")]);
    await sekmeyiAc();
    await userEvent.click(await screen.findByRole("button", { name: /^phoenix\/belge/ }));
    await userEvent.click(await dosyaDugmesi(/^app\/ana\.py/));

    expect(await bolge("ana.py").findByText("yeni satır")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Farkı aç" })).toBeNull();
  });

  it("does not offer it where no chat is open", async () => {
    render(<Oda klasor={PROJE} sohbetsiz />);
    await userEvent.click(screen.getByRole("button", { name: "Dosyalar" }));
    await userEvent.click(await dosyaDugmesi(/^app\/ana\.py/));

    expect(await bolge("ana.py").findByText("yeni satır")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Farkı aç" })).toBeNull();
  });

  it("draws a file as soon as an agent's tool has written it", async () => {
    oturumlar = [oturum("s-1", PROJE)];
    const kayit = [basladi("s-1", "claude", PROJE)];
    olaylar = new Map([["s-1", kayit]]);
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);

    cekirdek.klasorler[PROJE] = degisiklikler(PROJE, [dosya("yeni.py", { kind: "added" })]);
    const bas = performance.now();
    olaylariYaz(new Map([["s-1", [...kayit, ...arac("s-1", an(59), "Write", "yeni.py")]]]));

    await dosyaDugmesi(/^yeni\.py, eklendi, Claude$/);
    expect(performance.now() - bas).toBeLessThan(1_000);
  });

  it("only names a hidden file, and never asks for its difference", async () => {
    cekirdek.klasorler[PROJE] = degisiklikler(PROJE, [dosya(".env", { hidden: true })]);
    oturumlar = [oturum("s-1", PROJE)];
    olaylar = new Map([
      ["s-1", [basladi("s-1", "claude", PROJE), ...arac("s-1", an(51), "Write", ".env")]],
    ]);
    await sekmeyiAc();

    const satir = (await screen.findByText(".env")).closest("li") as HTMLElement;
    expect(satir.textContent).toBe(".envdeğişti");
    expect(within(satir).queryByRole("button")).toBeNull();
    await userEvent.click(within(satir).getByText(".env"));
    expect(cekirdek.sorulan("file_difference")).toEqual([]);
    expect(screen.getByText("Gizli dosyaların içeriği gösterilmez.")).toBeTruthy();
  });

  it.each<[string, Partial<ChangedFile>, Partial<FileDifference> | null, string]>([
    ["a binary file", { binary: true }, { hunks: [] }, "Bu dosya metin değil"],
    ["a very long difference", {}, { truncated: true }, "Fark çok uzun"],
    [
      "a renamed file",
      { kind: "renamed", old_path: "app/eski.py" },
      { hunks: [] },
      "Eski yeri: app/eski.py",
    ],
    ["an empty new file", { kind: "added" }, { hunks: [] }, "Gösterilecek satır farkı yok."],
    ["a file changed back meanwhile", {}, null, "Bu dosyada artık değişiklik yok."],
  ])("says what there is to say of %s", async (_, dosyasi, fark, metin) => {
    cekirdek.klasorler[PROJE] = degisiklikler(PROJE, [dosya("app/ana.py", dosyasi)]);
    cekirdek.farklar["app/ana.py"] = fark;
    await sekmeyiAc();
    await userEvent.click(await dosyaDugmesi(/^app\/ana\.py/));

    expect(await bolge("ana.py").findByText(new RegExp(metin))).toBeTruthy();
  });

  it("says why there are no files: no project, no repository, no changes, no answer", async () => {
    await sekmeyiAc(null);
    expect(screen.getByText(/önce bir proje klasörü seç/)).toBeTruthy();
  });

  it.each([
    ["no repository", null, /git deposu değil/],
    ["no changes", degisiklikler(PROJE, []), "Son commit'ten beri değişen dosya yok."],
    [
      "no changes in a worktree",
      { ...degisiklikler(PROJE, []), base: "main" },
      "main dalından ayrıldığından beri değişen dosya yok.",
    ],
  ])("says why there are no files: %s", async (_, cevap, metin) => {
    cekirdek.klasorler[PROJE] = cevap;
    await sekmeyiAc();
    expect(await screen.findByText(metin)).toBeTruthy();
    expect(screen.queryByText(/bir dosya seç/)).toBeNull();
  });

  it("says when the files could not be read", async () => {
    cekirdek.klasorler = {};
    await sekmeyiAc();
    expect(await screen.findByText(/Değişen dosyalar okunamadı/)).toBeTruthy();
  });

  it("keeps the files when a later reading fails, and says they may be old", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);
    cekirdek.klasorler = {};
    await act(() => vi.advanceTimersByTimeAsync(5_100));
    vi.useRealTimers();

    expect(screen.getByText("Son okuma başarısız oldu; görünenler eski olabilir.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^app\/ana\.py/ })).toBeTruthy();
  });

  it("draws only so many of a flood of files, and says so", async () => {
    const cok = Array.from({ length: 700 }, (_, sira) => dosya(`cikti/${sira}.txt`));
    cekirdek.klasorler[PROJE] = degisiklikler(PROJE, cok);
    await sekmeyiAc();

    expect(await screen.findByText("700 dosyanın ilk 500 tanesi gösteriliyor.")).toBeTruthy();
    expect(screen.getByText("700 dosya")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^cikti\// })).toHaveLength(500);
  });

  it("tells how far the branch is only as far as that is known", async () => {
    cekirdek.klasorler[PROJE] = {
      ...degisiklikler(PROJE, [dosya("a.py")]),
      branch: "konum",
      base: "main",
      ahead: 2,
    };
    await sekmeyiAc();
    expect(await screen.findByText("konum")).toBeTruthy();
    expect(screen.getByText("← main")).toBeTruthy();
    expect(screen.getByText("2 ileride")).toBeTruthy();
  });

  it("reads the records of the project's latest sessions, for the history", async () => {
    oturumlar = [
      oturum("s-1", WT_KONUM, false),
      oturum("s-2", "C:/kod/baska", false),
      oturum("s-3", PROJE, false),
    ];
    await sekmeyiAc();
    await waitFor(() =>
      expect(cekirdek.olaylariTamamla.mock.calls.flat().sort()).toEqual(["s-1", "s-3"]),
    );
  });
});

describe("the files card among the agents", () => {
  it("sums up the changes and opens the tab at the file pressed", async () => {
    cekirdek.klasorler[PROJE] = {
      ...degisiklikler(PROJE, [
        dosya("app/ana.py", { added: 9, removed: 2 }),
        dosya("b.py", { added: 34, removed: 2 }),
      ]),
      base: "main",
      ahead: 2,
      behind: 0,
    };
    cekirdek.worktreeler = [worktree(WT_KONUM)];
    render(<Oda klasor={PROJE} />);

    const kart = bolge("Dosyalar");
    expect(await kart.findByText("2 değişiklik · +43 −4")).toBeTruthy();
    expect(kart.getByText("2 commit önde · 0 geride · 1 worktree")).toBeTruthy();
    expect(kart.queryByText(/PR yok|CI geçti/)).toBeNull();
    await userEvent.click(kart.getByRole("button", { name: /^b\.py/ }));

    expect(screen.getByRole("button", { name: "Dosyalar" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(await bolge("b.py").findByText("yeni satır")).toBeTruthy();
  });
});

describe("the project's worktrees", () => {
  const liste = () => bolge("Worktree'ler");
  const kaldirDugmesi = (ad: string) =>
    liste().getByRole("button", { name: `Kaldır: phoenix/${ad}` }) as HTMLButtonElement;
  const pencere = () => within(screen.getByRole("dialog", { name: "Worktree kaldırılsın mı?" }));

  beforeEach(() => {
    cekirdek.worktreeler = [
      worktree(WT_KONUM, { open_sessions: ["s-1"] }),
      worktree(WT_BELGE, { changes: 2 }),
    ];
    cekirdek.klasorler[WT_KONUM] = degisiklikler(WT_KONUM, [dosya("konum.py")]);
    cekirdek.klasorler[WT_BELGE] = degisiklikler(WT_BELGE, [dosya("belge.md")]);
    oturumlar = [oturum("s-1", WT_KONUM), oturum("s-2", WT_BELGE, false)];
    olaylar = new Map([
      ["s-1", [basladi("s-1", "codex", WT_KONUM)]],
      [
        "s-2",
        [
          basladi("s-2", "claude", WT_BELGE),
          olay("s-2", 1, { type: "definition_chosen", definition_id: "b", name: "Belgeci" }),
        ],
      ],
    ]);
  });

  it("say who works where, and which folder is looked at", async () => {
    await sekmeyiAc(WT_KONUM);
    await dosyaDugmesi(/^konum\.py/);

    expect(liste().getByText("2 worktree · 1 oturum açık")).toBeTruthy();
    expect(liste().getByText("Worktree bir sandbox değildir.")).toBeTruthy();
    const satirlar = liste()
      .getAllByRole("listitem")
      .map((satir) => within(satir).getAllByRole("button")[0]);
    expect(satirlar.map((satir) => satir?.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
      "false",
    ]);
    expect(satirlar.map((satir) => satir?.textContent)).toEqual([
      "Proje klasörü—…/kod/odyssey",
      "phoenix/konumCodex…/odyssey/.wt/konumoturum açık",
      "phoenix/belgeBBelgeci…/odyssey/.wt/belgeaçık oturum yok",
    ]);
  });

  it("change the folder looked at when pressed, and back to the project's own", async () => {
    await sekmeyiAc(WT_KONUM);
    await userEvent.click(await dosyaDugmesi(/^konum\.py/));

    await userEvent.click(liste().getByRole("button", { name: /^phoenix\/belge/ }));
    await dosyaDugmesi(/^belge\.md/);
    expect(screen.queryByRole("button", { name: /^konum\.py/ })).toBeNull();
    // The file chosen in the other folder is not looked for here.
    expect(screen.getByText(/bir dosya seç/)).toBeTruthy();

    await userEvent.click(liste().getByRole("button", { name: /^Proje klasörü/ }));
    await dosyaDugmesi(/^app\/ana\.py/);
  });

  it("are not drawn when there are none", async () => {
    cekirdek.worktreeler = [];
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);
    expect(screen.queryByRole("region", { name: "Worktree'ler" })).toBeNull();
  });

  it("cannot be removed while a session is open", async () => {
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);
    expect(kaldirDugmesi("konum").disabled).toBe(true);
    expect(kaldirDugmesi("belge").disabled).toBe(false);
  });

  it("are removed only after the dialog says which folder goes and what stays", async () => {
    await sekmeyiAc(WT_BELGE);
    await dosyaDugmesi(/^belge\.md/);
    await userEvent.click(kaldirDugmesi("belge"));

    expect(pencere().getByText(WT_BELGE)).toBeTruthy();
    expect(pencere().getByText("phoenix/belge").parentElement?.textContent).toBe(
      "Dal phoenix/belge yerinde kalır",
    );
    expect(
      pencere().getByText("Kaydedilmemiş 2 değişiklik var: önce kontrol noktası alınır"),
    ).toBeTruthy();
    expect(cekirdek.sorulan("remove_worktree")).toEqual([]);
    await userEvent.click(pencere().getByRole("button", { name: "Kaldır" }));

    expect(cekirdek.sorulan("remove_worktree")).toEqual([{ path: WT_BELGE }]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The folder looked at is gone, so the project's own is shown.
    await dosyaDugmesi(/^app\/ana\.py/);
    await waitFor(() =>
      expect(liste().queryByRole("button", { name: /^phoenix\/belge/ })).toBeNull(),
    );
  });

  it.each<[string, WorktreeRemoval, string[]]>([
    ["in_use", { outcome: "in_use" }, ["içinde açık bir oturum var"]],
    [
      "unsaved_files",
      { outcome: "unsaved_files", paths: [".env"] },
      ["kontrol noktasına girmeyen dosyalar", ".env"],
    ],
    [
      "linked_folders",
      { outcome: "linked_folders", paths: ["C:\\veri"] },
      ["başka klasörlere bağlantılar", "C:\\veri"],
    ],
    ["loose_commits", { outcome: "loose_commits" }, ["hiçbir dalda olmayan commit"]],
  ])("stay, and the dialog says why: %s", async (_, sonuc, metinler) => {
    cekirdek.sonuc = sonuc;
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);
    await userEvent.click(kaldirDugmesi("belge"));
    await userEvent.click(pencere().getByRole("button", { name: "Kaldır" }));

    const uyari = await pencere().findByRole("alert");
    for (const metin of metinler) {
      expect(uyari.textContent).toContain(metin);
    }
    expect(kaldirDugmesi("belge")).toBeTruthy();
  });

  it("stay when the request fails, and the dialog passes the reason on", async () => {
    cekirdek.sonuc = new Error("git is missing");
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);
    await userEvent.click(kaldirDugmesi("belge"));
    await userEvent.click(pencere().getByRole("button", { name: "Kaldır" }));

    expect((await pencere().findByRole("alert")).textContent).toBe(
      "Worktree kaldırılamadı: git is missing",
    );
  });

  it("cannot be left half removed: the dialog waits for the answer", async () => {
    let cevapla = (_: ResponseBody) => {};
    const asil = cekirdek.istek;
    cekirdek.istek = (istek) =>
      istek.method === "remove_worktree"
        ? new Promise((coz) => {
            cevapla = coz;
          })
        : asil(istek);
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);
    await userEvent.click(kaldirDugmesi("belge"));
    await userEvent.click(pencere().getByRole("button", { name: "Kaldır" }));

    const suren = pencere().getByRole("button", { name: "Kaldırılıyor…" }) as HTMLButtonElement;
    expect(suren.disabled).toBe(true);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(pencere().getByRole("button", { name: "İptal" }));
    expect(screen.getByRole("dialog")).toBeTruthy();

    await act(async () => cevapla({ type: "worktree_removal", removal: { outcome: "removed" } }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cannot be removed once a session was opened behind the dialog", async () => {
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);
    cekirdek.worktreeler = [worktree(WT_BELGE, { changes: 2, open_sessions: ["s-9"] })];
    await userEvent.click(kaldirDugmesi("belge"));

    await waitFor(() =>
      expect(
        (pencere().getByRole("button", { name: "Kaldır" }) as HTMLButtonElement).disabled,
      ).toBe(true),
    );
  });

  it("keep the focus in the dialog, and Escape gives it back to the button", async () => {
    await sekmeyiAc();
    await dosyaDugmesi(/^app\/ana\.py/);
    await userEvent.click(kaldirDugmesi("belge"));

    const kutu = screen.getByRole("dialog");
    expect(document.activeElement).toBe(pencere().getByRole("button", { name: "İptal" }));
    // Behind the dialog everything but the window's own title bar is out of reach.
    const disarida = screen
      .getAllByRole("button", { hidden: true })
      .filter((dugme) => !kutu.contains(dugme) && !dugme.closest(".pencere-serit"));
    expect(disarida.length).toBeGreaterThan(5);
    expect(disarida.filter((dugme) => !dugme.closest("[inert]"))).toEqual([]);
    expect(kutu.closest("[inert]")).toBeNull();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(kaldirDugmesi("belge"));
    expect(cekirdek.sorulan("remove_worktree")).toEqual([]);
  });
});
