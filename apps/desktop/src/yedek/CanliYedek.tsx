import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { neden } from "../ayarlar/neden";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { BackupEntry } from "../protokol/uretilen/BackupEntry";
import type { BackupListing } from "../protokol/uretilen/BackupListing";
import type { BackupPreview } from "../protokol/uretilen/BackupPreview";
import type { BackupProblem } from "../protokol/uretilen/BackupProblem";
import type { BackupSecrets } from "../protokol/uretilen/BackupSecrets";
import type { Kabuk } from "../uygulama/kabuk";
import { BulguPenceresi } from "./BulguPenceresi";
import { GeriYukle } from "./GeriYukle";
import { useYedekMetinleri } from "./metinler";
import { Korumalar, PencereSorunu, Risk, YedekPenceresi } from "./YedekPenceresi";
import { YedekSayfasi } from "./YedekSayfasi";

type Cekirdek = Pick<Istemci, "istek">;
/** What the page needs from the shell; without it there is nothing to pick with. */
export type YedekKabugu = Partial<Pick<Kabuk, "klasorSec" | "anahtarDosyasiSec" | "yenidenBaslat">>;

interface CanliYedekProps {
  cekirdek: Cekirdek;
  kabuk: YedekKabugu;
  simdi?: () => Date;
}

interface Hata {
  baslik: string;
  neden: string;
}

type Pencere =
  | { tur: "bulgu"; bulgular: BackupSecrets }
  | { tur: "anahtar" }
  | { tur: "geri"; yedek: BackupEntry };

/**
 * The backups with the core behind them. The page never learns the key: it
 * hands the core the place of a file and hears what became of it.
 */
