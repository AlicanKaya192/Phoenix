import { type ReactNode, useContext } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { Acilir, Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { Simge } from "../ortak/Simge";
import type { BackupCare } from "../protokol/uretilen/BackupCare";
import type { BackupEntry } from "../protokol/uretilen/BackupEntry";
import type { BackupListing } from "../protokol/uretilen/BackupListing";
import { boyutMetni } from "../yerel/modeller";
import { useYedekMetinleri, type YedekMetinleri } from "./metinler";
import "./yedek.css";
import { useKucukZaman, useYedekZamani } from "./zaman";

interface YedekSayfasiProps {
  liste: BackupListing;
  /** The last backup was stopped because of what the scan found. */
  yazilmayan?: { at: number; yer: number } | null;
  onYedekle?: () => void;
  onGeriYukle?: (yedek: BackupEntry) => void;
  onBulgu?: () => void;
  onKlasorSec?: () => void;
  onAnahtar?: () => void;
  onOzen?: (ozen: BackupCare) => void;
  onYenidenBaslat?: () => void;
  /** Something is being done; the buttons wait. */
  bekliyor?: boolean;
  /** Of what is being done, whether it is a backup. */
  yedekleniyor?: boolean;
  /** What went wrong, or what was done. */
  haber?: ReactNode;
  simdi: Date;
  /** The design's whole page, with what Phoenix cannot do yet. */
  tumu: boolean;
}

/** The backups, where they go and what protects them (v5c.py `yedek`). */
export function YedekSayfasi({
  liste,
  yazilmayan,
  onYedekle,
  onGeriYukle,
  onBulgu,
  onKlasorSec,
  onAnahtar,
  onOzen,
  onYenidenBaslat,
  bekliyor = false,
  yedekleniyor = false,
  haber,
  simdi,
  tumu,
}: YedekSayfasiProps) {
  const m = useYedekMetinleri();
  const dil = useContext(DilBaglami);
  const zaman = useYedekZamani(simdi);
  const kucukZaman = useKucukZaman(simdi);
  const { backups: yedekler, folder: klasor, problem, care: ozen } = liste;
  const [sonuncu] = yedekler;
  const boyut = yedekler.reduce((toplam, yedek) => toplam + yedek.size_bytes, 0);
  return (
    <>
      {haber}
      {liste.restore_waits && (
        <div className="note2 yed-haber" role="status">
          <Simge ad="yedek" boyut={14} />
          <span className="pcol">
            <b>{m.hazir}</b>
            <span>{m.hazirAciklama}</span>
          </span>
          <span className="sp" />
          {onYenidenBaslat && (
            <button
              type="button"
              className="btn2 yed-kucuk"
              disabled={bekliyor}
              onClick={onYenidenBaslat}
            >
              {m.yenidenBaslat}
            </button>
          )}
        </div>
      )}
      <div className="yed-baslik">
        <div>
          <h2>{m.goruntuler}</h2>
          <p>
            {sonuncu ? m.sonYedek(kucukZaman(sonuncu.at_ms)) : m.yedekYok}
            {sonuncu && !tumu && ` · ${m.toplam(yedekler.length, boyutMetni(boyut, dil))}`}
          </p>
        </div>
        <span className="sp" />
        <button
          type="button"
          className="btn2 pri"
          disabled={bekliyor || klasor === null || problem !== null}
          aria-busy={yedekleniyor || undefined}
          onClick={onYedekle}
        >
          <Simge ad="yedek" boyut={14} />
          {yedekleniyor ? m.yedekleniyor : m.simdiYedekle}
        </button>
      </div>
      <div className="sgbox yed-tablo">
        {yazilmayan && (
          <div className="yed-satir">
            <b>{zaman(yazilmayan.at)}</b>
            <span className="mono faint">·</span>
            <span className="pill yed-hatali">{m.yazilmadi}</span>
            <span className="yed-anlati">{m.yazilmadiNeden(yazilmayan.yer)}</span>
            <button type="button" className="btn2 yed-kucuk" disabled={bekliyor} onClick={onBulgu}>
              {m.bulguyuGor}
            </button>
          </div>
        )}
        {yedekler.length > 0 ? (
          <ul aria-label={m.goruntuler}>
            {yedekler.map((yedek) => (
              <li key={yedek.file} className="yed-satir">
                <YedekSatiri
                  yedek={yedek}
                  zaman={zaman(yedek.at_ms)}
                  boyut={boyutMetni(yedek.size_bytes, dil)}
                  bekliyor={bekliyor}
                  onGeriYukle={onGeriYukle}
                />
              </li>
            ))}
          </ul>
        ) : (
          !yazilmayan && <p className="yed-bos">{m.bos}</p>
        )}
      </div>
      <Grup baslik={m.hedefGrubu}>
        {tumu && (
          <Satir ad={m.hedef}>
            <Secim
              etiket={m.hedef}
              secenekler={[
                { deger: "yerel", ad: m.yerelKlasor },
                { deger: "depo", ad: m.sectiginDepo },
              ]}
              secili="yerel"
            />
          </Satir>
        )}
        {tumu ? (
          <Satir ad={m.klasor}>
            <Acilir deger={klasor ?? ""} mono />
          </Satir>
        ) : (
          <Satir ad={m.klasor} aciklama={klasor === null ? m.klasorYok : m.klasorAciklama}>
            {onKlasorSec && (
              <button
                type="button"
                className={klasor === null ? "btn2" : "select mono yed-klasor"}
                aria-label={klasor === null ? undefined : m.klasoruDegistir(klasor)}
                disabled={bekliyor}
                onClick={onKlasorSec}
              >
                <span>{klasor ?? m.klasorSec}</span>
                {klasor !== null && <Simge ad="folder" boyut={14} />}
              </button>
            )}
          </Satir>
        )}
        {problem && <UyariSatiri metin={m.yer[problem]} />}
        {tumu && (
          <>
            <Satir ad={m.uzakGonder} aciklama={m.uzakAciklama}>
              <Anahtar acik={false} etiket={m.uzakGonder} />
            </Satir>
            <UyariSatiri metin={m.uzakUyari} />
          </>
        )}
      </Grup>
      <Grup baslik={m.koruma}>
        <Satir
          ad={m.sirTaramasi}
          aciklama={m.sirAciklama}
          isaret={ozen.keeps_secrets && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.sirTaramasi}
            acik={!ozen.keeps_secrets}
            bekliyor={bekliyor}
            onDegistir={(taransin) => onOzen?.({ ...ozen, keeps_secrets: !taransin })}
          />
        </Satir>
        <Satir
          ad={m.sifreleme}
          aciklama={m.sifrelemeAciklama}
          isaret={ozen.unencrypted && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.sifreleme}
            acik={!ozen.unencrypted}
            bekliyor={bekliyor}
            onDegistir={(sifrelensin) => onOzen?.({ ...ozen, unencrypted: !sifrelensin })}
          />
        </Satir>
        <Satir ad={m.baskaBilgisayar} aciklama={anahtarAciklamasi(m, liste, kucukZaman)}>
          <button type="button" className="btn2" disabled={bekliyor} onClick={onAnahtar}>
            {m.anahtarAktar}
          </button>
        </Satir>
      </Grup>
      {!tumu && <Icerik />}
    </>
  );
}

function anahtarAciklamasi(
  m: YedekMetinleri,
  { key_exported_at_ms: an }: BackupListing,
  zaman: (ms: number) => string,
): string {
  return an === null ? m.baskaAciklama : `${m.baskaAciklama} ${m.aktarildi(zaman(an))}`;
}

function UyariSatiri({ metin }: { metin: string }) {
  return (
    <div className="yed-uyari" role="note">
      <Simge ad="alert" boyut={15} />
      <span>{metin}</span>
    </div>
  );
}

interface YedekSatiriProps {
  yedek: BackupEntry;
  zaman: string;
  boyut: string;
  bekliyor: boolean;
  onGeriYukle?: (yedek: BackupEntry) => void;
}

/** One backup. One that needs another key can still be restored, with that key's file. */
function YedekSatiri({ yedek, zaman, boyut, bekliyor, onGeriYukle }: YedekSatiriProps) {
  const m = useYedekMetinleri();
  const acilir = yedek.state === "ready";
  const anlati = [
    yedek.state !== "ready"
      ? m.sorun[yedek.state]
      : yedek.scanned
        ? m.taramaTemiz
        : m.taramaKapaliydi,
    acilir && !yedek.encrypted && m.sifresiz,
    yedek.sessions !== null && m.oturum(yedek.sessions),
    yedek.before_restore && m.oncekiDurum,
  ];
  return (
    <>
      <b>{zaman}</b>
      <span className="mono faint">{boyut}</span>
      <span className={acilir && yedek.scanned ? "pill yed-iyi" : "pill yed-uyarili"}>
        {!acilir ? m.acilmiyor : yedek.scanned ? m.temiz : m.taranmadi}
      </span>
      <span className="yed-anlati">{anlati.filter(Boolean).join(" · ")}</span>
      {(acilir || yedek.state === "other_key") && (
        <button
          type="button"
          className="btn2 yed-kucuk"
          aria-label={`${m.geriYukle}: ${zaman}`}
          disabled={bekliyor}
          onClick={() => onGeriYukle?.(yedek)}
        >
          {m.geriYukle}
        </button>
      )}
    </>
  );
}

/** What goes into a backup and, more to the point, what does not. */
function Icerik() {
  const m = useYedekMetinleri();
  return (
    <Grup baslik={m.icerik}>
      <div className="yed-icerik">
        <section aria-label={m.girenler}>
          <b>{m.girenler}</b>
          <ul>
            {m.girenListesi.map((oge) => (
              <li key={oge}>
                <Simge ad="check" boyut={14} kalinlik={2} />
                <span>{oge}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-label={m.girmeyenler}>
          <b>{m.girmeyenler}</b>
          <ul>
            {m.girmeyenListesi.map((oge) => (
              <li key={oge}>
                <Simge ad="x" boyut={14} />
                <span>{oge}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Grup>
  );
}
