import { type ReactNode, useContext } from "react";
import { CodexIzinleri, type CodexIzni } from "../codexIzinleri/CodexIzinleri";
import { type Gevseme, onayGevsekMi } from "../codexIzinleri/erisim";
import { useCodexIzinMetinleri } from "../codexIzinleri/metinler";
import { Simge } from "../ortak/Simge";
import { PolitikaBaglami, useKilitler } from "../politika/kilitler";
import { usePolitikaMetinleri } from "../politika/metinler";
import { IzinliSaglayicilar, PolitikaYuzeyleri } from "../politika/PolitikaSatirlari";
import { PolitikaSeridi } from "../politika/PolitikaSeridi";
import type { FileMode } from "../protokol/uretilen/FileMode";
import type { ShellMode } from "../protokol/uretilen/ShellMode";
import { useYardimMetinleri } from "../yardim/metinler";
import { YardimBalonu } from "../yardim/YardimBalonu";
import { GevsetildiIsareti } from "./GevsetildiIsareti";
import { dosyaGevsekMi, kabukGevsekMi } from "./gevsek";
import { ayarKimligi } from "./guvenlik/ayarYeri";
import { useAyarMetinleri } from "./metinler";
import { Anahtar, GecisSatiri, Grup, Satir, Secim } from "./parcalar";

const KABUK_KIPLERI: readonly ShellMode[] = ["ask_always", "skip_safe_list", "never_ask"];
const DOSYA_KIPLERI: readonly FileMode[] = ["ask_always", "free_in_project"];

interface GuvenlikSayfasiProps {
  kabuk: ShellMode;
  dosya: FileMode;
  /** The design draws one frame without Codex's settings. */
  codex?: CodexIzni;
  /** The warning the design's sample draws open. */
  codexSorusu?: Gevseme;
  /** The first row's help is drawn open; the design's sample shows it. */
  yardimAcik?: boolean;
  onKabuk?: (kip: ShellMode) => void;
  onDosya?: (kip: FileMode) => void;
  onCodex?: (izin: CodexIzni) => void;
  /** A change is being saved; the choices wait for the core's answer. */
  bekliyor?: boolean;
  /** Opens the command rules; the design draws no row for it, so only the live app has one. */
  onKomutKurallari?: () => void;
  /** Reads the policy file again, offered while it is not understood. */
  onPolitikayiOku?: () => void;
  /** Why the last change was not saved, shown above the settings. */
  hata?: ReactNode;
  /** The groups after the settings; see `GuvenlikEkleri`. */
  ekler?: ReactNode;
  /** The rows the core does not support yet are drawn only in the design-data mode. */
  tumu: boolean;
}

/** The security and permissions page (v3b.py `security_page`). */
export function GuvenlikSayfasi({
  kabuk,
  dosya,
  codex,
  codexSorusu,
  yardimAcik,
  onKabuk,
  onDosya,
  onCodex,
  bekliyor = false,
  onKomutKurallari,
  onPolitikayiOku,
  hata,
  ekler,
  tumu,
}: GuvenlikSayfasiProps) {
  const m = useAyarMetinleri();
  const codexMetinleri = useCodexIzinMetinleri();
  const yardim = useYardimMetinleri();
  const politikaMetinleri = usePolitikaMetinleri();
  const politika = useContext(PolitikaBaglami);
  const politikaHali = politika?.state.kind ?? "absent";
  const kilitler = useKilitler();
  const codexOnayi = codex?.erisim.approval;
  const codexGevsek = codexOnayi !== undefined && onayGevsekMi(codexOnayi);
  const agKipleri = [
    { deger: "off", ad: m.kapali },
    { deger: "ask", ad: m.sor },
    { deger: "on", ad: m.acik },
  ] as const;
  // The design's frames of a policy file and of Codex's settings leave these out.
  const otekiGruplar = tumu && politikaHali === "absent";
  const isaret = (gevsek: boolean) => gevsek && <GevsetildiIsareti />;
  return (
    <>
      <PolitikaSeridi onYenidenOku={onPolitikayiOku} bekliyor={bekliyor} />
      {hata}
      <Grup baslik={m.izinler}>
        <Satir
          ad={m.kabukKomutlari}
          aciklama={
            codexGevsek
              ? codexMetinleri.kabukNotu(codexMetinleri.onay[codexOnayi].ad)
              : codex && m.ucAjanaOrtak
          }
          yardim={
            <YardimBalonu ad={m.kabukKomutlari} {...yardim.kabukKomutlari} ilkAcik={yardimAcik} />
          }
          isaret={isaret(kabukGevsekMi(kabuk) || codexGevsek)}
          kimlik={ayarKimligi("kabuk")}
          kilit={kilitler.kabuk}
        >
          <Secim
            etiket={m.kabukKomutlari}
            secenekler={KABUK_KIPLERI.map((kip) => ({ deger: kip, ad: m.kabukKipleri[kip] }))}
            secili={kabuk}
            onSec={onKabuk}
            bekliyor={bekliyor}
          />
        </Satir>
        <Satir
          ad={m.dosyaYazma}
          aciklama={codex && m.ucAjanaOrtak}
          yardim={<YardimBalonu ad={m.dosyaYazma} {...yardim.dosyaYazma} />}
          isaret={isaret(dosyaGevsekMi(dosya))}
          kilit={kilitler.dosya}
        >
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
          <Satir ad={m.agErisimi} aciklama={m.agErisimiAciklama} kilit={kilitler.ag}>
            <Secim
              etiket={m.agErisimi}
              secenekler={agKipleri}
              secili={politika?.limits.network ?? "ask"}
            />
          </Satir>
        )}
        <IzinliSaglayicilar />
        {otekiGruplar && (
          <>
            <Satir
              ad={m.telefondanSiki}
              aciklama={m.kapatilamaz}
              yardim={<YardimBalonu ad={yardim.sikiModAdi} {...yardim.sikiMod} />}
            >
              <span className="pill">{m.herZamanAcik}</span>
            </Satir>
            <Satir ad={m.isDevri} aciklama={m.isDevriAciklama}>
              <Anahtar acik etiket={m.isDevri} />
            </Satir>
          </>
        )}
      </Grup>
      {codex && (
        <div className="gd-yer" id={ayarKimligi("codex")}>
          <CodexIzinleri
            {...codex}
            onDegistir={onCodex}
            bekliyor={bekliyor}
            ilkSoru={codexSorusu}
          />
        </div>
      )}
      {politikaHali !== "absent" && <PolitikaYuzeyleri tumu={tumu} />}
      {otekiGruplar && !codex && (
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
      {politikaHali === "active" && (
        <div className="note2">
          <Simge ad="shield" boyut={14} />
          {politikaMetinleri.not}
        </div>
      )}
      {(!tumu || otekiGruplar) && (
        <div className="note2">
          <Simge ad="shield" boyut={14} />
          {m.guvenlikNotu}
        </div>
      )}
      {ekler}
    </>
  );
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
