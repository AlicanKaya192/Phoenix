import { type ReactNode, type RefObject, useContext } from "react";
import { DilBaglami } from "../../dil/dil";
import type { VaultMetinleri } from "../metinler";
import { useVaultMetinleri } from "../metinler";
import { gunYazisi } from "./gunYazisi";
import type { HaritaVerisi, Kume } from "./veri";

const EN_COK_SATIR = 60;
const SON_DEGISEN = 7;

/** What a group is called; one of two folders with the same name carries its whole path. */
export function kumeAdi(kume: Kume, hepsi: readonly Kume[], m: VaultMetinleri): string {
  const { klasor } = kume;
  if (klasor === null) {
    return m.digerKlasorler;
  }
  if (klasor === "") {
    return m.anaKlasor;
  }
  const sonu = (yol: string) => yol.slice(yol.lastIndexOf("/") + 1);
  const tek = hepsi.filter((bu) => bu.klasor && sonu(bu.klasor) === sonu(klasor)).length === 1;
  return tek ? sonu(klasor) : klasor;
}

interface HaritaPaneliProps {
  veri: HaritaVerisi;
  secili: number | null;
  odak: number | null;
  arama: string;
  eslesenler: readonly number[] | null;
  /** Takes the focus when a press replaces the list it was on. */
  baslikRef: RefObject<HTMLHeadingElement | null>;
  onSec: (not: number | null) => void;
  onKume: (kume: number | null) => void;
  onNotAc: (not: number) => void;
  onAramayiTemizle: () => void;
}

/** The list beside the map: everything the map shows, for the eye and for the keyboard. */
export function HaritaPaneli(ozellikler: HaritaPaneliProps) {
  const { veri, secili, odak, eslesenler } = ozellikler;
  if (veri.yollar.length > 0) {
    if (secili !== null) {
      return <SeciliNot {...ozellikler} secili={secili} />;
    }
    if (eslesenler) {
      return <Eslesenler {...ozellikler} eslesenler={eslesenler} />;
    }
    const kume = odak === null ? undefined : veri.kumeler[odak];
    if (kume) {
      return <KumeNotlari {...ozellikler} kume={kume} />;
    }
  }
  return <Kumeler {...ozellikler} />;
}

const yenidenEskiye =
  ({ gun, baglar }: HaritaVerisi) =>
  (a: number, b: number) =>
    (gun[a] ?? 0) - (gun[b] ?? 0) || (baglar[b]?.length ?? 0) - (baglar[a]?.length ?? 0) || a - b;

function Kumeler({ veri, baslikRef, onSec, onKume }: HaritaPaneliProps) {
  const m = useVaultMetinleri();
  const sonDegisenler = veri.yollar
    .map((_, not) => not)
    .sort(yenidenEskiye(veri))
    .slice(0, SON_DEGISEN);
  return (
    <>
      <h2 ref={baslikRef} tabIndex={-1}>
        {m.kumeler}
      </h2>
      {veri.yollar.length === 0 ? (
        <p className="vh-bilgi">{m.kumelerBos}</p>
      ) : (
        <>
          <ul className="vh-liste">
            {veri.kumeler.map((kume, sira) => (
              <li key={kume.klasor}>
                <button type="button" className="vh-satir" onClick={() => onKume(sira)}>
                  <i className="vh-ton" style={{ background: tonu(sira) }} />
                  <span>{kumeAdi(kume, veri.kumeler, m)}</span>
                  <span className="vh-say">{m.sayi(kume.notlar.length)}</span>
                </button>
              </li>
            ))}
          </ul>
          <NotListesi baslik={m.sonDegisenler} veri={veri} notlar={sonDegisenler} onSec={onSec} />
        </>
      )}
    </>
  );
}

/** The tone of a group, by its place among the groups. */
export function tonu(kume: number): string {
  return `var(--vault-ton-${kume + 1})`;
}

