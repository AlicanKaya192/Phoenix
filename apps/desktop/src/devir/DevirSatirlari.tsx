import { type ReactNode, useContext, useState } from "react";
import { birlestir } from "../dil/dil";
import type { DevirSonucu } from "../durum/devir";
import type { DevredilenIs, GelenDevir, GidenDevir } from "../durum/sohbet";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru, AVATAR_RENGI } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { AjanMesaji } from "../sohbet/AjanMesaji";
import { DevirBaglami, useZaman } from "./baglam";
import "./devir.css";
import { useDevirMetinleri } from "./metinler";

/** A shared reply longer than this is folded until the user asks for all of it. */
const KISA_CEVAP = 280;

const kalin = (ad: ReactNode) => <b>{ad}</b>;

interface IkiAvatarProps {
  kimden: AjanTuru;
  kime: AjanTuru;
  halka: string;
}

export function IkiAvatar({ kimden, kime, halka }: IkiAvatarProps) {
  return (
    <>
      <AjanLogosu tur={kimden} boyut={20} halka={halka} />
      <Simge ad="arrow" boyut={14} />
      <AjanLogosu tur={kime} boyut={20} halka={halka} />
    </>
  );
}

/** Work this chat handed to another, and how that went. */
export function GidenDevirSatiri({ devir }: { devir: GidenDevir }) {
  const m = useDevirMetinleri();
  const { sonuc: sonucu } = useContext(DevirBaglami);
  const zaman = useZaman();
  const sonuc = sonucu(devir);
  const kimden = kalin(AJAN_ADLARI[devir.kimden].ad);
  const kimeAdi = AJAN_ADLARI[devir.kime].ad;
  const alici =
    devir.kime === devir.kimden ? m.baskaOturuma(kimeAdi, kalin) : m.aliciya(kimeAdi, kalin);
  const cumle = { bekliyor: m.devrediyor, teslim: m.devretti, hata: m.devredemedi }[
    sonuc?.durum ?? "bekliyor"
  ];
  return (
    <div className="dev-satir">
      <div className="handoff">
        <span className="hl" />
        <IkiAvatar kimden={devir.kimden} kime={devir.kime} halka="var(--bg)" />
        <span>{birlestir(cumle(kimden, alici))}</span>
        <span className="dev-zaman">{zaman(new Date(devir.anMs))}</span>
        <span className="hl" />
      </div>
      {sonuc && <DevirKarti devir={devir} sonuc={sonuc} />}
    </div>
  );
}

function DevirKarti({ devir, sonuc }: { devir: GidenDevir; sonuc: DevirSonucu }) {
  const m = useDevirMetinleri();
  const { baslik, onAc, onYenidenDevret } = useContext(DevirBaglami);
  const zaman = useZaman();
  const { durum, not, teslimMs, surduruldu } = sonuc;
  const teslimAni = new Date(teslimMs ?? devir.anMs);
  const teslimCumlesi = surduruldu ? m.surdurulduCumlesi : m.teslimCumlesi;
  const cumle = {
    bekliyor: m.beklemeCumlesi,
    teslim: teslimCumlesi(zaman(teslimAni), teslimAni),
    hata: m.hataCumlesi,
  }[durum];
  return (
    <div className={`dev-kart dev-${durum}`}>
      <div className="dev-kbas">
        <DurumRozeti durum={durum} />
        <b>{baslik(devir.alici) ?? AJAN_ADLARI[devir.kime].ad}</b>
        {durum === "hata" ? (
          <button
            type="button"
            className="btn2 dev-kucuk"
            onClick={() => onYenidenDevret(devir, not)}
          >
            {m.yenidenDevret}
          </button>
        ) : (
          <button type="button" className="lnk" onClick={() => onAc(devir.alici)}>
            {m.aliciyiAc}
            <Simge ad="dis" boyut={13} />
          </button>
        )}
      </div>
      <p>{cumle}</p>
      {not.trim() !== "" && (
        <p>
          <span className="dev-not">{m.not}</span>
          {not}
        </p>
      )}
    </div>
  );
}

