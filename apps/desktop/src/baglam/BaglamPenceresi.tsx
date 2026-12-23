import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { kisaSayi, kisaSayiOndalikli } from "../ortak/sayi";
import type { ContextItem } from "../protokol/uretilen/ContextItem";
import type { ContextPart } from "../protokol/uretilen/ContextPart";
import { useSohbetMetinleri } from "../sohbet/metinler";
import type { Baglam, BaglamDokumu } from "./dokum";
import { useBaglamMetinleri } from "./metinler";
import type { BaglamMetinleri } from "./metinler/tr";
import "./baglam.css";

const SONRADAN = "_deferred";
const OTOMATIK = "otomatik";
/** Claude Code takes nothing below the first. */
const ESIKLER = [100_000, 200_000, 300_000, 500_000, 750_000];

export interface EsikSecimi {
  /** `null` leaves the point to the agent. */
  secili: number | null;
  onSec: (tokens: number | null) => void;
}

interface BaglamPenceresiProps {
  baglam: Baglam | null;
  ajan: AjanTuru;
  /** The chat has not started, so there is nothing to measure. */
  yeniSohbet?: boolean;
  /** Has the agent sum the chat up; absent for one that cannot be told to. */
  onSikistir?: () => void;
  /** Where the agent sums chats up by itself; absent for one that takes no such point. */
  esik?: EsikSecimi;
}

/** What fills the chat's context, as the agent's own program shows it. */
export function BaglamPenceresi({
  baglam,
  ajan,
  yeniSohbet,
  onSikistir,
  esik,
}: BaglamPenceresiProps) {
  const m = useBaglamMetinleri();
  const kok = useRef<HTMLDivElement>(null);
  const dokum = baglam?.dokum;
  const kalan = baglam && dokum?.esik ? dokum.esik - baglam.kullanilan : 0;
  useEffect(() => {
    kok.current?.focus();
  }, []);

  return (
    <div ref={kok} className="bag" role="dialog" aria-label={m.baslik} tabIndex={-1}>
      <div className="bag-bas">
        <b>{m.baslik}</b>
        {baglam && (
          <>
            <span>{m.kullanilmis(baglam.yuzde)}</span>
            <span className="bag-sag">
              {kisaSayiOndalikli(baglam.kullanilan)} / {kisaSayi(baglam.pencere)}
            </span>
          </>
        )}
      </div>
      {!baglam && <p className="bag-not">{yeniSohbet ? m.yeniSohbet : m.olculmedi}</p>}
      {baglam && <Cubuk baglam={baglam} />}
      {baglam && esik && <Esik esik={esik} enCok={ajan === "claude" ? null : baglam.pencere} />}
      {baglam && dokum && (
        <div className="bag-ic">
          <Satirlar dokum={dokum} pencere={baglam.pencere} />
          <Listeler dokum={dokum} />
        </div>
      )}
      {baglam && !dokum && <p className="bag-not">{m.dokumYok(AJAN_ADLARI[ajan].urun)}</p>}
      {baglam && (kalan > 0 || onSikistir) && (
        <div className="bag-alt">
          <span>{kalan > 0 && m.esige(kisaSayi(kalan))}</span>
          {onSikistir && <IkincilDugme onClick={onSikistir}>{m.sikistir}</IkincilDugme>}
        </div>
      )}
    </div>
  );
}

/** Claude's window is told as the picked point, so it does not say which ones it could take. */
function Esik({ esik, enCok }: { esik: EsikSecimi; enCok: number | null }) {
  const m = useBaglamMetinleri();
  const uygun = ESIKLER.filter((tokens) => enCok === null || tokens < enCok);
  const hepsi = [...new Set([...uygun, ...(esik.secili ? [esik.secili] : [])])].sort(
    (bir, oteki) => bir - oteki,
  );
  return (
    <div className="bag-esik">
      <div>
        <span>{m.esik}</span>
        <AcilirSecim
          etiket={m.esik}
          secenekler={[
            { deger: OTOMATIK, ad: m.esikOtomatik },
            ...hepsi.map((tokens) => ({ deger: String(tokens), ad: kisaSayi(tokens) })),
          ]}
          secili={esik.secili === null ? OTOMATIK : String(esik.secili)}
          onSec={(deger) => esik.onSec(deger === OTOMATIK ? null : Number(deger))}
        />
      </div>
      <p>{m.esikAciklama}</p>
    </div>
  );
}

function sirali(parcalar: readonly ContextPart[], tur: ContextPart["kind"]): ContextPart[] {
  return parcalar
    .filter((parca) => parca.kind === tur && parca.tokens > 0)
    .sort((bir, oteki) => oteki.tokens - bir.tokens);
}