function KumeNotlari({ veri, kume, baslikRef, onSec, onKume }: HaritaPaneliProps & { kume: Kume }) {
  const m = useVaultMetinleri();
  return (
    <>
      <button type="button" className="vh-geri" onClick={() => onKume(null)}>
        {m.kumelereDon}
      </button>
      <h2 ref={baslikRef} tabIndex={-1}>
        {kumeAdi(kume, veri.kumeler, m)}
      </h2>
      <p className="vh-bilgi">{m.kumeOzeti(kume.notlar.length, kume.hafta)}</p>
      <NotListesi
        baslik={m.notlar}
        yani={m.sonDegisenOnce}
        veri={veri}
        notlar={[...kume.notlar].sort(yenidenEskiye(veri))}
        onSec={onSec}
      />
    </>
  );
}

function Eslesenler({
  veri,
  arama,
  eslesenler,
  baslikRef,
  onSec,
  onAramayiTemizle,
}: HaritaPaneliProps & { eslesenler: readonly number[] }) {
  const m = useVaultMetinleri();
  return (
    <>
      <h2 ref={baslikRef} tabIndex={-1}>
        {m.arama}
      </h2>
      {eslesenler.length === 0 ? (
        <>
          <p className="vh-bilgi">{m.aramaBos(arama)}</p>
          <button type="button" className="btn2" onClick={onAramayiTemizle}>
            {m.aramayiTemizle}
          </button>
        </>
      ) : (
        <NotListesi
          baslik={m.eslesenNotlar}
          yani={m.sayi(eslesenler.length)}
          veri={veri}
          notlar={eslesenler}
          onSec={onSec}
        />
      )}
    </>
  );
}

function SeciliNot({
  veri,
  secili,
  baslikRef,
  onSec,
  onNotAc,
}: HaritaPaneliProps & { secili: number }) {
  const m = useVaultMetinleri();
  const dil = useContext(DilBaglami);
  const kume = veri.kumeler[veri.kume[secili] ?? 0];
  const bagli = veri.baglar[secili] ?? [];
  return (
    <>
      <div className="vh-kart">
        <span className="vh-ust">{m.seciliNot}</span>
        <h2 ref={baslikRef} tabIndex={-1}>
          {veri.adlar[secili]}
        </h2>
        <dl>
          <dt>{m.klasor}</dt>
          <dd>{kume && kumeAdi(kume, veri.kumeler, m)}</dd>
          <dt>{m.degisti}</dt>
          <dd>{gunYazisi(veri.gun[secili] ?? 0, dil)}</dd>
          <dt>{m.bag}</dt>
          <dd>{m.sayi(bagli.length)}</dd>
        </dl>
        <div className="vh-dugmeler">
          <button type="button" className="btn2 pri" onClick={() => onNotAc(secili)}>
            {m.notuAc}
            <kbd>Enter</kbd>
          </button>
          <button type="button" className="btn2" onClick={() => onSec(null)}>
            {m.secimiBirak}
            <kbd>Esc</kbd>
          </button>
        </div>
      </div>
      <NotListesi
        baslik={m.bagliNotlar}
        yani={m.sayi(bagli.length)}
        veri={veri}
        notlar={[...bagli].sort(
          (a, b) => (veri.baglar[b]?.length ?? 0) - (veri.baglar[a]?.length ?? 0) || a - b,
        )}
        onSec={onSec}
      />
    </>
  );
}

interface NotListesiProps {
  baslik: string;
  yani?: ReactNode;
  veri: HaritaVerisi;
  notlar: readonly number[];
  onSec: (not: number) => void;
}

function NotListesi({ baslik, yani, veri, notlar, onSec }: NotListesiProps) {
  const m = useVaultMetinleri();
  return (
    <>
      <h3>
        {baslik}
        {yani && <span>{yani}</span>}
      </h3>
      <ul className="vh-liste">
        {notlar.slice(0, EN_COK_SATIR).map((not) => (
          <li key={veri.yollar[not]}>
            <button type="button" className="vh-satir" onClick={() => onSec(not)}>
              <span>{veri.adlar[not]}</span>
              <span className="vh-say">{m.bagSayisi(veri.baglar[not]?.length ?? 0)}</span>
            </button>
          </li>
        ))}
      </ul>
      {notlar.length > EN_COK_SATIR && <p className="vh-bilgi">{m.ilkler(EN_COK_SATIR)}</p>}
    </>
  );
}
