import { useEffect, useState } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import type { Istemci } from "../protokol/istemci";
import type { SearchResult } from "../protokol/uretilen/SearchResult";
import { type AramaDurumu, AramaPenceresi, type AramaSonucu } from "./AramaPenceresi";

/** A pause this long in the typing starts a search. */
const BEKLEME_MS = 150;

/** What the window knows of a session a result is in. */
export interface AranacakOturum {
  kimlik: string;
  baslik: string;
  ajan: AjanTuru;
  /** The key of the project it belongs to; a session in a worktree has its project's. */
  cwd: string;
  sonOlayMs: number;
}

interface CanliAramaProps {
  cekirdek: Pick<Istemci, "istek">;
  /** The session a result is in; `null` for one the window does not list. */
  oturumBul: (sonuc: SearchResult, cliOturumu: boolean) => AranacakOturum | null;
  proje: { ad: string; yol: string } | null;
  onAc: (oturum: string, seq: number) => void;
  onKapat: () => void;
  simdi: Date;
}

/** The search dialog with the core behind it. */
export function CanliArama({ cekirdek, oturumBul, proje, onAc, onKapat, simdi }: CanliAramaProps) {
  const [sorgu, setSorgu] = useState("");
  const [cevap, setCevap] = useState<{ kendi: SearchResult[]; cli: SearchResult[] } | null>(null);
  const [durum, setDurum] = useState<AramaDurumu>("bos");
  const [secili, setSecili] = useState(0);
  const [yalnizProje, setYalnizProje] = useState(false);
  const [ajan, setAjan] = useState<AjanTuru | null>(null);
  const aranan = sorgu.trim();

  useEffect(() => {
    if (aranan === "") {
      setDurum("bos");
      setCevap(null);
      return;
    }
    let gecerli = true;
    setDurum("araniyor");
    const zamanlayici = setTimeout(async () => {
      try {
        const gelen = await cekirdek.istek({
          method: "search_sessions",
          params: { query: aranan },
        });
        // An answer to words that have changed since is not shown.
        if (gecerli && gelen.type === "search_results") {
          setCevap({ kendi: gelen.results, cli: gelen.in_agent_history });
          setSecili(0);
          setDurum("hazir");
        }
      } catch {
        if (gecerli) {
          setCevap(null);
          setDurum("hata");
        }
      }
    }, BEKLEME_MS);
    return () => {
      gecerli = false;
      clearTimeout(zamanlayici);
    };
  }, [aranan, cekirdek]);

  const sonuclar: (AramaSonucu & { cwd: string })[] = [
    ...(cevap?.kendi.map((sonuc) => [sonuc, false] as const) ?? []),
    ...(cevap?.cli.map((sonuc) => [sonuc, true] as const) ?? []),
  ]
    .flatMap(([sonuc, cliOturumu]) => {
      const oturum = oturumBul(sonuc, cliOturumu);
      return oturum === null
        ? []
        : [
            {
              kimlik: oturum.kimlik,
              seq: sonuc.seq,
              baslik: oturum.baslik,
              ajan: oturum.ajan,
              cwd: oturum.cwd,
              // The CLI's transcript has no time of its own for a message.
              anMs: cliOturumu ? oturum.sonOlayMs : sonuc.at_ms,
              parcalar: sonuc.snippet,
            },
          ];
    })
    .filter(
      (sonuc) =>
        (!yalnizProje || sonuc.cwd === proje?.yol) && (ajan === null || sonuc.ajan === ajan),
    )
    .sort((a, b) => b.anMs - a.anMs);

  return (
    <AramaPenceresi
      sorgu={sorgu}
      onSorgu={setSorgu}
      durum={durum}
      sonuclar={sonuclar}
      secili={Math.min(secili, Math.max(0, sonuclar.length - 1))}
      onSecili={setSecili}
      proje={proje?.ad ?? null}
      yalnizProje={yalnizProje}
      onYalnizProje={setYalnizProje}
      ajan={ajan}
      onAjan={setAjan}
      onAc={(sonuc) => onAc(sonuc.kimlik, sonuc.seq)}
      onKapat={onKapat}
      simdi={simdi}
    />
  );
}