function DurumRozeti({ durum }: { durum: DevirSonucu["durum"] }) {
  const m = useDevirMetinleri();
  return (
    <span className={`dev-rozet dev-r-${durum}`}>
      {durum === "teslim" && <Simge ad="check" boyut={13} kalinlik={2.4} />}
      {durum === "bekliyor" && <i />}
      {durum === "hata" && <Simge ad="alert" boyut={13} kalinlik={2} />}
      {{ teslim: m.teslimEdildi, bekliyor: m.bekliyor, hata: m.teslimEdilemedi }[durum]}
    </span>
  );
}

/** Work another chat handed to this one, once it reached the agent. */
export function GelenDevirKarti({ devir }: { devir: GelenDevir }) {
  const m = useDevirMetinleri();
  const { baslik, onAc } = useContext(DevirBaglami);
  const zaman = useZaman();
  const [acik, setAcik] = useState(false);
  const { kimden, cevap, not } = devir;
  const gonderenBasligi = baslik(devir.gonderen);
  const uzun = (cevap?.length ?? 0) > KISA_CEVAP;
  return (
    <section
      className="dev-gelen"
      style={{ borderLeftColor: AVATAR_RENGI[kimden] }}
      aria-label={m.gelen(AJAN_ADLARI[kimden].ad)}
    >
      <div className="dev-gbas">
        <IkiAvatar kimden={kimden} kime={devir.kime} halka="var(--surface)" />
        <b>{m.gelen(AJAN_ADLARI[kimden].ad)}</b>
        {gonderenBasligi !== null && (
          <button type="button" className="lnk" onClick={() => onAc(devir.gonderen)}>
            <span>{gonderenBasligi}</span>
            <Simge ad="dis" boyut={13} />
          </button>
        )}
        <span className="sp" />
        <span className="dev-zaman">{zaman(new Date(devir.anMs))}</span>
      </div>
      {not.trim() !== "" && (
        <div>
          <span className="dev-etiket">{m.not}</span>
          <p>{not}</p>
        </div>
      )}
      {cevap !== null && (
        <VeriKutusu
          metin={cevap}
          kisaltilmis={uzun && !acik}
          ek={
            uzun && (
              <button
                type="button"
                className="lnk"
                aria-expanded={acik}
                onClick={() => setAcik(!acik)}
              >
                {acik ? m.dahaAz : m.tamaminiGoster}
              </button>
            )
          }
        />
      )}
      <span className="dev-yardim dev-kilit">
        <Simge ad="lock" boyut={13} />
        {m.kimlikNotu}
      </span>
    </section>
  );
}

interface VeriKutusuProps {
  metin: string;
  kisaltilmis?: boolean;
  ek?: ReactNode;
}

/** A teammate's reply, framed as the data it is. */
export function VeriKutusu({ metin, kisaltilmis = false, ek }: VeriKutusuProps) {
  const m = useDevirMetinleri();
  return (
    <div className="dev-veri">
      <div className="dev-vbas">
        <span className="tag">{m.veri}</span>
        <span>{m.talimatDegil}</span>
        <span className="sp" />
        {ek}
      </div>
      <div className={kisaltilmis ? "dev-vmetin kisa" : "dev-vmetin"}>
        <AjanMesaji metin={metin} />
      </div>
    </div>
  );
}

/** Work waiting for this chat's turn to end, above the composer. */
export function BekleyenDevirler({ isler }: { isler: readonly DevredilenIs[] }) {
  const m = useDevirMetinleri();
  return (
    <section className="x4a-queue" aria-label={m.siradaDevir(isler.length)}>
      <div className="x4a-qhead">
        <b>{m.siradaDevir(isler.length)}</b>
      </div>
      <ul className="x4a-qlist">
        {isler.map((is) => (
          <li className="x4a-qrow dev-sira" key={is.devirKimligi}>
            <IkiAvatar kimden={is.kimden} kime={is.kime} halka="var(--surface)" />
            <b>{m.gelen(AJAN_ADLARI[is.kimden].ad)}</b>
            <span className="x4a-qt">{is.not}</span>
            <DurumRozeti durum="bekliyor" />
          </li>
        ))}
      </ul>
      <div className="x4a-qfoot">{m.siraNotu}</div>
    </section>
  );
}
