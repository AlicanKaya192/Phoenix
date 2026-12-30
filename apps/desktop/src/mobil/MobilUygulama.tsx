import { useEffect, useMemo, useState } from "react";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { applyTheme, resolveTheme, savedThemeChoice, saveThemeChoice } from "../tema/tema";
import { useUygulamaMetinleri } from "../uygulama/metinler";
import { Arama } from "./Arama";
import { BagliDegil } from "./BagliDegil";
import { bekleyenKartlar, sohbetHali } from "./bekleyenler";
import { cubuklariUydur } from "./cubuklar";
import { geriGit, useGeri } from "./geri";
import { Istatistikler } from "./Istatistikler";
import { KullanimSayfasi } from "./KullanimSayfasi";
import type { Hat, MobilKabuk } from "./kabuk";
import { MobilAyarlar } from "./MobilAyarlar";
import { MobilEslesme } from "./MobilEslesme";
import { GuncellemeHaberi } from "./MobilGuncelleme";
import { MobilSohbet } from "./MobilSohbet";
import { useMobilMetinleri } from "./metinler";
import type { MobilMetinleri } from "./metinler/tr";
import { Onaylar } from "./Onaylar";
import { type Sekme, SekmeCubugu } from "./SekmeCubugu";
import { SohbetListesi } from "./SohbetListesi";
import { SohbetMenusu } from "./SohbetMenusu";
import { UstDugme } from "./UstDugme";
import { useBilgisayar } from "./useBilgisayar";
import { useKlavye } from "./useKlavye";
import { useKopma } from "./useKopma";
import { useBildirimdenGelis } from "./uzakta";
import { YanMenu } from "./YanMenu";
import { type YeniBaslangic, YeniSohbet } from "./YeniSohbet";
import { YerelAgSayfasi } from "./YerelAgSayfasi";
import { useYerelAg } from "./yerelAg";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "./mobil.css";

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
export function MobilUygulama({ kabuk, surum }: { kabuk: MobilKabuk; surum?: string }) {
  const m = useMobilMetinleri();
  const { menu: menuAdi } = useUygulamaMetinleri();
  const agIzinli = useYerelAg();
  const bilgisayar = useBilgisayar(kabuk);
  const { hat, sohbetler, kayitlar, yenile } = bilgisayar;
  const [sekme, setSekme] = useState<Sekme>("sohbetler");
  const [ustteki, setUstteki] = useState<Ustteki>(null);
  /** The chat whose menu is open. */
  const [menusu, setMenusu] = useState<string | null>(null);
  /** What is looked for in the list; `null` while nothing is. */
  const [aranan, setAranan] = useState<string | null>(null);
  const [yandaki, setYandaki] = useState<"menu" | "kullanim" | null>(null);
  const koptu = useKopma(hat);
  useKlavye();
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
      setAranan(null);
      setYandaki(null);
    }
  }, [hat]);

  // The line was looked for in vain until then.
  useEffect(() => {
    if (agIzinli) {
      void kabuk.uyandir();
    }
  }, [agIzinli, kabuk]);

  useBildirimdenGelis((kimlik) => {
    setMenusu(null);
    setYandaki(null);
    setUstteki({ tur: "sohbet", kimlik });
  });

  useGeri(aranan !== null, () => setAranan(null));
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

  const suregiden = {
    bekleyenler: new Set(kartlar.map((it) => it.sohbet.session_id)),
    calisanlar,
  };
  const sohbetAc = (kimlik: string) => {
    setYandaki(null);
    setUstteki({ tur: "sohbet", kimlik });
  };
  const yeniAc = () => {
    setYandaki(null);
    setUstteki({ tur: "yeni", baslangic: null });
  };
  const baglan = () => {
    setSekme("ayarlar");
    setUstteki({ tur: "eslesme" });
  };
  const bul = (kimlik: string | null) =>
    sohbetler?.find(({ session_id }) => session_id === kimlik) ?? null;
  const acikSohbet = ustteki?.tur === "sohbet" ? bul(ustteki.kimlik) : null;
  const menuSohbeti = bul(menusu);
  const cubuk = (
    <SekmeCubugu
      acik={sekme}
      bekleyen={kartlar.length}
      onSec={(secilen) => {
        setSekme(secilen);
        setUstteki(null);
        setAranan(null);
      }}
    />
  );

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
            cubuk={cubuk}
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
          cubuk={cubuk}
        />
      );
    }
    const listede = eslesik && sekme === "sohbetler";
    return (
      <>
        <header className="mbl-ust">
          {eslesik ? (
            <UstDugme simge="menu" etiket={menuAdi} onClick={() => setYandaki("menu")} />
          ) : (
            <Logo size={34} />
          )}
          {aranan === null ? (
            <span className="mbl-genis" />
          ) : (
            <Arama deger={aranan} onDegis={setAranan} hemen />
          )}
          {listede &&
            (aranan === null ? (
              <UstDugme simge="search" etiket={m.ara} onClick={() => setAranan("")} />
            ) : (
              <UstDugme simge="x" etiket={m.kapat} onClick={geriGit} />
            ))}
          {eslesik && sekme === "istatistik" && (
            <UstDugme simge="gosterge" etiket={m.sinirlar} onClick={() => setYandaki("kullanim")} />
          )}
        </header>
        <div className="mbl-baslik">
          <h1>{m[sekme]}</h1>
          <span>
            <i className={hat === "connected" ? "mbl-isik mbl-yesil" : "mbl-isik"} />
            {hat === "sent_away" ? m.bagliDegil : m[HAT_METNI[hat]]}
          </span>
        </div>
        <div className="mbl-yuzey">
          <main className="mbl-kaydir">
            {sekme === "sohbetler" && <GuncellemeHaberi />}
            {!eslesik && sekme !== "ayarlar" && (
              <BagliDegil cikarildi={hat === "sent_away"} onBaglan={baglan} />
            )}
            {listede && sohbetler && (
              <SohbetListesi
                sohbetler={sohbetler}
                suregiden={suregiden}
                aranan={aranan ?? ""}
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
                surum={surum}
                tema={tema}
                onTema={(yeni) => {
                  saveThemeChoice(yeni);
                  setTema(yeni);
                }}
              />
            )}
          </main>
          {listede && (
            <button
              type="button"
              className="mbl-yazma mbl-yeni"
              disabled={hat !== "connected"}
              onClick={yeniAc}
            >
              <span className="mbl-gonder">
                <Simge ad="plus" boyut={22} />
              </span>
              {m.yeniSohbet}
            </button>
          )}
          {cubuk}
        </div>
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
      {yandaki === "menu" && (
        <YanMenu
          sohbetler={sohbetler ?? []}
          suregiden={suregiden}
          onAc={sohbetAc}
          onYeni={yeniAc}
          onKapat={() => setYandaki(null)}
        />
      )}
      {yandaki === "kullanim" && (
        <KullanimSayfasi bilgisayar={bilgisayar} onKapat={() => setYandaki(null)} />
      )}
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
