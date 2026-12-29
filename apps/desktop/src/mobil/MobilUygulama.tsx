import { useEffect, useMemo, useState } from "react";
import { Logo } from "../ortak/Logo";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { applyTheme, resolveTheme, savedThemeChoice, saveThemeChoice } from "../tema/tema";
import { BagliDegil } from "./BagliDegil";
import { bekleyenKartlar, sohbetHali } from "./bekleyenler";
import { cubuklariUydur } from "./cubuklar";
import { geriGit, useGeri } from "./geri";
import { Istatistikler } from "./Istatistikler";
import type { Hat, MobilKabuk } from "./kabuk";
import { MobilAyarlar } from "./MobilAyarlar";
import { MobilEslesme } from "./MobilEslesme";
import { MobilSohbet } from "./MobilSohbet";
import { useMobilMetinleri } from "./metinler";
import type { MobilMetinleri } from "./metinler/tr";
import { Onaylar } from "./Onaylar";
import { SohbetListesi } from "./SohbetListesi";
import { SohbetMenusu } from "./SohbetMenusu";
import { useBilgisayar } from "./useBilgisayar";
import { useKopma } from "./useKopma";
import { type YeniBaslangic, YeniSohbet } from "./YeniSohbet";
import { YerelAgSayfasi } from "./YerelAgSayfasi";
import { useYerelAg } from "./yerelAg";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "./mobil.css";

const SEKMELER = [
  ["sohbetler", "chat"],
  ["onaylar", "shield"],
  ["istatistik", "grid"],
  ["ayarlar", "gear"],
] as const satisfies readonly (readonly [string, SimgeAdi])[];
type Sekme = (typeof SEKMELER)[number][0];

/** What is open over the tabs. */
type Ustteki =
  | { tur: "sohbet"; kimlik: string }
  | { tur: "yeni"; baslangic: YeniBaslangic | null }
  | { tur: "eslesme" }
  | null;

/** The names of the texts that are one string. */
type DuzMetin = {
  [A in keyof MobilMetinleri]: MobilMetinleri[A] extends string ? A : never;
}[keyof MobilMetinleri];

const HAT_METNI: Record<Hat, DuzMetin> = {
  not_paired: "bagliDegil",
  connected: "bagli",
  calling: "araniyor",
  sent_away: "cikarildi",
  phone_too_old: "telefonEski",
  computer_too_old: "bilgisayarEski",
};

