import { useContext, useState } from "react";
import { usePhoenixBeceriMetinleri } from "../beceriler/phoenixMetinleri";
import { Simge } from "../ortak/Simge";
import type { FoundSkill } from "../protokol/uretilen/FoundSkill";
import type { RefusedSkill } from "../protokol/uretilen/RefusedSkill";
import { type BeceriKaynagi, KurulumBaglami } from "./kurulumDurumu";
import { useKurulumMetinleri } from "./metinler";
import { useYanit } from "./useYanit";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "../beceriOnerisi/beceriOnerisi.css";
import "./kurulumOnerisi.css";

/** The skills at an address on GitHub: looked at when the user says so, added as they pick. */
export function BeceriKaynagiKarti({ kaynak }: { kaynak: BeceriKaynagi }) {
  const m = useKurulumMetinleri().kaynak;
  const { ekleme, eklendi, eklenmedi } = useKurulumMetinleri();
  const sorunlar = usePhoenixBeceriMetinleri().sorun;
  const islevler = useContext(KurulumBaglami);
  const { gonderiliyor, hata, yanitla } = useYanit();
  const [bakiyor, setBakiyor] = useState(false);
  const [isaretli, setIsaretli] = useState<readonly string[]>([]);
  const { adres, onceSor, bulunan, sonuc } = kaynak;
  const bulgu = bulunan?.bulgu ?? null;
  const beceriler = bulgu?.outcome === "found" ? bulgu.skills : [];
  // A new look brings new ids: what was picked before is no longer picked.
  const secilenler = beceriler.map(({ id }) => id).filter((id) => isaretli.includes(id));
  const cevaplanir = sonuc === null && islevler !== null;

  const nedenleri = (eklenmeyen: readonly RefusedSkill[]) =>
    eklenmeyen.map(({ name, problem }) => `${name}: ${sorunlar[problem]}`).join(" ");
  const ekle = (kimlikler: string[]) =>
    yanitla(async () => {
      const eklenmeyen = (await islevler?.becerileriEkle(kaynak, kimlikler)) ?? [];
      return eklenmeyen.length > 0 ? nedenleri(eklenmeyen) : null;
    });
  const bak = async () => {
    setBakiyor(true);
    await yanitla(async () => {
      await islevler?.adreseBak(kaynak);
      return null;
    });
    setBakiyor(false);
  };
  const durum = () => {
    if (bakiyor || (bulgu === null && !onceSor)) {
      return m.bakiliyor;
    }
    if (bulgu === null) {
      return m.sor;
    }
    if (bulgu.outcome === "unreachable") {
      return m.ulasilamadi;
    }
    return beceriler.length === 0 ? m.yok : m.uyari;
  };

  return (
    <fieldset className="perm x4a-nt" aria-label={`${m.baslik}: ${adres}`}>
      <div className="phead">
        <Simge ad="book" boyut={16} renk="var(--muted)" />
        <b>{m.baslik}</b>
        <span className="sp" />
        {sonuc && <span className="pill">{sonuc.eklenen.length > 0 ? eklendi : eklenmedi}</span>}
      </div>
      <p className="bon-ne mono">{adres}</p>
      {sonuc === null && (
        <span className="bon-not" role="status">
          {durum()}
        </span>
      )}
      {sonuc === null && beceriler.length > 0 && (
        <ul className="kon-liste">
          {beceriler.map((beceri) => (
            <BeceriSatiri
              key={beceri.id}
              beceri={beceri}
              secili={secilenler.includes(beceri.id)}
              kapali={!cevaplanir || gonderiliyor}
              onSec={(secili) =>
                setIsaretli(
                  secili
                    ? [...secilenler, beceri.id]
                    : secilenler.filter((kimlik) => kimlik !== beceri.id),
                )
              }
            />
          ))}
        </ul>
      )}
      {sonuc === null && bulgu?.outcome === "found" && bulgu.left_out > 0 && (
        <span className="bon-not">{m.disarida(bulgu.left_out)}</span>
      )}
      {sonuc && sonuc.eklenen.length > 0 && (
        <p className="bon-ne">{m.eklenenler(sonuc.eklenen.join(", "))}</p>
      )}
      {sonuc && sonuc.eklenmeyen.length > 0 && (
        <p className="bon-hata">
          {m.eklenemedi}. {nedenleri(sonuc.eklenmeyen)}
        </p>
      )}
      {sonuc === null && hata && (
        <p className="bon-hata" role="alert">
          {m.yapilamadi}. {hata}
        </p>
      )}
      {cevaplanir && (
        <div className="bon-dugmeler">
          <button
            type="button"
            className="btn2"
            disabled={gonderiliyor && !bakiyor}
            onClick={() => void ekle([])}
          >
            {bulgu === null && onceSor ? m.bakma : ekleme}
          </button>
          <button
            type="button"
            className={bulgu === null && onceSor ? "btn2 pri" : "btn2"}
            disabled={gonderiliyor}
            onClick={() => void bak()}
          >
            {bulgu === null && onceSor ? m.bak : m.yenidenBak}
          </button>
          {beceriler.length > 0 && (
            <button
              type="button"
              className="btn2 pri"
              disabled={gonderiliyor || secilenler.length === 0}
              onClick={() => void ekle(secilenler)}
            >
              {m.secilenleriEkle}
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}

interface BeceriSatiriProps {
  beceri: FoundSkill;
  secili: boolean;
  kapali: boolean;
  onSec: (secili: boolean) => void;
}

/** Someone else's words, drawn as plain text and never as markup. */
function BeceriSatiri({ beceri, secili, kapali, onSec }: BeceriSatiriProps) {
  const m = useKurulumMetinleri().kaynak;
  const ortak = usePhoenixBeceriMetinleri();
  const [acik, setAcik] = useState(false);
  const { name, description, license, files, scripts, taken, hidden_text, text } = beceri;
  return (
    <li>
      <div className="kon-satir">
        <label className="kon-sec">
          <input
            type="checkbox"
            checked={secili}
            disabled={kapali || taken || hidden_text}
            onChange={(olay) => onSec(olay.target.checked)}
          />
          <b className="mono">{name}</b>
        </label>
        {taken && <span className="pill">{m.zatenVar}</span>}
        <span className="sp" />
        <button
          type="button"
          className="btn2 kon-kucuk"
          aria-expanded={acik}
          aria-label={`${acik ? ortak.metniGizle : ortak.metniGor}: ${name}`}
          onClick={() => setAcik(!acik)}
        >
          {acik ? ortak.metniGizle : ortak.metniGor}
        </button>
      </div>
      {description !== "" && <p className="kon-aciklama">{description}</p>}
      <span className="bon-not">
        {ortak.dosya(files)} · {license ?? ortak.lisansYok}
      </span>
      {scripts > 0 && <p className="bon-hata">{ortak.program(scripts)}</p>}
      {hidden_text && <p className="bon-hata">{m.gosterilemiyor}</p>}
      {acik && <pre className="bon-metin mono">{text}</pre>}
    </li>
  );
}
