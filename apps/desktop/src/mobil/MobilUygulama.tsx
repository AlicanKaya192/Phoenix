import { useEffect, useMemo, useState } from "react";
import { Logo } from "../ortak/Logo";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { applyTheme, resolveTheme, savedThemeChoice, saveThemeChoice } from "../tema/tema";
import { bekleyenKartlar, sohbetHali } from "./bekleyenler";
import { cubuklariUydur } from "./cubuklar";
import { Istatistikler } from "./Istatistikler";
import type { Hat, MobilKabuk } from "./kabuk";
import { MobilAyarlar } from "./MobilAyarlar";
import { MobilEslesme } from "./MobilEslesme";
import { MobilSohbet } from "./MobilSohbet";
import { useMobilMetinleri } from "./metinler";
import type { MobilMetinleri } from "./metinler/tr";
import { Onaylar } from "./Onaylar";
import { SohbetListesi } from "./SohbetListesi";
import { useBilgisayar } from "./useBilgisayar";
import { YeniSohbet } from "./YeniSohbet";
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

/** What is open over the tabs: a chat by its id, or the page that begins one. */
type Ustteki = { tur: "sohbet"; kimlik: string } | { tur: "yeni" } | null;

/** The names of the texts that are one string. */
type DuzMetin = {
  [A in keyof MobilMetinleri]: MobilMetinleri[A] extends string ? A : never;
}[keyof MobilMetinleri];

const HAT_METNI: Record<Exclude<Hat, "not_paired">, DuzMetin> = {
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
  const { hat, sohbetler, kayitlar, yetki, yenile } = bilgisayar;
  const [sekme, setSekme] = useState<Sekme>("sohbetler");
  const [ustteki, setUstteki] = useState<Ustteki>(null);
  /** The pairing's last page stays until the user has read it. */
  const [eslesiyor, setEslesiyor] = useState(false);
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
      setEslesiyor(true);
      setUstteki(null);
    }
  }, [hat]);

  // The line was looked for in vain until then.
  useEffect(() => {
    if (agIzinli) {
      void kabuk.uyandir();
    }
  }, [agIzinli, kabuk]);

  // The phone's own way back closes what is open, not the app.
  const acik = ustteki !== null;
  useEffect(() => {
    if (!acik) {
      return;
    }
    history.pushState(null, "");
    const geri = () => setUstteki(null);
    window.addEventListener("popstate", geri);
    return () => window.removeEventListener("popstate", geri);
  }, [acik]);
  const kapat = () => history.back();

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

  if (!agIzinli) {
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
  if (eslesiyor || hat === "not_paired") {
    return (
      <div className="mbl">
        {hat === "sent_away" && (
          <p className="mbl-hata mbl-ustte" role="alert">
            {m.cikarildi}
          </p>
        )}
        <MobilEslesme
          kabuk={kabuk}
          onBitti={() => {
            setEslesiyor(false);
            void yenile();
          }}
        />
      </div>
    );
  }
  const sohbet =
    ustteki?.tur === "sohbet"
      ? sohbetler?.find(({ session_id }) => session_id === ustteki.kimlik)
      : undefined;
  if (sohbet) {
    return (
      <div className="mbl">
        <HatSeridi hat={hat} />
        <MobilSohbet
          key={sohbet.session_id}
          kabuk={kabuk}
          bilgisayar={bilgisayar}
          sohbet={sohbet}
          onGeri={kapat}
        />
      </div>
    );
  }
  if (ustteki?.tur === "yeni") {
    return (
      <div className="mbl">
        <YeniSohbet
          bilgisayar={bilgisayar}
          onGeri={kapat}
          onAcildi={(kimlik) => setUstteki({ tur: "sohbet", kimlik })}
        />
      </div>
    );
  }
  const sohbetAc = (kimlik: string) => setUstteki({ tur: "sohbet", kimlik });
  return (
    <div className="mbl">
      <header className="mbl-ust">
        <Logo size={26} />
        <div className="pcol mbl-genis">
          <h1>{m[sekme]}</h1>
          <span>
            <i className={hat === "connected" ? "mbl-isik mbl-yesil" : "mbl-isik"} />
            {m[HAT_METNI[hat]]}
          </span>
        </div>
        {sekme === "sohbetler" && yetki.writes && (
          <button
            type="button"
            className="ibtn"
            aria-label={m.yeniSohbet}
            disabled={hat !== "connected"}
            onClick={() => setUstteki({ tur: "yeni" })}
          >
            <Simge ad="edit" boyut={20} />
          </button>
        )}
      </header>
      <main className="mbl-kaydir">
        {sekme === "sohbetler" && sohbetler && (
          <SohbetListesi
            sohbetler={sohbetler}
            bekleyenler={new Set(kartlar.map((it) => it.sohbet.session_id))}
            calisanlar={calisanlar}
            onAc={sohbetAc}
          />
        )}
        {sekme === "onaylar" && (
          <Onaylar kabuk={kabuk} bilgisayar={bilgisayar} kartlar={kartlar} onAc={sohbetAc} />
        )}
        {sekme === "istatistik" && <Istatistikler bilgisayar={bilgisayar} />}
        {sekme === "ayarlar" && (
          <MobilAyarlar
            kabuk={kabuk}
            bilgisayar={bilgisayar}
            tema={tema}
            onTema={(yeni) => {
              saveThemeChoice(yeni);
              setTema(yeni);
            }}
          />
        )}
      </main>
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
    </div>
  );
}

/** Over an open chat only what is wrong is told. */
function HatSeridi({ hat }: { hat: Exclude<Hat, "not_paired"> }) {
  const m = useMobilMetinleri();
  return hat === "connected" ? null : (
    <p className="mbl-serit" role="status">
      {m[HAT_METNI[hat]]}
    </p>
  );
}
