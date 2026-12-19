import type { ReactNode } from "react";
import { Simge } from "../ortak/Simge";
import type { FileMode } from "../protokol/uretilen/FileMode";
import type { ShellMode } from "../protokol/uretilen/ShellMode";
import { dosyaGevsekMi, kabukGevsekMi } from "./gevsek";
import { useAyarMetinleri } from "./metinler";
import { Anahtar, GecisSatiri, Grup, Satir, Secim } from "./parcalar";

const KABUK_KIPLERI: readonly ShellMode[] = ["ask_always", "skip_safe_list", "never_ask"];
const DOSYA_KIPLERI: readonly FileMode[] = ["ask_always", "free_in_project"];

interface GuvenlikSayfasiProps {
  kabuk: ShellMode;
  dosya: FileMode;
  onKabuk?: (kip: ShellMode) => void;
  onDosya?: (kip: FileMode) => void;
  /** A change is being saved; the choices wait for the core's answer. */
  bekliyor?: boolean;
  /** Opens the command rules; the design draws no row for it, so only the live app has one. */
  onKomutKurallari?: () => void;
  /** Why the last change was not saved, shown above the settings. */
  hata?: ReactNode;
  /** The rows the core does not support yet are drawn only in the design-data mode. */
  tumu: boolean;
}

/** The security and permissions page (v3b.py `security_page`). */
export function GuvenlikSayfasi({
  kabuk,
  dosya,
  onKabuk,
  onDosya,
  bekliyor = false,
  onKomutKurallari,
  hata,
  tumu,
}: GuvenlikSayfasiProps) {
  const m = useAyarMetinleri();
  const agKipleri = [
    { deger: "kapali", ad: m.kapali },
    { deger: "sor", ad: m.sor },
    { deger: "acik", ad: m.acik },
  ] as const;
  // The design's frame (v3b.py `security_page`) draws its sample modes unmarked.
  const isaret = (gevsek: boolean) => !tumu && gevsek && <GevsekIsareti />;
  return (
    <>
      {hata}
      <Grup baslik={m.izinler}>
        <Satir ad={m.kabukKomutlari} isaret={isaret(kabukGevsekMi(kabuk))}>
          <Secim
            etiket={m.kabukKomutlari}
            secenekler={KABUK_KIPLERI.map((kip) => ({ deger: kip, ad: m.kabukKipleri[kip] }))}
            secili={kabuk}
            onSec={onKabuk}
            bekliyor={bekliyor}
          />
        </Satir>
        <Satir ad={m.dosyaYazma} isaret={isaret(dosyaGevsekMi(dosya))}>
          <Secim
            etiket={m.dosyaYazma}
            secenekler={DOSYA_KIPLERI.map((kip) => ({ deger: kip, ad: m.dosyaKipleri[kip] }))}
            secili={dosya}
            onSec={onDosya}
            bekliyor={bekliyor}
          />
        </Satir>
        {onKomutKurallari && (
          <GecisSatiri
            ad={m.komutKurallari}
            aciklama={m.komutKurallariAciklama}
            onClick={onKomutKurallari}
          />
        )}
        {tumu && (
          <>
            <Satir ad={m.agErisimi} aciklama={m.agErisimiAciklama}>
              <Secim etiket={m.agErisimi} secenekler={agKipleri} secili="sor" />
            </Satir>
            <Satir ad={m.telefondanSiki} aciklama={m.kapatilamaz}>
              <span className="pill">{m.herZamanAcik}</span>
            </Satir>
            <Satir ad={m.isDevri} aciklama={m.isDevriAciklama}>
              <Anahtar acik etiket={m.isDevri} />
            </Satir>
          </>
        )}
      </Grup>
      {tumu && (
        <>
          <Grup baslik={m.veri}>
            <Satir ad={m.sirlariMaskele} aciklama={m.sirlariMaskeleAciklama}>
              <Anahtar acik etiket={m.sirlariMaskele} />
            </Satir>
            <Satir ad={m.gecmisiSifrele} aciklama={m.gecmisiSifreleAciklama}>
              <Anahtar acik etiket={m.gecmisiSifrele} />
            </Satir>
            <Satir ad={m.gizliDosyalar} aciklama={m.gizliDosyalarAciklama}>
              <Anahtar acik etiket={m.gizliDosyalar} />
            </Satir>
          </Grup>
          <Grup baslik={m.baglantilar}>
            <Satir ad={m.uzaktanErisim} aciklama={m.uzaktanErisimAciklama}>
              <Anahtar acik={false} etiket={m.uzaktanErisim} />
            </Satir>
            <Satir ad={m.aktarmaSunucusu} aciklama={m.aktarmaSunucusuAciklama}>
              <Anahtar acik={false} etiket={m.aktarmaSunucusu} />
            </Satir>
            <Satir ad={m.uzakModeller} aciklama={m.uzakModellerAciklama}>
              <Anahtar acik={false} etiket={m.uzakModeller} />
            </Satir>
          </Grup>
        </>
      )}
      <div className="note2">
        <Simge ad="shield" boyut={14} />
        {m.guvenlikNotu}
      </div>
    </>
  );
}

/** The yellow mark the design's note promises next to a loosened setting. */
function GevsekIsareti() {
  const m = useAyarMetinleri();
  return <i className="dot ay-gevsek" role="img" aria-label={m.gevsetildi} title={m.gevsetildi} />;
}

/** Why the core did not take a change, in its own words. */
export function KayitHatasi({ baslik, neden }: { baslik: string; neden: string }) {
  return (
    <div className="note2 ay-hata" role="alert">
      <Simge ad="alert" boyut={14} />
      <span className="pcol">
        <b>{baslik}</b>
        <span>{neden}</span>
      </span>
    </div>
  );
}
