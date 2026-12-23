import { useZaman } from "../devir/baglam";
import type { Kopma, YenidenBaglandi } from "../durum/sohbet";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useKopmaMetinleri } from "./metinler";

function Ayrac({
  simge,
  renk,
  metin,
  anMs,
}: {
  simge: SimgeAdi;
  renk: string;
  metin: string;
  anMs: number;
}) {
  const zaman = useZaman();
  return (
    <div className="handoff">
      <span className="hl" />
      <Simge ad={simge} boyut={14} renk={renk} />
      <span>{metin}</span>
      <span className="faint">{zaman(new Date(anMs))}</span>
      <span className="hl" />
    </div>
  );
}

/** Where the agent's process ended without being told to. */
export function KopmaAyraci({ kopma }: { kopma: Kopma }) {
  const m = useKopmaMetinleri();
  return (
    <Ayrac
      simge="alert"
      renk="var(--err)"
      metin={m.kapandi(AJAN_ADLARI[kopma.ajan].ad)}
      anMs={kopma.anMs}
    />
  );
}

export function BaglantiAyraci({ baglanti }: { baglanti: YenidenBaglandi }) {
  const m = useKopmaMetinleri();
  return (
    <Ayrac
      simge="loop"
      renk="var(--ok)"
      metin={m.yenidenBaglandi(baglanti.kayit)}
      anMs={baglanti.anMs}
    />
  );
}

/** Beside a call nobody knows the end of. */
export function YaridaRozeti() {
  return <span className="x4a-flag kop-rozet">{useKopmaMetinleri().yaridaKaldi}</span>;
}
