import { useEffect, useMemo, useState } from "react";
import { klasorAnahtari, projeAnahtari, projeKlasoru } from "../../ortak/projeKlasoru";
import type { Istemci } from "../../protokol/istemci";
import type { SessionSummary } from "../../protokol/uretilen/SessionSummary";
import type { WorktreeInfo } from "../../protokol/uretilen/WorktreeInfo";
import { useBirlestirme } from "../birlestirme/useBirlestirme";
import { type OturumOlaylari, oturumKimi } from "../odaDurumu";
import { dosyaIzleri } from "./dosyaGecmisi";
import type { DosyaVerisi, Kaldirma, Kim } from "./dosyaVerisi";
import { type DosyaOkumasi, useDosyalar } from "./useDosyalar";

/** Whose records are read for the files' history, beside the sessions that run. */
const GECMIS_OTURUMU = 5;

interface Kaynak {
  /** The folder of the chat the room was opened from. */
  klasor: string | null;
  oturumlar: readonly SessionSummary[];
  olaylar: OturumOlaylari;
  /** Whether the agents' card, or the tab itself, is on the screen. */
  gorunen: "kart" | "sekme" | null;
  simdi: () => Date;
  /** Opens a file's difference in the chat; absent where no chat is open. */
  onFarkiAc?: (yol: string) => void;
}

/** The changed files of the chat's project, and what the user picks among them. */
export function useDosyaVerisi(
  cekirdek: Pick<Istemci, "istek" | "olaylariTamamla">,
  { klasor: sohbetKlasoru, oturumlar, olaylar, gorunen, simdi, onFarkiAc }: Kaynak,
): DosyaVerisi {
  const [secilenKlasor, setSecilenKlasor] = useState<string | null>(null);
  const [secili, setSecili] = useState<string | null>(null);
  const klasor = secilenKlasor ?? sohbetKlasoru;
  const proje = klasor === null ? null : projeAnahtari(klasor);
  const sayimlar = useMemo(
    () => projeSayimlari(proje, oturumlar, olaylar),
    [proje, oturumlar, olaylar],
  );
  const okuma = useDosyalar(cekirdek, {
    klasor,
    yol: gorunen === "sekme" ? secili : null,
    acik: gorunen !== null,
    ...sayimlar,
  });
  const klasoruSec = (yol: string) => {
    setSecilenKlasor(yol);
    setSecili(null);
  };

  // Files changed before the window opened were changed by sessions it has not read.
  const okunacaklar = [...oturumlar]
    .filter(({ cwd }) => projeAnahtari(cwd) === proje)
    .sort((a, b) => b.last_event_at_ms - a.last_event_at_ms)
    .slice(0, GECMIS_OTURUMU)
    .map(({ session_id }) => session_id)
    .sort()
    .join(" ");
  const sekmede = gorunen === "sekme";
  useEffect(() => {
    if (sekmede) {
      for (const kimlik of okunacaklar.split(" ").filter(Boolean)) {
        void cekirdek.olaylariTamamla(kimlik);
      }
    }
  }, [cekirdek, sekmede, okunacaklar]);

  const kok = okuma.degisiklikler.deger?.root;
  const izler = useMemo(
    () => (kok === undefined ? () => [] : dosyaIzleri(oturumlar, olaylar, kok)),
    [oturumlar, olaylar, kok],
  );

  return {
    ...okuma,
    ...useKaldirma(cekirdek, okuma, klasoruSec),
    birlestirme: useBirlestirme(cekirdek, { klasor, sekmede }),
    izler,
    secili,
    onDosya: setSecili,
    onKlasor: klasoruSec,
    ajanlari: (yol, acikOturumlar) => klasorunAjanlari(yol, acikOturumlar, oturumlar, olaylar),
    simdi: simdi(),
    onFarkiAc: klasor === sohbetKlasoru ? onFarkiAc : undefined,
    tumu: false,
  };
}

/** How often something happened in a project that can have changed its files or worktrees. */
function projeSayimlari(
  proje: string | null,
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
): { biten: number; oturum: number } {
  const sayimlar = { biten: 0, oturum: 0 };
  for (const [kimlik, kayit] of olaylar) {
    const { klasor } = oturumKimi(kimlik, oturumlar, kayit);
    if (klasor !== null && projeAnahtari(klasor) === proje) {
      for (const { type } of kayit) {
        sayimlar.biten += type === "tool_finished" ? 1 : 0;
        sayimlar.oturum += type === "session_started" || type === "session_ended" ? 1 : 0;
      }
    }
  }
  return sayimlar;
}

/**
 * Who works in a folder. A worktree nobody has open is known by its last agent;
 * the project's own folder, asked about with `null`, only by those at work.
 */
function klasorunAjanlari(
  klasor: string,
  acikOturumlar: readonly string[] | null,
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
): Kim[] {
  const oradakiler = oturumlar
    .filter(({ cwd }) => klasorAnahtari(cwd) === klasorAnahtari(klasor))
    .sort((a, b) => b.last_event_at_ms - a.last_event_at_ms);
  const kimlikler =
    acikOturumlar === null
      ? oradakiler.filter(({ running }) => running).map(({ session_id }) => session_id)
      : acikOturumlar.length > 0
        ? acikOturumlar
        : oradakiler.slice(0, 1).map(({ session_id }) => session_id);
  return kimlikler.flatMap((kimlik) => {
    const { ajan, ad } = oturumKimi(kimlik, oturumlar, olaylar.get(kimlik) ?? []);
    return ajan === null ? [] : [{ ajan, ad }];
  });
}

/** Asks before a worktree goes, and says why when it cannot. */
function useKaldirma(
  cekirdek: Pick<Istemci, "istek">,
  { klasor, worktreeler, yenile }: DosyaOkumasi,
  klasoruSec: (yol: string) => void,
): Pick<DosyaVerisi, "kaldirma" | "onKaldir" | "onKaldirmaOnayi" | "onKaldirmaIptali"> {
  const [kaldirma, setKaldirma] = useState<Kaldirma | null>(null);

  const kaldir = async (worktree: WorktreeInfo) => {
    const { path } = worktree;
    setKaldirma({ worktree, durum: { tur: "suruyor" } });
    try {
      const cevap = await cekirdek.istek({ method: "remove_worktree", params: { path } });
      if (cevap.type !== "worktree_removal") {
        throw new Error(`unexpected answer: ${cevap.type}`);
      }
      const { removal } = cevap;
      if (removal.outcome === "removed") {
        setKaldirma(null);
        if (klasor !== null && klasorAnahtari(klasor) === klasorAnahtari(path)) {
          klasoruSec(projeKlasoru(path));
        }
      } else {
        setKaldirma({ worktree, durum: { tur: "engellendi", engel: removal } });
      }
    } catch (hata) {
      const neden = hata instanceof Error ? hata.message : String(hata);
      setKaldirma({ worktree, durum: { tur: "hata", neden } });
    }
    yenile();
  };

  // The list goes on being read behind the dialog: what it says now is what holds.
  const guncel = worktreeler.deger?.find(({ path }) => path === kaldirma?.worktree.path);
  return {
    kaldirma: kaldirma && { ...kaldirma, worktree: guncel ?? kaldirma.worktree },
    onKaldir: (worktree) => {
      setKaldirma({ worktree, durum: { tur: "soruluyor" } });
      yenile();
    },
    onKaldirmaOnayi: () => {
      if (kaldirma) {
        void kaldir(kaldirma.worktree);
      }
    },
    onKaldirmaIptali: () => setKaldirma(null),
  };
}
