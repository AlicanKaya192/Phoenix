import type { ReactNode } from "react";
import { klasorAdi } from "../../ortak/projeKlasoru";
import { Simge } from "../../ortak/Simge";
import { useKilitler } from "../../politika/kilitler";
import type { SavedRule } from "../../protokol/uretilen/SavedRule";
import { GevsetildiIsareti } from "../GevsetildiIsareti";
import { Anahtar, Grup, Satir } from "../parcalar";
import { ayarKimligi } from "./ayarYeri";
import { useGuvenlikMetinleri } from "./metinler";
import type { GuvenlikMetinleri } from "./metinler/tr";
import "./guvenlik.css";

const DAKIKA_MS = 60_000;
const SAAT_MS = 60 * DAKIKA_MS;

/** The agents' other shell tool goes by its own name, which says which shell it is. */
const KABUK_ARACI = "Bash";

/** Whole hours while there is at least one; the last hour in minutes, never "0 min". */
function kalanSure(kalanMs: number, m: GuvenlikMetinleri): string {
  return kalanMs >= SAAT_MS
    ? m.saatKaldi(Math.floor(kalanMs / SAAT_MS))
    : m.dakikaKaldi(Math.ceil(kalanMs / DAKIKA_MS));
}

interface KayitliIzinlerProps {
  acik: boolean;
  izinler: readonly SavedRule[];
  simdi: Date;
  onAcik?: (acik: boolean) => void;
  onKaldir?: (izin: SavedRule) => void;
  /** A change is being saved; the controls wait for the core's answer. */
  bekliyor?: boolean;
  /** Why the list could not be read or changed. */
  hata?: ReactNode;
  /** The design's sample: the list as it is with the switch on. */
  ornek?: boolean;
}

/** The permissions kept from the card, for one project and 24 hours (v4d.py `kayitli_izinler`). */
export function KayitliIzinler({
  acik,
  izinler,
  simdi,
  onAcik,
  onKaldir,
  bekliyor = false,
  hata,
  ornek = false,
}: KayitliIzinlerProps) {
  const m = useGuvenlikMetinleri();
  const { kayit: kilit } = useKilitler();
  // One that ran out while the page was open no longer holds; the core drops it too.
  const gecerli = izinler.filter((izin) => izin.expires_at_ms > simdi.getTime());
  const not = ornek ? m.ornekNotu : !acik && m.uygulanmiyor;
  return (
    <>
      <Grup baslik={m.kapaliGelir}>
        <Satir
          ad={m.kaydetmeyeIzinVer}
          aciklama={m.kaydetmeyeIzinVerAciklama}
          isaret={acik && <GevsetildiIsareti />}
          kimlik={ayarKimligi("kayitli")}
          kilit={kilit}
        >
          <Anahtar
            acik={acik}
            etiket={m.kaydetmeyeIzinVer}
            onDegistir={onAcik}
            bekliyor={bekliyor}
          />
        </Satir>
      </Grup>
      {hata}
      {gecerli.length > 0 && (
        <Grup
          baslik={m.kayitliIzin(gecerli.length)}
          ek={
            not && (
              <>
                <span className="sp" />
                <span className="ki-ornek">{not}</span>
              </>
            )
          }
        >
          <table className="ki-tablo" aria-label={m.kayitliIzinler}>
            <thead>
              <tr className="ki-satir ki-bas">
                <th scope="col">{m.kalip}</th>
                <th scope="col">{m.arac}</th>
                <th scope="col">{m.proje}</th>
                <th scope="col">{m.sure}</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {gecerli.map((izin) => (
                <tr className="ki-satir" key={izin.id}>
                  <td className="mono ki-kalip">{izin.pattern}</td>
                  <td className="ki-soluk">{izin.tool === KABUK_ARACI ? m.kabuk : izin.tool}</td>
                  <td className="ki-soluk ki-proje" title={izin.project}>
                    {klasorAdi(izin.project)}
                  </td>
                  <td className="faint">{kalanSure(izin.expires_at_ms - simdi.getTime(), m)}</td>
                  <td className="ki-eylem">
                    <button
                      type="button"
                      className="btn2 danger ki-kaldir"
                      aria-label={m.izniKaldir(izin.pattern)}
                      disabled={bekliyor}
                      onClick={() => onKaldir?.(izin)}
                    >
                      {m.kaldir}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Grup>
      )}
      <div className="note2">
        <Simge ad="shield" boyut={14} />
        {m.kayitNotu}
      </div>
    </>
  );
}
