import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { klasorAnahtari, projeKlasoru } from "../../ortak/projeKlasoru";
import type { Istemci } from "../../protokol/istemci";
import type { FileDifference } from "../../protokol/uretilen/FileDifference";
import type { ProjectChanges } from "../../protokol/uretilen/ProjectChanges";
import type { WorktreeInfo } from "../../protokol/uretilen/WorktreeInfo";

/** Tools that end this close together are answered with one look. */
const TOPLAMA_MS = 250;
/** For changes no tool told of, such as the user's own. */
const YENILEME_MS = 5_000;

/** What is looked at, and what gives a reason to look again. */
export interface Izlenen {
  /** The project's own folder or one of its worktrees; the former once the latter is gone. */
  klasor: string | null;
  /** The file whose difference is shown, below the root; never a hidden one. */
  yol: string | null;
  /** Something on the screen shows the files. */
  acik: boolean;
  /** Grows when a tool of the project's sessions ends. */
  biten: number;
  /** Grows when a session of the project starts or ends. */
  oturum: number;
}

export interface Okuma<T> {
  /** `undefined` until the first answer. */
  deger: T | undefined;
  /** The last request failed; `deger` is what an earlier one said. */
  hata: boolean;
}

export interface DosyaOkumasi {
  /** The folder the rest is about. */
  klasor: string | null;
  /** `null` when the folder is in no repository. */
  degisiklikler: Okuma<ProjectChanges | null>;
  /** `null` when the file has not changed any more. */
  fark: Okuma<FileDifference | null>;
  worktreeler: Okuma<readonly WorktreeInfo[]>;
  /** Looks at once, as after a worktree was removed. */
  yenile: () => void;
}

type Is = "degisiklikler" | "fark" | "worktreeler";
/** What is asked first when several are due: the tree comes before what hangs on it. */
const SIRA: readonly Is[] = ["degisiklikler", "fark", "worktreeler"];

interface Okunan<T> extends Okuma<T> {
  /** The folder or file the answer is about. */
  konu: string;
}

const BOS: Okuma<never> = { deger: undefined, hata: false };
const farkKonusu = (klasor: string, yol: string) => JSON.stringify([klasor, yol]);

/**
 * Asks and keeps the answer; a failed request leaves what was known before.
 * `sor` gives nothing when the core answered something else.
 */
async function oku<T>(
  yaz: Dispatch<SetStateAction<Okunan<T> | null>>,
  konu: string,
  sor: () => Promise<{ deger: T } | null>,
): Promise<void> {
  const bilinen = (onceki: Okunan<T> | null) => (onceki?.konu === konu ? onceki.deger : undefined);
  try {
    const cevap = await sor();
    if (cevap !== null) {
      yaz((onceki) => {
        const eski = bilinen(onceki);
        // The same answer keeps its object, so a long difference is not drawn again.
        const ayni = JSON.stringify(eski) === JSON.stringify(cevap.deger);
        return { konu, deger: ayni ? eski : cevap.deger, hata: false };
      });
    }
  } catch {
    yaz((onceki) => ({ konu, deger: bilinen(onceki), hata: true }));
  }
}

function konusu<T>(okunan: Okunan<T> | null, konu: string | null): Okuma<T> {
  return okunan !== null && okunan.konu === konu ? okunan : BOS;
}

/** A worktree that is not there any more gives way to its project. */
function varOlanKlasor(
  klasor: string | null,
  worktreeler: Okunan<readonly WorktreeInfo[]> | null,
): string | null {
  const proje = klasor === null ? null : projeKlasoru(klasor);
  const liste = konusu(worktreeler, proje).deger;
  if (klasor === null || klasor === proje || liste === undefined) {
    return klasor;
  }
  const duruyor = liste.some(({ path }) => klasorAnahtari(path) === klasorAnahtari(klasor));
  return duruyor ? klasor : proje;
}

/**
 * Follows the changed files of a folder. One request is open at a time, so an
 * answer is never older than the one before it.
 */