/** Phoenix on the phone: the computer's chats, what waits for a yes, and what was used. */
export function MobilUygulama({ kabuk }: { kabuk: MobilKabuk }) {
  const m = useMobilMetinleri();
  const agIzinli = useYerelAg();
  const bilgisayar = useBilgisayar(kabuk);
  const { hat, sohbetler, kayitlar, yenile } = bilgisayar;
  const [sekme, setSekme] = useState<Sekme>("sohbetler");
  const [ustteki, setUstteki] = useState<Ustteki>(null);
  /** The chat whose menu is open. */
  const [menusu, setMenusu] = useState<string | null>(null);
  const koptu = useKopma(hat);
  const [tema, setTema] = useState(savedThemeChoice);

  useEffect(() => {
    const karanlik = window.matchMedia("(prefers-color-scheme: dark)");
    const uygula = () => {
      const gorunen = resolveTheme(tema, karanlik.matches);
      applyTheme(gorunen);
      cubuklariUydur(gorunen);
    };
    uygula();
    karanlik.addEventListener("change", uygula);
    return () => karanlik.removeEventListener("change", uygula);
  }, [tema]);

  useEffect(() => {
    if (hat === "not_paired" || hat === "sent_away") {
      // The pairing itself stays: its last page waits until the user has read it.
      setUstteki((once) => (once?.tur === "eslesme" ? once : null));
      setMenusu(null);
    }
  }, [hat]);

  // The line was looked for in vain until then.
  useEffect(() => {
    if (agIzinli) {
      void kabuk.uyandir();
    }
  }, [agIzinli, kabuk]);

  useGeri(ustteki !== null, () => setUstteki(null));

  const kartlar = useMemo(() => bekleyenKartlar(sohbetler ?? [], kayitlar), [sohbetler, kayitlar]);
  const calisanlar = useMemo(
    () =>
      new Set(
        (sohbetler ?? [])
          .filter((sohbet) => {
            const olaylar = kayitlar.get(sohbet.session_id);
            return sohbet.running && olaylar && sohbetHali(sohbet, olaylar).turSuruyor;
          })
          .map(({ session_id }) => session_id),
      ),
    [sohbetler, kayitlar],
  );

  const eslesik = hat !== "not_paired" && hat !== "sent_away";
  if (!agIzinli && (eslesik || ustteki?.tur === "eslesme")) {
    return <YerelAgSayfasi />;
  }
  if (hat === null) {
    return (
      <div className="mbl">
        <div className="mbl-bos">
          <Logo size={48} />
        </div>
      </div>
    );
  }

  const sohbetAc = (kimlik: string) => setUstteki({ tur: "sohbet", kimlik });
  const baglan = () => {
    setSekme("ayarlar");
    setUstteki({ tur: "eslesme" });
  };
  const bul = (kimlik: string | null) =>
    sohbetler?.find(({ session_id }) => session_id === kimlik) ?? null;
  const acikSohbet = ustteki?.tur === "sohbet" ? bul(ustteki.kimlik) : null;
  const menuSohbeti = bul(menusu);

  const sayfa = () => {
    if (ustteki?.tur === "eslesme") {
      return (
        <MobilEslesme
          kabuk={kabuk}
          onGeri={geriGit}
          onBitti={() => {
            setSekme("sohbetler");
            geriGit();
            void yenile();
          }}
        />
      );
    }
    if (acikSohbet) {
      return (
        <>
          {!koptu && <HatSeridi hat={hat} />}
          <MobilSohbet
            key={acikSohbet.session_id}
            kabuk={kabuk}
            bilgisayar={bilgisayar}
            sohbet={acikSohbet}
            onGeri={geriGit}
            onMenu={() => setMenusu(acikSohbet.session_id)}
            onTasindi={sohbetAc}
            onYeni={(ajan) =>
              setUstteki({
                tur: "yeni",
                baslangic: { ajan, klasor: acikSohbet.scratch ? null : acikSohbet.cwd },
              })
            }
          />
        </>
      );
    }
    if (ustteki?.tur === "yeni") {
      return (
        <YeniSohbet
          bilgisayar={bilgisayar}
          baslangic={ustteki.baslangic}
          onGeri={geriGit}
          onAcildi={sohbetAc}
        />
      );
    }
    return (
      <>
        <header className="mbl-ust">
          <Logo size={30} />
          <div className="pcol mbl-genis">
            <h1>{m[sekme]}</h1>
            <span>
              <i className={hat === "connected" ? "mbl-isik mbl-yesil" : "mbl-isik"} />
              {hat === "sent_away" ? m.bagliDegil : m[HAT_METNI[hat]]}
            </span>
          </div>
        </header>
        <main
          className={sekme === "sohbetler" && eslesik ? "mbl-kaydir mbl-dugmeli" : "mbl-kaydir"}
        >
          {!eslesik && sekme !== "ayarlar" && (
            <BagliDegil cikarildi={hat === "sent_away"} onBaglan={baglan} />
          )}
          {eslesik && sekme === "sohbetler" && sohbetler && (
            <SohbetListesi
              sohbetler={sohbetler}
              bekleyenler={new Set(kartlar.map((it) => it.sohbet.session_id))}
              calisanlar={calisanlar}
              onAc={sohbetAc}
              onMenu={setMenusu}
            />
          )}
          {eslesik && sekme === "onaylar" && (
            <Onaylar kabuk={kabuk} bilgisayar={bilgisayar} kartlar={kartlar} onAc={sohbetAc} />
          )}
          {eslesik && sekme === "istatistik" && (
            <Istatistikler bilgisayar={bilgisayar} onAc={sohbetAc} />
          )}
          {sekme === "ayarlar" && (
            <MobilAyarlar
              kabuk={kabuk}
              bilgisayar={bilgisayar}
              eslesik={eslesik}
              onBaglan={baglan}
              tema={tema}
              onTema={(yeni) => {
                saveThemeChoice(yeni);
                setTema(yeni);
              }}
            />
          )}
        </main>
        {eslesik && sekme === "sohbetler" && (
          <div className="mbl-yuzen">
            <button
              type="button"
              className="mbl-yeni"
              disabled={hat !== "connected"}
              onClick={() => setUstteki({ tur: "yeni", baslangic: null })}
            >
              <Simge ad="plus" boyut={20} />
              {m.yeniSohbet}
            </button>
          </div>
        )}
        <nav className="mbl-sekmeler">
          {SEKMELER.map(([ad, simge]) => (
            <button
              key={ad}
              type="button"
              aria-current={ad === sekme ? "page" : undefined}
              onClick={() => setSekme(ad)}
            >
              <Simge ad={simge} boyut={20} />
              {m[ad]}
              {ad === "onaylar" && kartlar.length > 0 && <i>{kartlar.length}</i>}
            </button>
          ))}
        </nav>
      </>
    );
  };

  return (
    <div className="mbl">
      {koptu && (
        <p className="mbl-koptu" role="alert">
          <Simge ad="alert" boyut={18} />
          <span>
            <b>{m.koptu}</b>
            {m.koptuNe}
          </span>
        </p>
      )}
      {sayfa()}
      {menuSohbeti && (
        <SohbetMenusu
          bilgisayar={bilgisayar}
          sohbet={menuSohbeti}
          onSilindi={() => {
            setMenusu(null);
            setUstteki((once) => (once?.tur === "sohbet" && once.kimlik === menusu ? null : once));
          }}
          onKapat={() => setMenusu(null)}
        />
      )}
    </div>
  );
}

/** Over an open chat only what is wrong is told. */
function HatSeridi({ hat }: { hat: Hat }) {
  const m = useMobilMetinleri();
  return hat === "connected" ? null : (
    <p className="mbl-serit" role="status">
      {m[HAT_METNI[hat]]}
    </p>
  );
}
