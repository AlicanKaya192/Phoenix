import { useCallback, useEffect, useMemo, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { neden } from "../ayarlar/neden";
import type { Istemci } from "../protokol/istemci";
import type { MemoryFinding } from "../protokol/uretilen/MemoryFinding";
import type { MemoryListing } from "../protokol/uretilen/MemoryListing";
import type { MemoryRequest } from "../protokol/uretilen/MemoryRequest";
import { HafizaSayfasi } from "./HafizaSayfasi";
import { hafizaSorucu } from "./istek";
import { useHafizaMetinleri } from "./metinler";

interface CanliHafizaProps {
  cekirdek: Pick<Istemci, "istek">;
  /** Leaves the settings for a message of a session. */
  onMesajaGit?: (oturum: string, seq: number) => void;
  simdi?: () => Date;
}

/** The memory's page with the core behind it; it shows what the core holds, never the unsaved choice. */
export function CanliHafiza({ cekirdek, onMesajaGit, simdi = () => new Date() }: CanliHafizaProps) {
  const m = useHafizaMetinleri();
  const { okunamadi } = useAyarMetinleri();
  const sor = useMemo(() => hafizaSorucu(cekirdek), [cekirdek]);
  const [liste, setListe] = useState<MemoryListing | null>(null);
  const [bulgular, setBulgular] = useState<MemoryFinding[] | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const oku = useCallback(
    async (project: string | null) => {
      const cevap = await sor({ ask: "list", project });
      if (cevap.reply === "listing") {
        setListe(cevap.listing);
      }
    },
    [sor],
  );

  useEffect(() => {
    oku(null).catch((sorun: unknown) => setHata({ baslik: okunamadi, neden: neden(sorun) }));
  }, [oku, okunamadi]);

  const dene = async (is: () => Promise<void>) => {
    setBekliyor(true);
    setHata(null);
    try {
      await is();
    } catch (sorun) {
      setHata({ baslik: m.yapilamadi, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  };

  /** Asks for a change, then reads back what there is. */
  const degistir = (istek: MemoryRequest) =>
    dene(async () => {
      const cevap = await sor(istek);
      await oku(liste?.project ?? null);
      if (cevap.reply === "changed") {
        setHata({ baslik: m.yapilamadi, neden: m.degisti });
      }
    });

  const denetle = (project: string) =>
    dene(async () => {
      const cevap = await sor({ ask: "lint", project });
      if (cevap.reply === "findings") {
        setBulgular(cevap.findings);
      }
      await oku(project);
    });

  const hataKarti = hata && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />;
  if (!liste) {
    return hataKarti;
  }
  return (
    <HafizaSayfasi
      cekirdek={cekirdek}
      // Another project's rows are other rows.
      key={liste.project}
      liste={liste}
      bulgular={bulgular}
      bekliyor={bekliyor}
      hata={hataKarti}
      simdi={simdi()}
      eylemler={{
        ayarla: (settings) => void degistir({ ask: "set_settings", settings }),
        projeSec: (project) => {
          setBulgular(null);
          void dene(() => oku(project));
        },
        cevapla: ({ id, fingerprint }, keep) =>
          void degistir({ ask: "answer", id, fingerprint, keep }),
        sil: ({ id }) => void degistir({ ask: "delete", id }),
        geriGetir: ({ id, fingerprint }) => void degistir({ ask: "restore", id, fingerprint }),
        birlesmeyiGeriAl: ({ id }) => void degistir({ ask: "undo_merge", id }),
        denetle: () => {
          if (liste.project !== null) {
            void denetle(liste.project);
          }
        },
        mesajaGit: onMesajaGit,
      }}
    />
  );
}