export function useDosyalar(cekirdek: Pick<Istemci, "istek">, izlenen: Izlenen): DosyaOkumasi {
  const { yol, acik, biten, oturum } = izlenen;
  const [degisiklikler, setDegisiklikler] = useState<Okunan<ProjectChanges | null> | null>(null);
  const [fark, setFark] = useState<Okunan<FileDifference | null> | null>(null);
  const [worktreeler, setWorktreeler] = useState<Okunan<readonly WorktreeInfo[]> | null>(null);
  const klasor = varOlanKlasor(izlenen.klasor, worktreeler);

  // What the loop below reads; a request takes long enough for these to change.
  const guncel = useRef({ klasor, yol, acik });
  const bekleyenler = useRef(new Set<Is>());
  const suruyor = useRef(false);

  const yap = useCallback(
    async (is: Is, klasoru: string): Promise<void> => {
      if (is === "degisiklikler") {
        await oku(setDegisiklikler, klasoru, async () => {
          const params = { folder: klasoru };
          const cevap = await cekirdek.istek({ method: "project_changes", params });
          return cevap.type === "project_changes" ? { deger: cevap.changes } : null;
        });
      } else if (is === "worktreeler") {
        // Asked of the project: the worktree looked at may be gone already.
        const params = { folder: projeKlasoru(klasoru) };
        await oku<readonly WorktreeInfo[]>(setWorktreeler, params.folder, async () => {
          const cevap = await cekirdek.istek({ method: "list_worktrees", params });
          return cevap.type === "worktrees" ? { deger: cevap.worktrees } : null;
        });
      } else if (guncel.current.yol !== null) {
        const params = { folder: klasoru, path: guncel.current.yol };
        await oku(setFark, farkKonusu(params.folder, params.path), async () => {
          const cevap = await cekirdek.istek({ method: "file_difference", params });
          return cevap.type === "file_difference" ? { deger: cevap.difference } : null;
        });
      }
    },
    [cekirdek],
  );

  /** Asks for what is due, one after the other, while there is someone to see it. */
  const isle = useCallback(async () => {
    if (suruyor.current) {
      return;
    }
    suruyor.current = true;
    const siradaki = () => SIRA.find((is) => bekleyenler.current.has(is));
    for (let is = siradaki(); is !== undefined; is = siradaki()) {
      const klasoru = guncel.current.klasor;
      if (!guncel.current.acik || document.hidden || klasoru === null) {
        break;
      }
      bekleyenler.current.delete(is);
      await yap(is, klasoru);
    }
    suruyor.current = false;
  }, [yap]);

  const iste = useCallback(
    (...isler: readonly Is[]) => {
      for (const is of isler) {
        bekleyenler.current.add(is);
      }
      void isle();
    },
    [isle],
  );

  useEffect(() => {
    guncel.current = { klasor, yol, acik };
  });
  useEffect(
    () => () => {
      guncel.current = { ...guncel.current, acik: false };
    },
    [],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: another folder is a reason to look
  useEffect(() => {
    if (acik) {
      iste("degisiklikler", "worktreeler");
    }
  }, [klasor, acik, iste]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: so is a session that starts or ends
  useEffect(() => iste("worktreeler"), [oturum, iste]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another folder has another difference
  useEffect(() => {
    if (yol !== null) {
      iste("fark");
    }
  }, [klasor, yol, iste]);

  const toplama = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gorulenBiten = useRef(biten);
  useEffect(() => {
    if (biten !== gorulenBiten.current && toplama.current === undefined) {
      toplama.current = setTimeout(() => {
        toplama.current = undefined;
        iste("degisiklikler", "fark");
      }, TOPLAMA_MS);
    }
    gorulenBiten.current = biten;
  }, [biten, iste]);
  useEffect(
    () => () => {
      clearTimeout(toplama.current);
      toplama.current = undefined;
    },
    [],
  );

  useEffect(() => {
    if (!acik) {
      return;
    }
    const bak = () => {
      if (!document.hidden) {
        iste(...SIRA);
      }
    };
    const sayac = setInterval(bak, YENILEME_MS);
    document.addEventListener("visibilitychange", bak);
    return () => {
      clearInterval(sayac);
      document.removeEventListener("visibilitychange", bak);
    };
  }, [acik, iste]);

  const yenile = useCallback(() => iste(...SIRA), [iste]);
  return {
    klasor,
    degisiklikler: konusu(degisiklikler, klasor),
    fark: konusu(fark, klasor === null || yol === null ? null : farkKonusu(klasor, yol)),
    worktreeler: konusu(worktreeler, klasor === null ? null : projeKlasoru(klasor)),
    yenile,
  };
}
