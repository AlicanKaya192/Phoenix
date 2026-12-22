import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request } from "../../protokol/uretilen/Request";
import type { ResponseBody } from "../../protokol/uretilen/ResponseBody";
import { type Izlenen, useDosyalar } from "./useDosyalar";

const PROJE = "C:/kod/odyssey";
const WORKTREE = "C:/kod/odyssey/.wt/a";

/** A core that answers when the test says so. */
class YavasCekirdek {
  readonly bekleyenler: { istek: Request; coz: (c: ResponseBody) => void; reddet: () => void }[] =
    [];
  readonly sorulanlar: string[] = [];
  worktreeler: string[] = [WORKTREE];
  enCokAcik = 0;

  istek = (istek: Request): Promise<ResponseBody> =>
    new Promise((coz, reddet) => {
      this.sorulanlar.push(istek.method);
      this.bekleyenler.push({ istek, coz, reddet: () => reddet(new Error("yok")) });
      this.enCokAcik = Math.max(this.enCokAcik, this.bekleyenler.length);
    });

  /** Answers the oldest open request with files named `dosyalar`. */
  async cevapla(...dosyalar: string[]): Promise<void> {
    const siradaki = this.bekleyenler.shift();
    if (!siradaki) {
      throw new Error("nothing was asked");
    }
    await act(async () => siradaki.coz(this.cevap(siradaki.istek, dosyalar)));
  }

  async reddet(): Promise<void> {
    await act(async () => this.bekleyenler.shift()?.reddet());
  }

  /** Answers until nothing is asked any more. */
  async hepsiniCevapla(...dosyalar: string[]): Promise<void> {
    while (this.bekleyenler.length > 0) {
      await this.cevapla(...dosyalar);
    }
  }

  private cevap(istek: Request, dosyalar: string[]): ResponseBody {
    const dosya = (path: string) => ({
      path,
      old_path: null,
      kind: "modified" as const,
      added: 1,
      removed: 0,
      binary: false,
      hidden: false,
    });
    switch (istek.method) {
      case "project_changes":
        return {
          type: "project_changes",
          changes: {
            root: istek.params.folder,
            branch: "main",
            base: null,
            ahead: null,
            behind: null,
            files: dosyalar.map(dosya),
          },
        };
      case "file_difference":
        return {
          type: "file_difference",
          difference: { file: dosya(istek.params.path), truncated: false, hunks: [] },
        };
      case "list_worktrees":
        return { type: "worktrees", worktrees: this.worktreeler.map(worktree) };
      default:
        throw new Error(`unexpected request ${istek.method}`);
    }
  }
}

const worktree = (path: string) => ({
  path,
  branch: "phoenix/a",
  base: "main",
  changes: 0,
  ahead: 0,
  behind: 0,
  open_sessions: [],
});

let gizli = false;
function pencereyi(durum: "gizle" | "goster"): void {
  gizli = durum === "gizle";
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
}
const gecsin = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

