import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PolitikaBaglami } from "../../politika/kilitler";
import { ORNEK_POLITIKA } from "../../politika/ornekPolitika";
import type { MergeBranch } from "../../protokol/uretilen/MergeBranch";
import type { MergeBranchState } from "../../protokol/uretilen/MergeBranchState";
import type { MergeQueue } from "../../protokol/uretilen/MergeQueue";
import type { MergeRefusal } from "../../protokol/uretilen/MergeRefusal";
import type { MergeReply } from "../../protokol/uretilen/MergeReply";
import type { MergeRequest } from "../../protokol/uretilen/MergeRequest";
import type { MergeRun } from "../../protokol/uretilen/MergeRun";
import type { PolicyReport } from "../../protokol/uretilen/PolicyReport";
import type { Request } from "../../protokol/uretilen/Request";
import type { ResponseBody } from "../../protokol/uretilen/ResponseBody";
import { TasarimKipi } from "../../uygulama/TasarimKipi";
import { CanliOda } from "../CanliOda";
import css from "./birlestirme.css?raw";
import { gorunur } from "./birlestirmeVerisi";
import { KUYRUK_BOLUNUYOR, KUYRUK_KAPALI, KUYRUK_ONAY, ORNEK_ONAY } from "./ornekBirlestirme";

const PROJE = "C:\\kod\\odyssey";
const SIMDI = new Date(2026, 11, 17, 15, 0);

const kapali = KUYRUK_KAPALI.kuyruk as MergeQueue;
const bolunuyor = KUYRUK_BOLUNUYOR.kuyruk as MergeQueue;
const onayda = KUYRUK_ONAY.kuyruk as MergeQueue;
/** On, with every branch in the queue and nothing tried yet. */
const bekleyen: MergeQueue = {
  ...kapali,
  on: true,
  branches: kapali.branches.map((dal) => ({ ...dal, queued: true })),
};

/** The core's queue; a request in `redler` is refused. */
class SahteCekirdek {
  kuyruk: MergeQueue | null = bekleyen;
  redler: Partial<Record<MergeRequest["kind"], MergeRefusal>> = {};
  hata: Error | null = null;
  readonly eylemler: MergeRequest[] = [];
  bakis = 0;
  olaylariTamamla = vi.fn(async () => {});

  istek = async (istek: Request): Promise<ResponseBody> => {
    switch (istek.method) {
      case "merge":
        return { type: "merge", reply: this.cevap(istek.params.request) };
      case "project_changes":
        return {
          type: "project_changes",
          changes: {
            root: PROJE,
            branch: "main",
            base: null,
            ahead: null,
            behind: null,
            files: [],
          },
        };
      case "list_worktrees":
        return { type: "worktrees", worktrees: [] };
      default:
        return { type: "accepted" };
    }
  };

  cevap(request: MergeRequest): MergeReply {
    if (this.hata) {
      throw this.hata;
    }
    if (request.kind === "look") {
      this.bakis += 1;
    } else {
      this.eylemler.push(request);
    }
    const refusal = this.redler[request.kind];
    return refusal ? { kind: "refused", refusal } : { kind: "queue", queue: this.kuyruk };
  }
}

let cekirdek: SahteCekirdek;
beforeEach(() => {
  cekirdek = new SahteCekirdek();
});
afterEach(() => vi.useRealTimers());

const dugme = (ad: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name: ad });
const pencere = () => within(screen.getByRole("dialog"));
const sekme = (ad: string) => screen.getByRole("button", { name: ad });

function oda(klasor: string | null = PROJE, politika: PolicyReport | null = null) {
  return (
    <PolitikaBaglami value={politika}>
      <CanliOda
        cekirdek={cekirdek}
        proje="Odyssey"
        klasor={klasor}
        oturumlar={[]}
        olaylar={new Map()}
        onListeyiYenile={async () => {}}
        onKapat={() => {}}
        izinYanitla={async () => {}}
        sirYanitla={async () => {}}
        soruYanitla={async () => {}}
        planYanitla={async () => {}}
        simdi={() => SIMDI}
      />
    </PolitikaBaglami>
  );
}

async function kuyrugaGec(politika: PolicyReport | null = null) {
  render(oda(PROJE, politika));
  await userEvent.click(sekme("Dosyalar"));
  await userEvent.click(await screen.findByRole("button", { name: "Birleştirme kuyruğu" }));
  await screen.findByRole("region", { name: "Ana dal" });
}

const satir = (dal: string) => {
  const oge = screen
    .getAllByRole("listitem")
    .find((aday) => aday.querySelector(".bk-dal")?.textContent === dal);
  if (!oge) {
    throw new Error(`no row for ${dal}`);
  }
  return oge;
};

