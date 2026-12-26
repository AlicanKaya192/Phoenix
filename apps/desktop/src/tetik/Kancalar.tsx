import { useState } from "react";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Hook } from "../protokol/uretilen/Hook";
import type { TriggerListing } from "../protokol/uretilen/TriggerListing";
import { KancaPenceresi, OnayPenceresi, type TetikIstegi } from "./KancaPenceresi";
import { useTetikMetinleri } from "./metinler";

interface KancalarProps {
  liste: TriggerListing;
  kilit: string | null;
  bekliyor: boolean;
  proje: string;
  projeler: readonly string[];
  onKlasorSec?: () => Promise<string | null>;
  onIste: TetikIstegi;
  /** The design's sample shows the dialog open. */
  ilkEkleme?: boolean;
}

/** The user's commands after what an agent did. */
export function Kancalar({
  liste,
  kilit,
  bekliyor,
  proje,
  projeler,
  onKlasorSec,
  onIste,
  ilkEkleme = false,
}: KancalarProps) {
  const m = useTetikMetinleri();
  const acik = liste.hooks_on && kilit === null;
  const [ekleniyor, setEkleniyor] = useState(ilkEkleme);
  const [duzenlenen, setDuzenlenen] = useState<Hook | null>(null);
  const [onaylanan, setOnaylanan] = useState<Hook | null>(null);
  const kapat = () => {
    setEkleniyor(false);
    setDuzenlenen(null);
  };
  return (
    <>
      <Grup
        baslik={m.kanca.baslik}
        ek={
          <>
            {!acik && <span className="tet-kapali">{m.kapali}</span>}
            <span className="sp" />
            <button
              type="button"
              className="lnk"
              disabled={kilit !== null}
              onClick={() => setEkleniyor(true)}
            >
              <Simge ad="plus" boyut={13} kalinlik={2} />
              {m.kanca.ekle}
            </button>
          </>
        }
      >
        <Satir ad={m.kanca.baslik} aciklama={m.kanca.aciklama} kilit={kilit}>
          <Anahtar
            acik={acik}
            etiket={m.kanca.baslik}
            bekliyor={bekliyor}
            onDegistir={(on) => void onIste({ kind: "switch_hooks", on })}
          />
        </Satir>
        {liste.hooks.length > 0 && (
          <>
            <div className="tet-satir tet-bas" aria-hidden="true">
              <span>{m.kanca.olay}</span>
              <span>{m.kanca.komut}</span>
              <span>{m.kanca.durum}</span>
            </div>
            <ul className="tet-liste">
              {liste.hooks.map((kanca) => (
                <KancaSatiri
                  key={kanca.id}
                  kanca={kanca}
                  onOnayla={() => setOnaylanan(kanca)}
                  onDuzenle={() => setDuzenlenen(kanca)}
                  onSil={() => void onIste({ kind: "remove_hook", id: kanca.id })}
                />
              ))}
            </ul>
          </>
        )}
        <p className="tet-dip">{m.kanca.dipnot}</p>
      </Grup>
      {(ekleniyor || duzenlenen) && (
        <KancaPenceresi
          kanca={duzenlenen ?? undefined}
          proje={proje}
          projeler={projeler}
          onKlasorSec={onKlasorSec}
          onIste={onIste}
          onKapat={kapat}
        />
      )}
      {onaylanan && (
        <OnayPenceresi kanca={onaylanan} onIste={onIste} onKapat={() => setOnaylanan(null)} />
      )}
    </>
  );
}

interface KancaSatiriProps {
  kanca: Hook;
  onOnayla: () => void;
  onDuzenle: () => void;
  onSil: () => void;
}

function KancaSatiri({ kanca, onOnayla, onDuzenle, onSil }: KancaSatiriProps) {
  const m = useTetikMetinleri();
  const { draft, approved, last } = kanca;
  const iyi = last === null || last.outcome.kind === "passed";
  return (
    <li>
      <div className="tet-satir">
        <span>{m.kanca.olaylar[draft.event]}</span>
        <span className="mono tet-kesik" title={draft.command}>
          {draft.command}
        </span>
        <span className="tet-durum">
          <span className={`st ${approved ? "rtn-ok" : "rtn-wait"}`}>
            <i />
            {approved ? m.kanca.onayli : m.kanca.onayBekliyor}
          </span>
          {approved && last && (
            <span className={iyi ? "faint" : "tet-kotu"}>
              {m.kanca.sonuclar[last.outcome.kind]}
            </span>
          )}
        </span>
        <KancaMenusu
          komut={draft.command}
          onOnayla={approved ? undefined : onOnayla}
          onDuzenle={onDuzenle}
          onSil={onSil}
        />
      </div>
      {last && last.output !== "" && (
        <details className="tet-cikti">
          <summary>{m.kanca.cikti}</summary>
          <pre className="mono">{last.output}</pre>
        </details>
      )}
    </li>
  );
}

interface KancaMenusuProps {
  komut: string;
  onOnayla?: () => void;
  onDuzenle: () => void;
  onSil: () => void;
}

function KancaMenusu({ komut, onOnayla, onDuzenle, onSil }: KancaMenusuProps) {
  const m = useTetikMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const ogeler = [
    ...(onOnayla ? [{ simge: "check", ad: m.kanca.onayla, is: onOnayla } as const] : []),
    { simge: "edit", ad: m.kanca.duzenle, is: onDuzenle } as const,
    { simge: "cop", ad: m.kanca.sil, is: onSil } as const,
  ];
  return (
    <div className="rtn-menu">
      <SimgeDugmesi
        ref={dugme}
        simge="dots"
        boyut={15}
        etiket={m.kanca.secenekler(komut)}
        onClick={degistir}
      />
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu"
          role="menu"
          aria-label={m.kanca.secenekler(komut)}
          onKeyDown={(olay) => oklarlaGez(olay, "[role=menuitem]")}
        >
          {ogeler.map((oge) => (
            <button
              key={oge.ad}
              type="button"
              role="menuitem"
              className="acilir-oge"
              onClick={() => {
                kapat();
                oge.is();
              }}
            >
              <Simge ad={oge.simge} boyut={15} />
              <span>{oge.ad}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
