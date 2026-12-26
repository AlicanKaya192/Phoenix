import { useId, useState } from "react";
import { Anahtar, Satir } from "../ayarlar/parcalar";
import { McpPencere, Risk } from "../mcp/McpPencere";
import { Simge } from "../ortak/Simge";
import type { Plugin } from "../protokol/uretilen/Plugin";
import type { PluginCommand } from "../protokol/uretilen/PluginCommand";
import type { PluginOffer } from "../protokol/uretilen/PluginOffer";
import { EklentiIstekleri, type Izinler } from "./EklentiIstekleri";
import { useEklentiMetinleri } from "./metinler";

interface PencereProps {
  sorun: string | null;
  suruyor: boolean;
  onKapat: () => void;
}

const komutMetni = ({ command, args }: PluginCommand) => [command, ...args].join(" ");

interface KurPenceresiProps extends PencereProps {
  klasor: string;
  /** `null` while the folder is read, and when it is no plugin's. */
  teklif: PluginOffer | null;
  onBaska?: () => void;
  onKur: (teklif: PluginOffer) => void;
}

/** What is in the folder, before anything of it is taken in (v5c.py `eklenti_kur`). */
export function KurPenceresi({ klasor, teklif, onBaska, onKur, ...pencere }: KurPenceresiProps) {
  const m = useEklentiMetinleri();
  const about = teklif?.about;
  const bilgiler = about && [
    [m.ad, about.name],
    [m.surum, about.version],
    ...(about.publisher ? [[m.yayimci, about.publisher]] : []),
    ...(about.listener ? [[m.dinler, komutMetni(about.listener.run)]] : []),
    ...(about.tools ? [[m.arac, komutMetni(about.tools)]] : []),
    ...(about.agent ? [[m.ajan.baslik, komutMetni(about.agent)]] : []),
    [m.dosyaSayisi, String(teklif.files)],
  ];
  return (
    <McpPencere
      simge="folder"
      baslik={m.kur.baslik}
      genis
      {...pencere}
      dugmeler={
        <button
          type="button"
          className="btn2 pri"
          disabled={!teklif || pencere.suruyor}
          onClick={() => teklif && onKur(teklif)}
        >
          {m.kur.kur}
        </button>
      }
    >
      <div>
        <span className="flbl">{m.kur.klasor}</span>
        <div className="ekl-klasor">
          <span className="mono ekl-yol">{klasor}</span>
          {onBaska && (
            <button type="button" className="btn2 mcp-kucuk" onClick={onBaska}>
              <Simge ad="folder" boyut={14} />
              {m.kur.baska}
            </button>
          )}
        </div>
      </div>
      {pencere.suruyor && !teklif && (
        <p className="help" role="status">
          {m.kur.okunuyor}
        </p>
      )}
      {teklif && about && bilgiler && (
        <>
          <section className="ekl-tanim" aria-label={m.dosya}>
            <span className="flbl">
              {m.dosya} · <span className="mono">phoenix-eklenti.json</span>
            </span>
            <dl>
              {bilgiler.map(([ad, deger]) => (
                <div key={ad}>
                  <dt>{ad}</dt>
                  <dd className="mono">{deger}</dd>
                </div>
              ))}
            </dl>
            {about.description && <p className="mcp-p">{about.description}</p>}
          </section>
          <section className="ekl-koruma">
            <span className="flbl">{m.istekler}</span>
            <EklentiIstekleri about={about} degerler={teklif.values} alt />
            {about.sites.length > 0 && <span className="help">{m.zorlanamazAciklama}</span>}
            {about.agent && <span className="help">{m.ajan.aciklama}</span>}
          </section>
          {teklif.replaces !== null && <Risk>{m.kur.yerine(teklif.replaces)}</Risk>}
          <span className="help">{m.kur.kapaliGelir}</span>
        </>
      )}
    </McpPencere>
  );
}

interface AcPenceresiProps extends PencereProps {
  eklenti: Plugin;
  onAc: (izinler: Izinler) => void;
}