export function CanliYedek({ cekirdek, kabuk, simdi = () => new Date() }: CanliYedekProps) {
  const m = useYedekMetinleri();
  const [liste, setListe] = useState<BackupListing | null>(null);
  const [yazilmayan, setYazilmayan] = useState<{ at: number; bulgular: BackupSecrets } | null>(
    null,
  );
  const [pencere, setPencere] = useState<Pencere | null>(null);
  const [is, setIs] = useState<"yedek" | "baska" | null>("baska");
  const [hata, setHata] = useState<Hata | null>(null);
  const [oldu, setOldu] = useState<string | null>(null);

  const oku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "list_backups" });
    if (cevap.type === "backups") {
      setListe(cevap.listing);
    }
  }, [cekirdek]);

  /** One thing at a time; what went wrong is shown under the title of what was tried. */
  const dene = useCallback(
    async (baslik: string, yap: () => Promise<void>, tur: "yedek" | "baska" = "baska") => {
      setIs(tur);
      setHata(null);
      setOldu(null);
      try {
        await yap();
      } catch (sorun) {
        setHata({ baslik, neden: neden(sorun) });
      } finally {
        setIs(null);
      }
    },
    [],
  );

  // Once for each time the page opens, whatever changes while it is open.
  const bakildi = useRef(false);
  useEffect(() => {
    if (!bakildi.current) {
      bakildi.current = true;
      void dene(m.okunamadi, oku);
    }
  }, [dene, oku, m.okunamadi]);

  const klasorSec = async () => {
    const klasor = await kabuk.klasorSec?.();
    if (!klasor) {
      return;
    }
    await dene(m.klasorOlmaz, async () => {
      const cevap = await cekirdek.istek({
        method: "set_backup_folder",
        params: { folder: klasor },
      });
      if (cevap.type === "backup_folder" && cevap.problem) {
        throw new Error(m.yer[cevap.problem]);
      }
      await oku();
    });
  };

  /** The backup is written already, so what goes wrong here is said on its own. */
  const depoyaGonder = async (file: string) => {
    setOldu(`${m.yazildi(file)} ${m.gonderiliyor}`);
    let engel: string;
    try {
      const cevap = await cekirdek.istek({ method: "send_backup", params: { file } });
      if (cevap.type !== "backup_sent") {
        return;
      }
      if (cevap.sending.outcome === "sent") {
        setOldu(m.gonderildi(cevap.sending.branch));
        await oku();
        return;
      }
      engel = m.gonderimSorunu[cevap.sending.problem];
    } catch (sorun) {
      engel = neden(sorun);
    }
    setOldu(null);
    setHata({ baslik: m.gonderilemedi, neden: engel });
  };

  const yedekle = (gizle: boolean) =>
    dene(
      m.yedeklenemedi,
      async () => {
        const cevap = await cekirdek.istek({
          method: "make_backup",
          params: { hide_secrets: gizle },
        });
        if (cevap.type !== "backup_write") {
          return;
        }
        const { write } = cevap;
        if (write.outcome === "holds_secret") {
          setYazilmayan({ at: simdi().getTime(), bulgular: write.secrets });
          setPencere({ tur: "bulgu", bulgular: write.secrets });
          return;
        }
        setPencere(null);
        // The list says why the folder cannot be used as well.
        await oku();
        if (write.outcome === "refused") {
          throw new Error(write.problem ? m.yer[write.problem] : m.klasorYok);
        }
        setYazilmayan(null);
        setOldu(m.yazildi(write.file));
        if (liste?.remote.on) {
          await depoyaGonder(write.file);
        }
      },
      "yedek",
    );

  const anahtariYaz = async () => {
    const klasor = await kabuk.klasorSec?.();
    if (!klasor) {
      return;
    }
    setPencere(null);
    await dene(m.anahtarYazilamadi, async () => {
      const cevap = await cekirdek.istek({
        method: "export_backup_key",
        params: { folder: klasor },
      });
      if (cevap.type !== "backup_key_export") {
        return;
      }
      if (cevap.export.outcome === "refused") {
        throw new Error(m.yer[cevap.export.problem]);
      }
      await oku();
      setOldu(m.anahtarYazildi(cevap.export.file));
    });
  };

  const { yenidenBaslat } = kabuk;
  const baslat = async () => {
    try {
      await yenidenBaslat?.();
    } catch {
      setHata({ baslik: m.hazir, neden: m.baslatilamadi });
    }
  };

  const haber = (
    <>
      {hata && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />}
      {oldu && (
        <div className="note2 yed-haber" role="status">
          <Simge ad="check" boyut={14} />
          <span>{oldu}</span>
        </div>
      )}
    </>
  );
  if (!liste) {
    return (
      <>
        {haber}
        {is ? (
          <p className="help" role="status">
            {m.bakiliyor}
          </p>
        ) : (
          <div>
            <button type="button" className="btn2" onClick={() => void dene(m.okunamadi, oku)}>
              {m.yenidenDene}
            </button>
          </div>
        )}
      </>
    );
  }
  return (
    <>
      <YedekSayfasi
        liste={liste}
        yazilmayan={yazilmayan && { at: yazilmayan.at, yer: yazilmayan.bulgular.total }}
        onYedekle={() => void yedekle(false)}
        onGeriYukle={(yedek) => setPencere({ tur: "geri", yedek })}
        onBulgu={() => yazilmayan && setPencere({ tur: "bulgu", bulgular: yazilmayan.bulgular })}
        onKlasorSec={kabuk.klasorSec && (() => void klasorSec())}
        onAnahtar={() => setPencere({ tur: "anahtar" })}
        onOzen={(care) =>
          void dene(m.ozenDegismedi, async () => {
            await cekirdek.istek({ method: "set_backup_care", params: { care } });
            await oku();
          })
        }
        onUzak={(address, on) =>
          void dene(m.adresKaydedilemedi, async () => {
            const cevap = await cekirdek.istek({
              method: "set_backup_remote",
              params: { address, on },
            });
            if (cevap.type === "backup_remote" && cevap.problem) {
              throw new Error(m.adresSorunu[cevap.problem]);
            }
            await oku();
          })
        }
        onYenidenBaslat={yenidenBaslat && (() => void baslat())}
        bekliyor={is !== null}
        yedekleniyor={is === "yedek"}
        haber={haber}
        simdi={simdi()}
        tumu={false}
      />
      {pencere?.tur === "bulgu" && (
        <BulguPenceresi
          bulgular={pencere.bulgular}
          suruyor={is === "yedek"}
          onGizle={() => void yedekle(true)}
          onKapat={() => setPencere(null)}
          simdi={simdi()}
        />
      )}
      {pencere?.tur === "anahtar" && (
        <AnahtarPenceresi onYaz={() => void anahtariYaz()} onKapat={() => setPencere(null)} />
      )}
      {pencere?.tur === "geri" && (
        <CanliGeriYukle
          cekirdek={cekirdek}
          yedek={pencere.yedek}
          anahtarDosyasiSec={kabuk.anahtarDosyasiSec}
          onHazir={() => {
            setPencere(null);
            void dene(m.okunamadi, oku).then(baslat);
          }}
          onKapat={() => setPencere(null)}
          simdi={simdi()}
        />
      )}
    </>
  );
}

/** Says what the key opens before it is written anywhere. */
function AnahtarPenceresi({ onYaz, onKapat }: { onYaz: () => void; onKapat: () => void }) {
  const m = useYedekMetinleri();
  return (
    <YedekPenceresi
      simge="key"
      baslik={m.anahtarAktar}
      onay={{ ad: m.anahtarYaz, onOnay: onYaz }}
      onKapat={onKapat}
    >
      <Risk>{m.anahtarUyari}</Risk>
      <p className="help">{m.anahtarNerede}</p>
      <Korumalar baslik={m.koruma} ogeler={[m.anahtarBesideDegil, m.anahtarGosterilmez]} />
    </YedekPenceresi>
  );
}