function parcaAdi(m: BaglamMetinleri, parca: ContextPart): string {
  const kimlik = parca.id.replace(/^compact_buffer$/, "autocompact_buffer");
  const asil = kimlik.endsWith(SONRADAN) ? kimlik.slice(0, -SONRADAN.length) : kimlik;
  const adlar: Readonly<Record<string, string>> = m.parcalar;
  return Object.hasOwn(adlar, asil) ? (adlar[asil] ?? parca.name) : parca.name;
}

function Cubuk({ baglam }: { baglam: Baglam }) {
  const parcalar = baglam.dokum?.parcalar ?? [];
  const dolu = sirali(parcalar, "used");
  const pay = (tokens: number): CSSProperties => ({
    width: `${Math.min(100, (tokens / Math.max(1, baglam.pencere)) * 100)}%`,
  });
  return (
    <div className="bag-cubuk" aria-hidden="true">
      {dolu.map((parca) => (
        <i key={parca.id} data-parca={parca.id} style={pay(parca.tokens)} />
      ))}
      {dolu.length === 0 && <i data-parca="messages" style={pay(baglam.kullanilan)} />}
      <span />
      {sirali(parcalar, "buffer").map((parca) => (
        <i key={parca.id} data-parca="buffer" style={pay(parca.tokens)} />
      ))}
    </div>
  );
}

function Satirlar({ dokum, pencere }: { dokum: BaglamDokumu; pencere: number }) {
  const m = useBaglamMetinleri();
  const s = useSohbetMetinleri();
  const yuzde = (tokens: number) =>
    s.yuzde(Math.round((tokens / Math.max(1, pencere)) * 1000) / 10);
  const satirlar = (["used", "buffer", "free"] as const).flatMap((tur) =>
    sirali(dokum.parcalar, tur),
  );
  return (
    <ul className="bag-satirlar">
      {satirlar.map((parca) => (
        <li key={parca.id}>
          <i data-parca={parca.kind === "used" ? parca.id : parca.kind} aria-hidden="true" />
          <span className="bag-ad">{parcaAdi(m, parca)}</span>
          <span>{kisaSayiOndalikli(parca.tokens)}</span>
          <span className="bag-yuzde">{yuzde(parca.tokens)}</span>
        </li>
      ))}
      {sirali(dokum.parcalar, "deferred").map((parca) => (
        <li key={parca.id} className="bag-sonradan">
          <i data-parca="deferred" aria-hidden="true" />
          <span className="bag-ad">{`${parcaAdi(m, parca)} · ${m.sonradan}`}</span>
          <span>{kisaSayiOndalikli(parca.tokens)}</span>
          <span className="bag-yuzde" />
        </li>
      ))}
    </ul>
  );
}

function Listeler({ dokum: { listeler } }: { dokum: BaglamDokumu }) {
  const m = useBaglamMetinleri();
  const hepsi: [string, ContextItem[]][] = listeler
    ? [
        [m.parcalar.mcp_tools, listeler.mcp_tools],
        [m.parcalar.memory_files, listeler.memory_files],
        [m.parcalar.custom_agents, listeler.agents],
        [m.parcalar.skills, listeler.skills],
      ]
    : [];
  const dolular = hepsi.filter(([, ogeler]) => ogeler.length > 0);
  return (
    dolular.length > 0 && (
      <div className="bag-listeler">
        {dolular.map(([ad, ogeler]) => (
          <Liste key={ad} ad={ad} ogeler={ogeler} />
        ))}
      </div>
    )
  );
}

function Liste({ ad, ogeler }: { ad: string; ogeler: ContextItem[] }) {
  const [acik, setAcik] = useState(false);
  const kimlik = useId();
  const sirada = [...ogeler].sort((bir, oteki) => oteki.tokens - bir.tokens);
  return (
    <section>
      <button
        type="button"
        className="bag-liste"
        aria-expanded={acik}
        aria-controls={kimlik}
        onClick={() => setAcik(!acik)}
      >
        <Simge ad="chev" boyut={13} />
        <span>{ad}</span>
        <span className="bag-sayi">{ogeler.length}</span>
      </button>
      <div id={kimlik} className="bag-govde" inert={!acik}>
        <ul>
          {sirada.map((oge) => (
            <li key={`${oge.from} ${oge.name}`}>
              <span className="bag-ad" title={oge.name}>
                {oge.name}
              </span>
              {oge.from && <span className="bag-kaynak">{oge.from}</span>}
              <span>{kisaSayiOndalikli(oge.tokens)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