let cekirdek: YavasCekirdek;
const ILK: Izlenen = { klasor: PROJE, yol: null, acik: true, biten: 0, oturum: 0 };
function izle(ilk: Partial<Izlenen> = {}) {
  let izlenen = { ...ILK, ...ilk };
  const { result, rerender, unmount } = renderHook(
    (ozellikler: Izlenen) => useDosyalar(cekirdek, ozellikler),
    { initialProps: izlenen },
  );
  return {
    dosyalar: () => result.current.degisiklikler.deger?.files.map(({ path }) => path),
    okuma: () => result.current,
    degistir: (yeni: Partial<Izlenen>) => {
      izlenen = { ...izlenen, ...yeni };
      rerender(izlenen);
    },
    unmount,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  gizli = false;
  vi.spyOn(document, "hidden", "get").mockImplementation(() => gizli);
  cekirdek = new YavasCekirdek();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useDosyalar", () => {
  it("shows a file within a second after an agent's tool ends", async () => {
    const gorunum = izle();
    await cekirdek.hepsiniCevapla("a.py");
    expect(gorunum.dosyalar()).toEqual(["a.py"]);

    gorunum.degistir({ biten: 1 });
    await gecsin(900);
    await cekirdek.cevapla("a.py", "b.py");

    expect(gorunum.dosyalar()).toEqual(["a.py", "b.py"]);
  });

  it("asks once for the tools that end close together, however many follow", async () => {
    const gorunum = izle();
    await cekirdek.hepsiniCevapla();
    cekirdek.sorulanlar.length = 0;

    for (let biten = 1; biten <= 9; biten += 1) {
      gorunum.degistir({ biten });
      await gecsin(100);
    }

    // The first of them is not put off by the ones after it.
    expect(cekirdek.sorulanlar).toEqual(["project_changes"]);
  });

  it("looks again now and then, for what no agent's tool told", async () => {
    izle();
    await cekirdek.hepsiniCevapla();
    cekirdek.sorulanlar.length = 0;

    await gecsin(4_900);
    expect(cekirdek.sorulanlar).toEqual([]);
    await gecsin(200);
    expect(cekirdek.sorulanlar).toEqual(["project_changes"]);
  });

  it("asks nothing while the window cannot be seen, and at once when it can", async () => {
    const gorunum = izle();
    await cekirdek.hepsiniCevapla();
    cekirdek.sorulanlar.length = 0;

    pencereyi("gizle");
    gorunum.degistir({ biten: 1 });
    await gecsin(20_000);
    expect(cekirdek.sorulanlar).toEqual([]);

    pencereyi("goster");
    await gecsin(0);
    expect(cekirdek.sorulanlar).toEqual(["project_changes"]);
  });

  it("asks nothing while another tab is open", async () => {
    const gorunum = izle({ acik: false });
    gorunum.degistir({ biten: 1 });
    await gecsin(20_000);
    expect(cekirdek.sorulanlar).toEqual([]);

    gorunum.degistir({ acik: true });
    await gecsin(0);
    expect(cekirdek.sorulanlar).toEqual(["project_changes"]);
  });

  it("never has two requests open", async () => {
    const gorunum = izle({ yol: "a.py" });
    for (let tur = 1; tur <= 5; tur += 1) {
      gorunum.degistir({ biten: tur, oturum: tur, yol: `${tur}.py` });
      await gecsin(6_000);
      expect(cekirdek.bekleyenler).toHaveLength(1);
      await cekirdek.cevapla();
    }
    await cekirdek.hepsiniCevapla();
    expect(cekirdek.enCokAcik).toBe(1);
    expect(new Set(cekirdek.sorulanlar)).toEqual(
      new Set(["project_changes", "file_difference", "list_worktrees"]),
    );
  });

  it("does not let a late answer about another folder in", async () => {
    const gorunum = izle();
    gorunum.degistir({ klasor: WORKTREE });
    expect(gorunum.dosyalar()).toBeUndefined();

    await cekirdek.cevapla("eski.py");
    expect(gorunum.dosyalar()).toBeUndefined();
    await cekirdek.cevapla("yeni.py");

    expect(gorunum.dosyalar()).toEqual(["yeni.py"]);
  });

  it("goes back to the project's own folder once the worktree is gone", async () => {
    const gorunum = izle({ klasor: WORKTREE });
    await cekirdek.hepsiniCevapla("worktree.py");
    expect(gorunum.okuma().klasor).toBe(WORKTREE);

    cekirdek.worktreeler = [];
    act(() => gorunum.okuma().yenile());
    await cekirdek.hepsiniCevapla("proje.py");

    expect(gorunum.okuma().klasor).toBe(PROJE);
    expect(gorunum.dosyalar()).toEqual(["proje.py"]);
  });

  it("does not draw one file's difference under another's name", async () => {
    const gorunum = izle();
    await cekirdek.hepsiniCevapla("a.py", "b.py");
    gorunum.degistir({ yol: "a.py" });
    gorunum.degistir({ yol: "b.py" });

    await cekirdek.cevapla();
    expect(gorunum.okuma().fark.deger).toBeUndefined();
    await cekirdek.cevapla();
    expect(gorunum.okuma().fark.deger?.file.path).toBe("b.py");
  });

  it("keeps what it read when a later request fails, and says so", async () => {
    const gorunum = izle();
    await cekirdek.hepsiniCevapla("a.py");
    gorunum.degistir({ biten: 1 });
    await gecsin(300);
    await cekirdek.reddet();

    expect(gorunum.dosyalar()).toEqual(["a.py"]);
    expect(gorunum.okuma().degisiklikler.hata).toBe(true);

    await gecsin(5_000);
    await cekirdek.hepsiniCevapla("a.py");
    expect(gorunum.okuma().degisiklikler.hata).toBe(false);
  });

  it("keeps the same objects while nothing changed", async () => {
    const gorunum = izle();
    await cekirdek.hepsiniCevapla("a.py");
    const { deger } = gorunum.okuma().degisiklikler;
    await gecsin(5_000);
    await cekirdek.hepsiniCevapla("a.py");
    expect(gorunum.okuma().degisiklikler.deger).toBe(deger);
  });

  it("stops when the control room closes", async () => {
    const gorunum = izle();
    gorunum.unmount();
    await cekirdek.cevapla();
    await gecsin(20_000);
    expect(cekirdek.sorulanlar).toEqual(["project_changes"]);
  });

  it("asks nothing without a project", async () => {
    izle({ klasor: null });
    await gecsin(20_000);
    expect(cekirdek.sorulanlar).toEqual([]);
  });
});
