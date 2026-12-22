import { useCallback, useEffect, useState } from "react";
import { version } from "../../package.json";
import type { Istemci } from "../protokol/istemci";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { PermissionConfig } from "../protokol/uretilen/PermissionConfig";
import { ajanSatiri } from "../sohbet/IlkAcilis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import type { ThemeChoice } from "../tema/tema";
import type { Kabuk } from "../uygulama/kabuk";
import { AyarlarKabugu, type AyarSayfasi } from "./AyarlarKabugu";
import { GenelSayfasi } from "./GenelSayfasi";
import { GorunumSayfasi } from "./GorunumSayfasi";
import { GuvenlikSayfasi, KayitHatasi } from "./GuvenlikSayfasi";
import { HakkindaSayfasi } from "./HakkindaSayfasi";
import { HesaplarSayfasi } from "./HesaplarSayfasi";
import { KomutKurallari } from "./KomutKurallari";
import { useAyarMetinleri } from "./metinler";

/** The part of the core client the settings use; tests pass a fake. */
export type AyarlarCekirdegi = Pick<Istemci, "istek">;

/** The part of the desktop shell the settings use; tests pass a fake. */
export type AyarlarKabuk = Pick<Kabuk, "acilistaBaslat" | "acilistaBaslatAyarla">;

/** The pages with something that works today, in the design's menu order. */
const CANLI_SAYFALAR = ["genel", "hesaplar", "gorunum", "guvenlik", "hakkinda"] as const;
export type CanliSayfa = (typeof CANLI_SAYFALAR)[number];

function canliMi(sayfa: AyarSayfasi): sayfa is CanliSayfa {
  return CANLI_SAYFALAR.some((canli) => canli === sayfa);
}

interface Hata {
  baslik: string;
  neden: string;
}

interface AyarlarProps {
  cekirdek: AyarlarCekirdegi;
  kabuk: AyarlarKabuk;
  /** What the core last said about each agent; `null` while it has not answered. */
  ajanRaporlari: AgentReport[] | null;
  onYenidenTara: () => void;
  tema: ThemeChoice;
  onTema: (secim: ThemeChoice) => void;
  /** The page it opens on; the general one unless something led to another. */
  ilkSayfa?: CanliSayfa;
  onKapat: () => void;
}

/**
 * The settings in the live app. Only what the core and the shell support today
 * is shown; every change goes to them when the user picks it, and the page
 * shows what they hold afterwards, never the unsaved choice.
 */
export function Ayarlar({
  cekirdek,
  kabuk,
  ajanRaporlari,
  onYenidenTara,
  tema,
  onTema,
  ilkSayfa = CANLI_SAYFALAR[0],
  onKapat,
}: AyarlarProps) {
  const m = useAyarMetinleri();
  const s = useSohbetMetinleri();
  const [sayfa, setSayfa] = useState<CanliSayfa>(ilkSayfa);
  const [kurallarAcik, setKurallarAcik] = useState(false);
  const [acilis, setAcilis] = useState<boolean | null>(null);
  const [ayar, setAyar] = useState<PermissionConfig | null>(null);
  const [hata, setHata] = useState<Hata | null>(null);
  const [bekliyor, setBekliyor] = useState(false);

  const acilisiOku = useCallback(async () => {
    setAcilis(await kabuk.acilistaBaslat());
  }, [kabuk]);

  const ayariOku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_permission_settings" });
    if (cevap.type === "permission_settings") {
      setAyar(cevap.settings);
    }
  }, [cekirdek]);

  const okumayiDene = useCallback(
    (oku: () => Promise<void>) => {
      oku().catch((sorun: unknown) => setHata({ baslik: m.okunamadi, neden: neden(sorun) }));
    },
    [m.okunamadi],
  );

  // The first page is the general one; each other page reads its settings when opened.
  useEffect(() => okumayiDene(acilisiOku), [okumayiDene, acilisiOku]);

  /** Writes a change, then reads back what was kept; resolves to whether it was taken. */
  const degistir = async (yaz: () => Promise<unknown>, oku: () => Promise<void>) => {
    setBekliyor(true);
    try {
      await yaz();
      setHata(null);
      await oku();
      return true;
    } catch (sorun) {
      setHata({ baslik: m.kaydedilemedi, neden: neden(sorun) });
      return false;
    } finally {
      setBekliyor(false);
    }
  };

  /** Sends the whole configuration to the core. */
  const kaydet = (yeni: PermissionConfig) =>
    degistir(
      () => cekirdek.istek({ method: "set_permission_settings", params: { settings: yeni } }),
      ayariOku,
    );

  const sec = (yeni: AyarSayfasi) => {
    if (!canliMi(yeni)) {
      return;
    }
    setSayfa(yeni);
    setKurallarAcik(false);
    setHata(null);
    if (yeni === "genel" && acilis === null) {
      okumayiDene(acilisiOku);
    }
    if (yeni === "guvenlik" && !ayar) {
      okumayiDene(ayariOku);
    }
  };

  const hataKarti = hata && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />;

  const govde = () => {
    switch (sayfa) {
      case "genel":
        if (acilis === null) {
          return hataKarti;
        }
        return (
          <GenelSayfasi
            acilistaBaslat={acilis}
            onAcilistaBaslat={(acik) =>
              void degistir(() => kabuk.acilistaBaslatAyarla(acik), acilisiOku)
            }
            bekliyor={bekliyor}
            hata={hataKarti}
            tumu={false}
          />
        );
      case "hesaplar":
        return (
          <HesaplarSayfasi
            ajanlar={ajanRaporlari?.map((rapor) => ajanSatiri(rapor, s)) ?? null}
            onYenidenTara={onYenidenTara}
            tumu={false}
          />
        );
      case "gorunum":
        return <GorunumSayfasi secili={tema} onSec={onTema} tumu={false} />;
      case "guvenlik":
        if (!ayar) {
          return hataKarti;
        }
        return kurallarAcik ? (
          <KomutKurallari
            kurallar={ayar.rules}
            onKaydet={(kurallar) => kaydet({ ...ayar, rules: kurallar })}
            bekliyor={bekliyor}
            hata={hataKarti}
            tumu={false}
          />
        ) : (
          <GuvenlikSayfasi
            kabuk={ayar.shell_mode}
            dosya={ayar.file_mode}
            onKabuk={(kip) => {
              if (kip !== ayar.shell_mode) {
                void kaydet({ ...ayar, shell_mode: kip });
              }
            }}
            onDosya={(kip) => {
              if (kip !== ayar.file_mode) {
                void kaydet({ ...ayar, file_mode: kip });
              }
            }}
            bekliyor={bekliyor}
            onKomutKurallari={() => {
              setKurallarAcik(true);
              setHata(null);
            }}
            hata={hataKarti}
            tumu={false}
          />
        );
      case "hakkinda":
        return <HakkindaSayfasi surum={version} tumu={false} />;
    }
  };

  return (
    <AyarlarKabugu
      sayfalar={CANLI_SAYFALAR}
      aktif={sayfa}
      tasarim={false}
      onSec={sec}
      onKapat={onKapat}
    >
      {govde()}
    </AyarlarKabugu>
  );
}

/** The core's own reason (`IstekHatasi`), or the error's message when the request never reached it. */
function neden(sorun: unknown): string {
  return sorun instanceof Error ? sorun.message : String(sorun);
}