describe("the merge queue", () => {
  it("is off and asked about only once its part of the tab is opened", async () => {
    cekirdek.kuyruk = kapali;
    render(oda());
    await userEvent.click(sekme("Dosyalar"));
    await screen.findByText(/Son commit'ten beri/);
    expect(cekirdek.bakis).toBe(0);

    await userEvent.click(sekme("Birleştirme kuyruğu"));

    const anahtar = await screen.findByRole("switch", { name: "Birleştirme kuyruğu" });
    expect(anahtar.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Kuyruk kapalıyken dallar elle birleştirilir.")).toBeTruthy();
    expect(screen.getByText("birleşmeye hazır 4 dal")).toBeTruthy();
    expect(screen.queryByText("Gevşetildi")).toBeNull();
    for (const ad of ["Dene", /^Kuyruğa koy/]) {
      expect(screen.queryByRole("button", { name: ad })).toBeNull();
    }
    // And back to the changed files.
    await userEvent.click(sekme("Değişiklikler"));
    expect(await screen.findByText(/Son commit'ten beri/)).toBeTruthy();
  });

  it("is switched on only with a command the user wrote, after being told what it runs", async () => {
    cekirdek.kuyruk = { ...kapali, setup: null, last: null };
    await kuyrugaGec();
    await userEvent.click(screen.getByRole("switch", { name: "Birleştirme kuyruğu" }));

    expect(cekirdek.eylemler).toEqual([]);
    const komut = pencere().getByRole<HTMLInputElement>("textbox", { name: "Test komutu" });
    expect(document.activeElement).toBe(komut);
    expect(komut.value).toBe("");
    expect(
      pencere().getByText(
        "Komut, ajanların yazdığı kodu bu bilgisayarda senin yetkinle çalıştırır.",
      ),
    ).toBeTruthy();
    expect(pencere().getByRole<HTMLButtonElement>("button", { name: "Aç" }).disabled).toBe(true);
    const sure = pencere().getByRole("textbox", { name: "En çok kaç dakika sürsün" });
    await userEvent.clear(sure);
    await userEvent.type(sure, "0");
    await userEvent.type(komut, " npm test ");
    expect(pencere().getByRole<HTMLButtonElement>("button", { name: "Aç" }).disabled).toBe(true);
    await userEvent.clear(sure);
    await userEvent.type(sure, "25");
    cekirdek.kuyruk = bekleyen;
    await userEvent.type(komut, "{Enter}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.eylemler).toEqual([
      {
        kind: "set_up",
        folder: PROJE,
        setup: { target: "main", command: "npm test", limit_minutes: 25 },
      },
    ]);
    // A setting that lets more happen without a question is marked.
    expect(screen.getByText("Gevşetildi")).toBeTruthy();
  });

  it("keeps the dialog open and says why when the command is not taken", async () => {
    cekirdek.kuyruk = kapali;
    cekirdek.redler = { set_up: { reason: "invalid_command" } };
    await kuyrugaGec();
    await userEvent.click(screen.getByRole("switch", { name: "Birleştirme kuyruğu" }));

    await userEvent.click(pencere().getByRole("button", { name: "Aç" }));

    expect((await pencere().findByRole("alert")).textContent).toMatch(/^Komut boş olamaz/);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("offers the branch that is open instead of the one it writes to", async () => {
    cekirdek.kuyruk = { ...bekleyen, open_branch: "gelistirme" };
    await kuyrugaGec();
    await userEvent.click(dugme("Değiştir"));

    await userEvent.click(pencere().getByRole("button", { name: "Bunun yerine: gelistirme" }));
    await userEvent.click(pencere().getByRole("button", { name: "Kaydet" }));

    expect(cekirdek.eylemler).toMatchObject([{ setup: { target: "gelistirme" } }]);
  });

  it("tries exactly the command that stands on the screen", async () => {
    await kuyrugaGec();
    expect(screen.getByText("senin yazdığın komut · en çok 10 dk")).toBeTruthy();
    const komut = document.querySelector(".bk-komut .cmd");
    expect(komut?.textContent).toBe("$ pytest -q");

    cekirdek.kuyruk = bolunuyor;
    await userEvent.click(dugme("Dene"));

    expect(cekirdek.eylemler).toEqual([{ kind: "start", folder: PROJE, command: "pytest -q" }]);
    expect(await screen.findByRole("button", { name: "Durdur" })).toBeTruthy();
    expect(dugme("Değiştir").disabled).toBe(true);
    await userEvent.click(dugme("Durdur"));
    expect(cekirdek.eylemler.at(-1)).toEqual({ kind: "stop", folder: PROJE });
  });

  it("does not try an empty queue, and takes branches in and out", async () => {
    cekirdek.kuyruk = { ...bekleyen, branches: kapali.branches };
    await kuyrugaGec();
    expect(dugme("Dene").disabled).toBe(true);
    expect(screen.getByText(/^Kuyrukta dal yok\./)).toBeTruthy();

    cekirdek.kuyruk = bekleyen;
    await userEvent.click(dugme("Kuyruğa koy: fix/derse-don-konumu"));
    await userEvent.click(await screen.findByRole("button", { name: /çıkar: fix\/derse/ }));

    const branch = "fix/derse-don-konumu";
    expect(cekirdek.eylemler).toEqual([
      { kind: "put", folder: PROJE, branch },
      { kind: "take_out", folder: PROJE, branch },
    ]);
  });

  it("follows a run as it goes and slows down once it has ended", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    cekirdek.kuyruk = bolunuyor;
    await kuyrugaGec();
    expect(satir("feat/soru-karti-kaydirma").textContent).toContain("4b-1");
    expect(satir("feat/soru-karti-kaydirma").textContent).toContain("deneniyor");
    expect(screen.getByText("değişmedi · sorun çıkaran dal aranıyor")).toBeTruthy();
    expect(screen.getByText(/4b ikiye bölündü\.$/)).toBeTruthy();
    // A branch that is being tried cannot be taken out from under the run.
    expect(dugme(/çıkar: fix\/sql/).disabled).toBe(true);

    cekirdek.kuyruk = onayda;
    await act(() => vi.advanceTimersByTimeAsync(1_100));
    expect(screen.getByText("onay bekliyor")).toBeTruthy();
    expect(satir("feat/soru-karti-kaydirma").textContent).toContain("sorun çıkarıyor");

    await act(() => vi.advanceTimersByTimeAsync(100));
    const once = cekirdek.bakis;
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(cekirdek.bakis - once).toBe(2);
  });

  it("passes over an answer that is older than what is already shown", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await kuyrugaGec();
    const { istek } = cekirdek;
    const gecikenler: (() => void)[] = [];
    cekirdek.istek = async (gelen) => {
      const cevap = await istek(gelen);
      if (gelen.method === "merge" && gelen.params.request.kind === "look") {
        await new Promise<void>((coz) => gecikenler.push(coz));
      }
      return cevap;
    };
    await act(() => vi.advanceTimersByTimeAsync(5_100));
    expect(gecikenler).toHaveLength(1);
    cekirdek.kuyruk = bolunuyor;
    await act(async () => dugme("Dene").click());
    expect(dugme("Durdur")).toBeTruthy();

    await act(async () => gecikenler[0]?.());

    expect(dugme("Durdur")).toBeTruthy();
  });

  it("asks nothing once it is not on the screen any more", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    cekirdek.kuyruk = bolunuyor;
    await kuyrugaGec();
    act(() => screen.getByRole("button", { name: "Ajanlar" }).click());
    const once = cekirdek.bakis;
    expect(once).toBeGreaterThan(0);
    await act(() => vi.advanceTimersByTimeAsync(12_000));

    expect(cekirdek.bakis).toBe(once);
  });

  it("names the conflicting files, what they conflict with, and settles nothing", async () => {
    const cakisan = (state: MergeBranchState): MergeBranch[] => [
      { name: "dal", at_ms: 0, queued: false, state },
    ];
    const files = ["a.txt", "b\u202e.txt"];
    cekirdek.kuyruk = {
      ...onayda,
      branches: cakisan({ state: "conflicted", files, with_target: true }),
    };
    await kuyrugaGec();
    expect(satir("dal").textContent).toContain("main ile çakışan dosyalar:");
    // A character that turns the line round is written out.
    expect(satir("dal").textContent).toContain("b[U+202E].txt");
    expect(satir("dal").textContent).toContain("Çakışma kendiliğinden çözülmez.");
    cleanup();

    cekirdek.kuyruk = {
      ...onayda,
      branches: cakisan({ state: "conflicted", files: [], with_target: true }),
    };
    await kuyrugaGec();
    expect(satir("dal").textContent).toContain("ortak geçmişi yok");
  });

  it.each<[MergeRun["end"], RegExp]>([
    ["nothing_left", /^Birleştirilebilecek dal kalmadı/],
    ["target_fails", /hiçbir dal suçlanmadı/],
    ["stopped", /^Deneme durduruldu/],
    ["interrupted", /yarıda kaldı\. Kendiliğinden sürmez/],
    ["broken", /^Deneme yapılamadı/],
  ])("says how a run ended without anything to merge: %s", async (end, metin) => {
    cekirdek.kuyruk = { ...onayda, run: { ...(onayda.run as MergeRun), end, approval: null } };
    await kuyrugaGec();

    expect(screen.getByText(metin)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "İncele ve birleştir" })).toBeNull();
  });

  it("names the folders it could not remove and the commit before the last merge", async () => {
    cekirdek.kuyruk = { ...bekleyen, left_folders: ["C:\\veri\\merges\\ab12"] };
    await kuyrugaGec();

    expect(screen.getByText("C:\\veri\\merges\\ab12")).toBeTruthy();
    expect(screen.getByText("Bundan önceki commit: 2f90b6d4")).toBeTruthy();
    expect(screen.getByText("son birleştirme: Bugün 11:40")).toBeTruthy();
  });

  it("cannot be switched on where the policy file closes it", async () => {
    cekirdek.kuyruk = { ...kapali, allowed: false };
    await kuyrugaGec({
      ...ORNEK_POLITIKA,
      limits: { ...ORNEK_POLITIKA.limits, merge_queue: false },
    });

    const anahtar = screen.getByRole<HTMLButtonElement>("switch", { name: "Birleştirme kuyruğu" });
    expect(anahtar.disabled).toBe(true);
    expect(screen.getByText("Politika birleştirme kuyruğunu kapatır.")).toBeTruthy();
  });

  it("says so when there is no repository or the core does not answer", async () => {
    cekirdek.kuyruk = null;
    render(oda());
    await userEvent.click(sekme("Dosyalar"));
    await userEvent.click(await screen.findByRole("button", { name: "Birleştirme kuyruğu" }));
    expect(await screen.findByText(/commit'i olan bir git deposu değil/)).toBeTruthy();
    cleanup();

    cekirdek.hata = new Error("no answer");
    render(oda());
    await userEvent.click(sekme("Dosyalar"));
    await userEvent.click(await screen.findByRole("button", { name: "Birleştirme kuyruğu" }));
    expect(await screen.findByText(/^Kuyruk okunamadı/)).toBeTruthy();
  });
});

describe("the approval", () => {
  beforeEach(() => {
    cekirdek.kuyruk = onayda;
  });

  const ac = async () => {
    await kuyrugaGec();
    expect(screen.queryByRole("dialog"), "nothing opens by itself").toBeNull();
    await userEvent.click(dugme("İncele ve birleştir"));
  };

  it("shows the target and its commit, what goes in and what does not, and sends its fingerprint", async () => {
    await ac();

    const girenler = pencere().getByRole("list", { name: "main ← 3 dal" });
    expect(
      within(girenler)
        .getAllByRole("listitem")
        .map((oge) => oge.textContent),
    ).toEqual([
      "fix/derse-don-konumu9b1e44c0—",
      "docs/changelog-2-1-141c7a90b—",
      "fix/sql-sema-yenilemec3f82e15—",
    ]);
    expect(pencere().getByText("main şu an 5d1f0c2a commit'inde.")).toBeTruthy();
    expect(pencere().getByText("main ← 3 dal · pytest -q geçti")).toBeTruthy();
    expect(pencere().getByText("feat/soru-karti-kaydirma girmeyecek.")).toBeTruthy();
    expect(document.activeElement).toBe(pencere().getByRole("button", { name: "İptal" }));
    expect(cekirdek.eylemler).toEqual([]);

    cekirdek.kuyruk = {
      ...onayda,
      run: { ...(onayda.run as MergeRun), end: "merged", approval: null },
    };
    await userEvent.click(pencere().getByRole("button", { name: "Birleştir" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.eylemler).toEqual([
      { kind: "approve", folder: PROJE, fingerprint: ORNEK_ONAY.fingerprint },
    ]);
    expect(screen.getByText("birleştirildi")).toBeTruthy();
  });

  it("does nothing when it is cancelled, and gives the focus back", async () => {
    await ac();

    await userEvent.click(pencere().getByRole("button", { name: "İptal" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.eylemler).toEqual([]);
    expect(document.activeElement).toBe(dugme("İncele ve birleştir"));
  });

  it.each<[string, MergeRefusal, string[]]>([
    [
      "unsaved",
      { reason: "unsaved", files: ["app/ana.py"], count: 3 },
      ["kaydedilmemiş 3 dosya", "app/ana.py", "ve 2 tane daha"],
    ],
    ["moved", { reason: "moved" }, ["onay geçersiz"]],
    ["agent_working", { reason: "agent_working" }, ["bir ajan çalışıyor"]],
    ["unfinished", { reason: "unfinished" }, ["bitmemiş bir birleştirme"]],
    [
      "open_elsewhere",
      { reason: "open_elsewhere", path: "D:\\yan" },
      ["başka bir klasörde açık: D:\\yan"],
    ],
  ])("stays open and says why nothing was written: %s", async (_, ret, metinler) => {
    await ac();
    cekirdek.redler = { approve: ret };

    await userEvent.click(pencere().getByRole("button", { name: "Birleştir" }));

    const uyari = await pencere().findByRole("alert");
    for (const metin of metinler) {
      expect(uyari.textContent).toContain(metin);
    }
  });

  it("cannot be given any more once a branch or the target has moved behind the dialog", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await ac();
    cekirdek.kuyruk = {
      ...onayda,
      run: { ...(onayda.run as MergeRun), approval: { ...ORNEK_ONAY, current: false } },
    };
    await act(() => vi.advanceTimersByTimeAsync(5_100));

    expect(pencere().getByRole<HTMLButtonElement>("button", { name: "Birleştir" }).disabled).toBe(
      true,
    );
    expect(pencere().getByRole("alert").textContent).toMatch(/onayı artık geçersiz/);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "İncele ve birleştir" })).toBeNull();
  });

  it("keeps everything behind it out of reach, and the Tab key inside", async () => {
    await ac();
    const kutu = screen.getByRole("dialog");
    const disarida = screen
      .getAllByRole("button", { hidden: true })
      .filter((oge) => !kutu.contains(oge) && !oge.closest(".pencere-serit"));
    expect(disarida.length).toBeGreaterThan(5);
    expect(disarida.filter((oge) => !oge.closest("[inert]"))).toEqual([]);
    for (let adim = 0; adim < 5; adim += 1) {
      await userEvent.tab();
      expect(kutu.contains(document.activeElement)).toBe(true);
    }
  });
});

describe("the design's frames", () => {
  it("draw the queue while it is off, while it searches, and with the approval", () => {
    render(<TasarimKipi ekran="oda-kuyruk-kapali" />);
    expect(pencere().getByRole("heading", { name: "Birleştirme kuyruğunu aç" })).toBeTruthy();
    cleanup();

    render(<TasarimKipi ekran="oda-kuyruk-bolme" />);
    const agac = screen.getByRole("list", { name: /^Deneme 4/ });
    expect(
      within(agac)
        .getAllByRole("listitem")
        .map((oge) => oge.textContent),
    ).toEqual([
      "44 dal48 snbaşarısız · ikiye bölündü",
      "main tek başına48 sngeçti",
      "4afix/derse-don-konumu, docs/changelog-2-1-148 sngeçti",
      "4bfeat/soru-karti-kaydirma, fix/sql-sema-yenileme48 snbaşarısız · ikiye bölündü",
      "4b-1feat/soru-karti-kaydirmadeneniyor",
    ]);
    cleanup();

    render(<TasarimKipi ekran="oda-kuyruk-onay" />);
    expect(pencere().getByRole("heading", { name: "Ana dala birleştirilsin mi?" })).toBeTruthy();
    expect(screen.getByText(/tek başına da geçmiyor; kuyruktan çıkarıldı\.$/)).toBeTruthy();
  });
});

// The test page draws nothing, so the rules that keep long content in are read.
describe("long content", () => {
  const kural = (secici: string): string => {
    const bas = css.indexOf(`\n${secici} {`);
    return bas < 0 ? "" : css.slice(bas, css.indexOf("}", bas));
  };

  it("scrolls between the title and the buttons of a dialog, which stay in reach", async () => {
    expect(kural(".dos-pencere.bk-pencere")).toContain("overflow: hidden");
    expect(kural(".dos-pencere.bk-pencere .bk-govde")).toContain("overflow-y: auto");
    expect(css).not.toMatch(/overflow(-x)?: (auto|scroll)/);

    for (const ekran of ["oda-kuyruk-kapali", "oda-kuyruk-onay"] as const) {
      render(<TasarimKipi ekran={ekran} />);
      const govde = document.querySelector(".bk-pencere .bk-govde");
      expect(govde?.querySelector("h2, .dos-dugmeler")).toBeNull();
      cleanup();
    }
  });

  it("has every hidden character of a name written out", () => {
    expect(gorunur("fix/a\u200bb")).toBe("fix/a[U+200B]b");
    expect(gorunur("özellik/ığüşöç-修复")).toBe("özellik/ığüşöç-修复");
  });
});
