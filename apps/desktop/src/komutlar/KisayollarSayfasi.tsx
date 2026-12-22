import { type KeyboardEvent, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { Grup, Satir } from "../ayarlar/parcalar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { type KisayolSonucu, varsayilanKisayol } from "./kisayolAyari";
import { KisayolBaglami, useKisayolYazimi } from "./kisayollar";
import { useKomutAdlari } from "./komutAdlari";
import {
  KOMUT_GRUPLARI,
  KOMUT_KIMLIKLERI,
  type KomutGrubu,
  type KomutKimligi,
  komutTanimi,
} from "./komutlar";
import { useKomutMetinleri } from "./metinler";
import { Tuslar } from "./Tuslar";
import { ayniMi, type Kisayol, tusBirlesimi } from "./tus";
import "./kisayollarSayfasi.css";

/** Every command and its shortcut (v5b.py `palet`, second frame). */
export function KisayollarSayfasi() {
  const m = useKomutMetinleri();
  const { ayarlar } = useAyarMetinleri();
  const [duzenlenen, setDuzenlenen] = useState<KomutKimligi | null>(null);
  const grupAdlari: Record<KomutGrubu, string> = { ...m.gruplar, ayarlar };
  return (
    <>
      {KOMUT_GRUPLARI.map((grup) => (
        <Grup key={grup} baslik={grupAdlari[grup]}>
          {KOMUT_KIMLIKLERI.filter((kimlik) => komutTanimi(kimlik).grup === grup).map((kimlik) => (
            <KomutSatiri
              key={kimlik}
              kimlik={kimlik}
              acik={kimlik === duzenlenen}
              onAc={(acik) => setDuzenlenen(acik ? kimlik : null)}
            />
          ))}
        </Grup>
      ))}
      <OnayKomutlari />
      <SayfaNotu />
    </>
  );
}

/** The approvals stand here only to say that they have no shortcut. */
export function OnayKomutlari() {
  const m = useKomutMetinleri();
  return (
    <Grup baslik={m.onayKomutlari}>
      {[m.izinVer, m.hepsiniOnayla].map((ad) => (
        <Satir key={ad} ad={ad} aciklama={m.yalnizcaKarttan}>
          <span className="ks-kilit">
            <Simge ad="lock" boyut={13} />
            {m.atanamaz}
          </span>
        </Satir>
      ))}
    </Grup>
  );
}

export function SayfaNotu() {
  const m = useKomutMetinleri();
  return (
    <div className="note2">
      <Simge ad="shield" boyut={14} />
      {m.sayfaNotu}
    </div>
  );
}

interface KomutSatiriProps {
  kimlik: KomutKimligi;
  acik: boolean;
  onAc: (acik: boolean) => void;
}

function KomutSatiri({ kimlik, acik, onAc }: KomutSatiriProps) {
  const m = useKomutMetinleri();
  const adlar = useKomutAdlari();
  const yaz = useKisayolYazimi();
  const { kisayollar, degistir, kaldir, sifirla } = useContext(KisayolBaglami);
  const dugme = useRef<HTMLButtonElement>(null);
  const [red, setRed] = useState<{ tuslar: string[]; neden: string } | null>(null);
  const kisayol = kisayollar[kimlik];
  const varsayilan = varsayilanKisayol(kimlik);
  const ad = adlar[kimlik];

  const duzenlemeyiBitir = () => {
    setRed(null);
    onAc(false);
  };
  // The field that had the focus is gone; the pencil it was opened with takes it.
  const oncekiAcik = useRef(acik);
  useEffect(() => {
    if (oncekiAcik.current && !acik && document.activeElement === document.body) {
      dugme.current?.focus();
    }
    oncekiAcik.current = acik;
  }, [acik]);

  const sonucuYaz = (istenen: Kisayol | null, sonuc: KisayolSonucu) => {
    if ("kisayol" in sonuc) {
      duzenlemeyiBitir();
      return;
    }
    const tuslar = yaz(istenen);
    const neden =
      "cakisan" in sonuc
        ? m.cakisiyor(tuslar.join(" "), adlar[sonuc.cakisan])
        : m.kabulEdilmez[sonuc.engel];
    setRed({ tuslar, neden });
  };

  if (!acik) {
    const tuslar = yaz(kisayol);
    return (
      <KisayolSatiri ad={ad} tuslar={tuslar}>
        <SimgeDugmesi
          ref={dugme}
          simge="edit"
          boyut={14}
          etiket={m.degistir(ad)}
          onClick={() => {
            setRed(null);
            onAc(true);
          }}
        />
      </KisayolSatiri>
    );
  }
  return (
    <DuzenlemeSatiri
      ad={ad}
      red={red}
      onTus={(istenen) =>
        istenen === "sistem"
          ? setRed({ tuslar: [], neden: m.kabulEdilmez.sistem })
          : sonucuYaz(istenen, degistir(kimlik, istenen))
      }
      onKaldir={
        kisayol === null
          ? undefined
          : () => {
              kaldir(kimlik);
              duzenlemeyiBitir();
            }
      }
      onSifirla={
        varsayilan === null || (kisayol !== null && ayniMi(kisayol, varsayilan))
          ? undefined
          : () => {
              const sonuc = sifirla(kimlik);
              if (sonuc) {
                sonucuYaz(varsayilan, sonuc);
              }
            }
      }
      onIptal={duzenlemeyiBitir}
    />
  );
}

interface KisayolSatiriProps {
  ad: string;
  tuslar: readonly string[];
  children: ReactNode;
}

export function KisayolSatiri({ ad, tuslar, children }: KisayolSatiriProps) {
  const m = useKomutMetinleri();
  return (
    <Satir ad={ad}>
      {tuslar.length > 0 ? <Tuslar adlar={tuslar} /> : <span className="ks-yok">{m.atanmadi}</span>}
      {children}
    </Satir>
  );
}

interface DuzenlemeSatiriProps {
  ad: string;
  /** The keys that were pressed last, and why they were not taken. */
  red: { tuslar: readonly string[]; neden: string } | null;
  onTus: (basilan: Kisayol | "sistem") => void;
  onKaldir?: () => void;
  onSifirla?: () => void;
  onIptal: () => void;
}

/** The row that listens for new keys. */
export function DuzenlemeSatiri({
  ad,
  red,
  onTus,
  onKaldir,
  onSifirla,
  onIptal,
}: DuzenlemeSatiriProps) {
  const m = useKomutMetinleri();
  const ayar = useAyarMetinleri();
  const alan = useRef<HTMLButtonElement>(null);
  useEffect(() => alan.current?.focus(), []);

  const tus = (olay: KeyboardEvent) => {
    const basilan = tusBirlesimi(olay.nativeEvent);
    // None of these presses runs a command, the shortcut being changed included.
    olay.stopPropagation();
    if (olay.nativeEvent.isComposing || basilan === null || olay.repeat) {
      return;
    }
    // Tab says why it is not taken and still leads out of the field.
    if (olay.key !== "Tab") {
      olay.preventDefault();
    }
    onTus(basilan);
  };

  return (
    <div className="srow2 ks-duzenle">
      <div className="lbl">
        <b>{ad}</b>
        <span className="ks-red" role="alert">
          {red && (
            <>
              <Simge ad="alert" boyut={13} />
              <span>{red.neden}</span>
            </>
          )}
        </span>
      </div>
      <div className="ctl">
        <button
          ref={alan}
          type="button"
          className={red ? "ks-alan ks-hatali" : "ks-alan"}
          aria-label={`${ad}: ${m.tuslaraBas}`}
          onKeyDown={tus}
        >
          {red && red.tuslar.length > 0 ? <Tuslar adlar={red.tuslar} /> : m.tuslaraBas}
        </button>
        {onSifirla && (
          <button type="button" className="btn2 ks-dugme" onClick={onSifirla}>
            {m.varsayilan}
          </button>
        )}
        {onKaldir && (
          <button type="button" className="btn2 ks-dugme" onClick={onKaldir}>
            {ayar.kaldir}
          </button>
        )}
        <button type="button" className="btn2 ks-dugme" onClick={onIptal}>
          {ayar.vazgec}
        </button>
      </div>
    </div>
  );
}