interface CanliGeriYukleProps {
  cekirdek: Cekirdek;
  yedek: BackupEntry;
  anahtarDosyasiSec?: () => Promise<string | null>;
  /** The restore waits for Phoenix to start again. */
  onHazir: () => void;
  onKapat: () => void;
  simdi: Date;
}

/** Looks through one backup, shows what restoring it would do, and has it done. */
function CanliGeriYukle({
  cekirdek,
  yedek,
  anahtarDosyasiSec,
  onHazir,
  onKapat,
  simdi,
}: CanliGeriYukleProps) {
  const m = useYedekMetinleri();
  const { file } = yedek;
  const [anahtar, setAnahtar] = useState<string | null>(null);
  const [onizleme, setOnizleme] = useState<BackupPreview | null>(null);
  const [engel, setEngel] = useState<BackupProblem | null>(
    yedek.state === "other_key" ? "other_key" : null,
  );
  const [sorun, setSorun] = useState<string | null>(null);
  const [bulgular, setBulgular] = useState<BackupSecrets | null>(null);
  const [suruyor, setSuruyor] = useState(false);

  const onizle = useCallback(
    async (anahtarDosyasi: string | null) => {
      setEngel(null);
      setOnizleme(null);
      try {
        const cevap = await cekirdek.istek({
          method: "preview_backup",
          params: { file, key_file: anahtarDosyasi },
        });
        if (cevap.type !== "backup_preview") {
          return;
        }
        if (cevap.opening.outcome === "refused") {
          setEngel(cevap.opening.problem);
        } else {
          setAnahtar(anahtarDosyasi);
          setOnizleme(cevap.opening.preview);
        }
      } catch (hata) {
        setSorun(neden(hata));
      }
    },
    [cekirdek, file],
  );

  // This computer's own key is tried once; another one is the user's to give.
  const bakildi = useRef(yedek.state === "other_key");
  useEffect(() => {
    if (!bakildi.current) {
      bakildi.current = true;
      void onizle(null);
    }
  }, [onizle]);

  const anahtarSec = async () => {
    const dosya = await anahtarDosyasiSec?.();
    if (dosya) {
      setSorun(null);
      await onizle(dosya);
    }
  };

  const geriYukle = async (gizle: boolean) => {
    if (!onizleme) {
      return;
    }
    setSuruyor(true);
    setSorun(null);
    try {
      const cevap = await cekirdek.istek({
        method: "restore_backup",
        params: {
          file,
          key_file: anahtar,
          fingerprint: onizleme.fingerprint,
          hide_secrets: gizle,
        },
      });
      if (cevap.type !== "backup_restore") {
        return;
      }
      const { restore } = cevap;
      setBulgular(restore.outcome === "holds_secret" ? restore.secrets : null);
      switch (restore.outcome) {
        case "prepared":
          onHazir();
          break;
        case "changed":
          await onizle(anahtar);
          setSorun(m.degisti);
          break;
        case "busy":
          setSorun(m.mesgul);
          break;
        case "not_kept":
          setSorun(`${m.saklanamadi} ${restore.problem ? m.yer[restore.problem] : m.klasorYok}`);
          break;
        case "refused":
          setOnizleme(null);
          setEngel(restore.problem);
          break;
        case "holds_secret":
          break;
      }
    } catch (hata) {
      setSorun(`${m.geriYuklenemedi}: ${neden(hata)}`);
    } finally {
      setSuruyor(false);
    }
  };

  if (bulgular) {
    return (
      <BulguPenceresi
        bulgular={bulgular}
        geriYuklenecek
        suruyor={suruyor}
        onGizle={() => void geriYukle(true)}
        onKapat={onKapat}
        simdi={simdi}
      />
    );
  }
  const anahtarSorulur = engel === "other_key" || engel === "not_a_key_file";
  const bakiliyor = !onizleme && !engel && !sorun;
  let haber: ReactNode = null;
  if (bakiliyor) {
    haber = (
      <p className="help" role="status">
        {m.yedegeBakiliyor}
      </p>
    );
  } else if (engel || sorun) {
    haber = (
      <>
        <PencereSorunu>{engel ? m.sorun[engel] : sorun}</PencereSorunu>
        {anahtarSorulur && (
          <div className="yed-anahtar">
            <span>{m.anahtarGerek}</span>
            {anahtarDosyasiSec && (
              <button type="button" className="btn2" onClick={() => void anahtarSec()}>
                <Simge ad="key" boyut={14} />
                {m.anahtarSec}
              </button>
            )}
          </div>
        )}
      </>
    );
  }
  return (
    <GeriYukle
      onizleme={onizleme}
      zaman={yedek.at_ms}
      haber={haber}
      suruyor={suruyor}
      onGeriYukle={() => void geriYukle(false)}
      onKapat={onKapat}
      simdi={simdi}
    />
  );
}
