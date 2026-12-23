import { useCallback, useEffect, useRef, useState } from "react";
import { projeKlasoru } from "../../ortak/projeKlasoru";
import type { Istemci } from "../../protokol/istemci";
import type { MergeQueue } from "../../protokol/uretilen/MergeQueue";
import type { MergeRefusal } from "../../protokol/uretilen/MergeRefusal";
import type { MergeRequest } from "../../protokol/uretilen/MergeRequest";
import {
  type BirlestirmePenceresi,
  type BirlestirmeVerisi,
  type Engel,
  suruyorMu,
} from "./birlestirmeVerisi";

/** While a run goes on, its trials are followed as they end. */
const SURERKEN_MS = 1_000;
const DURURKEN_MS = 5_000;

interface Izlenen {
  /** The project's own folder or one of its worktrees. */
  klasor: string | null;
  /** The files tab is on the screen. */
  sekmede: boolean;
}

interface Okunan {
  proje: string;
  kuyruk: MergeQueue | null | undefined;
  hata: boolean;
}

/** Everything a request holds but the folder it is about. */
type Eylem = MergeRequest extends infer Istek
  ? Istek extends MergeRequest
    ? Omit<Istek, "folder">
    : never
  : never;

/** Follows the merge queue of a folder's project, and passes on what the user decides. */
export function useBirlestirme(
  cekirdek: Pick<Istemci, "istek">,
  { klasor, sekmede }: Izlenen,
): BirlestirmeVerisi {
  const [acik, setAcik] = useState(false);
  const [okunan, setOkunan] = useState<Okunan | null>(null);
  const [pencere, setPencere] = useState<BirlestirmePenceresi | null>(null);
  const [engel, setEngel] = useState<Engel | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const proje = klasor === null ? null : projeKlasoru(klasor);

  // An answer older than one already shown is passed over.
  const sonIstek = useRef(0);
  const sonCevap = useRef(0);
  const bakiyor = useRef(false);

  const sor = useCallback(
    async (nerede: string, eylem: Eylem): Promise<MergeRefusal | null> => {
      sonIstek.current += 1;
      const sira = sonIstek.current;
      const request = { ...eylem, folder: nerede } as MergeRequest;
      const cevap = await cekirdek.istek({ method: "merge", params: { request } });
      if (cevap.type !== "merge") {
        throw new Error(`unexpected answer: ${cevap.type}`);
      }
      if (cevap.reply.kind === "refused") {
        return cevap.reply.refusal;
      }
      if (sira > sonCevap.current) {
        sonCevap.current = sira;
        setOkunan({ proje: nerede, kuyruk: cevap.reply.queue, hata: false });
      }
      return null;
    },
    [cekirdek],
  );

  const bak = useCallback(async () => {
    if (proje === null || bakiyor.current || document.hidden) {
      return;
    }
    bakiyor.current = true;
    try {
      await sor(proje, { kind: "look" });
    } catch {
      setOkunan((onceki) => ({
        proje,
        kuyruk: onceki?.proje === proje ? onceki.kuyruk : undefined,
        hata: true,
      }));
    }
    bakiyor.current = false;
  }, [proje, sor]);

  const simdiki = okunan?.proje === proje ? okunan : null;
  const kuyruk = simdiki?.kuyruk;
  const suruyor = suruyorMu(kuyruk?.run ?? null);
  const izleniyor = acik && sekmede;
  useEffect(() => {
    if (!izleniyor) {
      return;
    }
    void bak();
    const sayac = setInterval(() => void bak(), suruyor ? SURERKEN_MS : DURURKEN_MS);
    return () => clearInterval(sayac);
  }, [izleniyor, suruyor, bak]);

  // What was open or refused was about the other project.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another project is the reason
  useEffect(() => {
    setPencere(null);
    setEngel(null);
  }, [proje]);

  /** Does it, closes the dialog that asked for it, and says why when it cannot. */
  const yap = async (eylem: Eylem) => {
    if (proje === null || bekliyor) {
      return;
    }
    setBekliyor(true);
    setEngel(null);
    try {
      const ret = await sor(proje, eylem);
      if (ret === null) {
        setPencere(null);
      } else {
        setEngel({ tur: "ret", ret });
        void bak();
      }
    } catch (hata) {
      setEngel({ tur: "hata", neden: hata instanceof Error ? hata.message : String(hata) });
    }
    setBekliyor(false);
  };

  return {
    acik,
    onBolum: setAcik,
    kuyruk,
    okunamadi: simdiki?.hata ?? false,
    pencere,
    onPencere: (yeni) => {
      setEngel(null);
      setPencere(yeni);
    },
    engel,
    bekliyor,
    onKur: (setup) => void yap({ kind: "set_up", setup }),
    onKapat: () => void yap({ kind: "switch_off" }),
    onEkle: (branch) => void yap({ kind: "put", branch }),
    onCikar: (branch) => void yap({ kind: "take_out", branch }),
    onDene: (command) => void yap({ kind: "start", command }),
    onDurdur: () => void yap({ kind: "stop" }),
    onOnayla: ({ fingerprint }) => void yap({ kind: "approve", fingerprint }),
  };
}