/** The user's yes, and what it covers (v5c.py `eklenti_ac`). */
export function AcPenceresi({ eklenti, onAc, ...pencere }: AcPenceresiProps) {
  const m = useEklentiMetinleri();
  const { about, enabled, may_read, may_write } = eklenti;
  const [izinler, setIzinler] = useState<Izinler>({ okur: may_read, yazar: may_write });
  const sorulur = about.listener?.reads || about.listener?.writes;
  return (
    <McpPencere
      simge="parca"
      baslik={enabled ? `${about.name}: ${m.izinleriDegistir}` : m.ac.baslik(about.name)}
      genis
      {...pencere}
      dugmeler={
        <button
          type="button"
          className="btn2 pri"
          disabled={pencere.suruyor}
          onClick={() => onAc(izinler)}
        >
          {enabled ? m.ac.kaydet : m.ac.ac}
        </button>
      }
    >
      <Risk>{m.ac.risk}</Risk>
      <section className="ekl-koruma">
        <span className="flbl">{m.istekler}</span>
        <EklentiIstekleri
          about={about}
          degerler={eklenti.values.map(({ name }) => name)}
          izinler={izinler}
          alt
        />
        {about.sites.length > 0 && <span className="help">{m.zorlanamazAciklama}</span>}
        {about.agent && <span className="help">{m.ajan.aciklama}</span>}
      </section>
      {sorulur && (
        <section aria-label={m.ac.izinler}>
          <span className="flbl">{m.ac.izinler}</span>
          <div className="sgbox">
            {about.listener?.reads && (
              <Satir ad={m.ac.okur} aciklama={m.ac.okurAciklama}>
                <Anahtar
                  acik={izinler.okur}
                  etiket={m.ac.okur}
                  onDegistir={(okur) => setIzinler({ ...izinler, okur })}
                />
              </Satir>
            )}
            {about.listener?.writes && (
              <Satir ad={m.ac.yazar} aciklama={m.ac.yazarAciklama}>
                <Anahtar
                  acik={izinler.yazar}
                  etiket={m.ac.yazar}
                  onDegistir={(yazar) => setIzinler({ ...izinler, yazar })}
                />
              </Satir>
            )}
          </div>
        </section>
      )}
    </McpPencere>
  );
}

interface DegerPenceresiProps extends PencereProps {
  eklenti: Plugin;
  /** Only the values the user wrote something into. */
  onKaydet: (degerler: Record<string, string>) => void;
}

/** The plugin's keys: they are written here and never shown again. */
export function DegerPenceresi({ eklenti, onKaydet, ...pencere }: DegerPenceresiProps) {
  const m = useEklentiMetinleri();
  const kimlik = useId();
  const [degerler, setDegerler] = useState<Record<string, string>>({});
  const yazilanlar = Object.entries(degerler).filter(([, deger]) => deger !== "");
  return (
    <McpPencere
      simge="lock"
      baslik={m.deger.baslik(eklenti.about.name)}
      {...pencere}
      dugmeler={
        <button
          type="button"
          className="btn2 pri"
          disabled={pencere.suruyor || yazilanlar.length === 0}
          onClick={() => onKaydet(Object.fromEntries(yazilanlar))}
        >
          {m.deger.kaydet}
        </button>
      }
    >
      <p className="mcp-p">{m.deger.aciklama}</p>
      <div className="mcp-form">
        {eklenti.values.map(({ name, has_value }) => (
          <div key={name}>
            <label className="flbl" htmlFor={`${kimlik}-${name}`}>
              <span className="mono">{name}</span> · {has_value ? m.deger.kayitli : m.deger.yok}
            </label>
            <input
              id={`${kimlik}-${name}`}
              className="inp mono"
              type="password"
              autoComplete="off"
              value={degerler[name] ?? ""}
              onChange={(olay) => setDegerler({ ...degerler, [name]: olay.target.value })}
            />
          </div>
        ))}
      </div>
    </McpPencere>
  );
}

interface KaldirPenceresiProps extends PencereProps {
  eklenti: Plugin;
  onKaldir: () => void;
}

export function KaldirPenceresi({ eklenti, onKaldir, ...pencere }: KaldirPenceresiProps) {
  const m = useEklentiMetinleri();
  return (
    <McpPencere
      simge="cop"
      baslik={m.kaldirma.baslik(eklenti.about.name)}
      {...pencere}
      dugmeler={
        <button type="button" className="btn2 pri" disabled={pencere.suruyor} onClick={onKaldir}>
          {m.kaldirma.kaldir}
        </button>
      }
    >
      <p className="mcp-p">{m.kaldirma.ne}</p>
      <span className="mono faint ekl-yol">{eklenti.folder}</span>
    </McpPencere>
  );
}
