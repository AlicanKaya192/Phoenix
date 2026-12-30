import { type ReactNode, useCallback, useEffect, useState } from "react";
import { GuvenilenKlasorler } from "../../klasorGuveni/GuvenilenKlasorler";
import { useSimdi } from "../../kullanim/Kullanim";
import type { SavedRule } from "../../protokol/uretilen/SavedRule";
import type { SecurityAudit } from "../../protokol/uretilen/SecurityAudit";
import type { AyarlarCekirdegi, AyarlarKabuk } from "../Ayarlar";
import { KayitHatasi } from "../GuvenlikSayfasi";
import { neden } from "../neden";
import { ayaraGit } from "./ayarYeri";
import { GuvenlikDenetimi } from "./GuvenlikDenetimi";
import { KayitliIzinler } from "./KayitliIzinler";
import { useGuvenlikMetinleri } from "./metinler";
import { TanilamaPaketi } from "./TanilamaPaketi";

type Bolum = "izinler" | "denetim" | "tanilama";

const simdikiAn = () => new Date();

interface GuvenlikEkleriProps {
  cekirdek: AyarlarCekirdegi;
  tanilamaKaydet: AyarlarKabuk["tanilamaKaydet"];
  /** Whether answers may be kept from the permission card. */
  kayitAcik: boolean;
  onKayitAcik: (acik: boolean) => void;
  /** The settings are being saved; the switch waits. */
  bekliyor: boolean;
  /** Held by the settings, so the last audit stays while the user looks at other pages. */
  denetim: SecurityAudit | null;
  onDenetim: (denetim: SecurityAudit) => void;
  simdi?: () => Date;
}

/** The kept permissions, the audit and the diagnostic package, as the core and the shell do them. */
export function GuvenlikEkleri({
  cekirdek,
  tanilamaKaydet,
  kayitAcik,
  onKayitAcik,
  bekliyor,
  denetim,
  onDenetim,
  simdi = simdikiAn,
}: GuvenlikEkleriProps) {
  const m = useGuvenlikMetinleri();
  const an = useSimdi(simdi);
  const [izinler, setIzinler] = useState<SavedRule[]>([]);
  const [paketKaydedildi, setPaketKaydedildi] = useState(false);
  const [suren, setSuren] = useState<Bolum | null>(null);
  const [hata, setHata] = useState<{ bolum: Bolum; baslik: string; neden: string } | null>(null);

  const izinleriOku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "list_saved_rules" });
    if (cevap.type === "saved_rules") {
      setIzinler(cevap.rules);
    }
  }, [cekirdek]);

  useEffect(() => {
    izinleriOku().catch((sorun: unknown) =>
      setHata({ bolum: "izinler", baslik: m.kayitlarOkunamadi, neden: neden(sorun) }),
    );
  }, [izinleriOku, m.kayitlarOkunamadi]);

  /** Does one group's work; a failure is told above that group. */
  const yap = async (bolum: Bolum, baslik: string, is: () => Promise<void>) => {
    setSuren(bolum);
    setHata(null);
    try {
      await is();
    } catch (sorun) {
      setHata({ bolum, baslik, neden: neden(sorun) });
    } finally {
      setSuren(null);
    }
  };

  const kaldir = (izin: SavedRule) =>
    yap("izinler", m.izinKaldirilamadi, async () => {
      await cekirdek.istek({ method: "remove_saved_rule", params: { id: izin.id } });
      await izinleriOku();
    });

  const denetle = () =>
    yap("denetim", m.denetlenemedi, async () => {
      const cevap = await cekirdek.istek({ method: "audit_security" });
      if (cevap.type === "security_audit") {
        onDenetim(cevap.audit);
      }
    });

  const paketle = (kaydet: (metin: string) => Promise<boolean>) =>
    yap("tanilama", m.paketKaydedilemedi, async () => {
      setPaketKaydedildi(false);
      const cevap = await cekirdek.istek({ method: "diagnostic_package" });
      if (cevap.type === "diagnostic_package") {
        setPaketKaydedildi(await kaydet(cevap.text));
      }
    });

  const hatasi = (bolum: Bolum): ReactNode =>
    hata?.bolum === bolum && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />;

  return (
    <>
      <KayitliIzinler
        acik={kayitAcik}
        izinler={izinler}
        simdi={an}
        onAcik={onKayitAcik}
        onKaldir={(izin) => void kaldir(izin)}
        bekliyor={bekliyor || suren === "izinler"}
        hata={hatasi("izinler")}
      />
      <GuvenilenKlasorler cekirdek={cekirdek} />
      <GuvenlikDenetimi
        denetim={denetim}
        simdi={an}
        onDenetle={() => void denetle()}
        onAyaraGit={ayaraGit}
        bekliyor={suren === "denetim"}
        hata={hatasi("denetim")}
      />
      {tanilamaKaydet && (
        <TanilamaPaketi
          onOlustur={() => void paketle(tanilamaKaydet)}
          bekliyor={suren === "tanilama"}
          kaydedildi={paketKaydedildi}
          hata={hatasi("tanilama")}
        />
      )}
    </>
  );
}
