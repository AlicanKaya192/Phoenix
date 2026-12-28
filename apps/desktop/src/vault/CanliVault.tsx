import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { neden } from "../ayarlar/neden";
import { ondePencereVarMi } from "../komutlar/onde";
import { type CikisYeri, useCikis } from "../ortak/cikis";
import { IkincilDugme } from "../ortak/Dugme";
import { useSurukleme } from "../pencere/usePencere";
import type { VaultHit } from "../protokol/uretilen/VaultHit";
import type { VaultNote } from "../protokol/uretilen/VaultNote";
import type { VaultStructure } from "../protokol/uretilen/VaultStructure";
import { klasoru, notAdi } from "./agac";
import { CanliCopKutusu } from "./CopKutusu";
import { useVaultMetinleri } from "./metinler";
import { Bildirim, NotEkrani } from "./NotEkrani";
import type { SilinenSatir } from "./notMenusu";
import { useVault, type VaultCekirdegi } from "./useVault";
import { VaultHaritasi } from "./VaultHaritasi";
import {
  VaultDurumu,
  VaultKabugu,
  VaultKenari,
  VaultSekmeleri,
  type VaultSekmesi,
} from "./VaultKabugu";

/** A pause this long in the typing starts a search. */
const ARAMA_BEKLEME_MS = 150;

interface CanliVaultProps {
  cekirdek: VaultCekirdegi;
  /** The note it opens on; without one it opens on the map. */
  ilkNot?: string | null;
  onSohbeteDon: () => void;
  /** Opens the settings on the vault's page. */
  onAyarlar: () => void;
  /** Where the window finds the way out, for its shortcuts and its palette. */
  cikis?: CikisYeri;
  simdi: () => Date;
}

/** The text being edited, and the state of the file it started from. */
interface Taslak {
  metin: string;
  ilkMetin: string;
  yeni: boolean;
  surum: string;
}

interface Bildiri {
  cesit: "bilgi" | "uyari";
  metin: string;
  /** The versions in the trash that bring back what was removed. */
  geriGetir?: readonly string[];
}

/** The same function for as long as the component lives, doing what the last one drawn does. */
function useSabit<P extends unknown[]>(is: (...girdiler: P) => void): (...girdiler: P) => void {
  const son = useRef(is);
  son.current = is;
  return useCallback((...girdiler: P) => son.current(...girdiler), []);
}

/** The vault with the core behind it. */
export function CanliVault({
  cekirdek,
  ilkNot = null,
  onSohbeteDon,
  onAyarlar,
  cikis,
  simdi,
}: CanliVaultProps) {
  const m = useVaultMetinleri();
  const surukleme = useSurukleme();
  const { notlar: durum, ayar, yenile, ayariYaz } = useVault(cekirdek);
  const liste = durum.durum === "hazir" ? durum.liste : null;
  const [sekme, setSekme] = useState<VaultSekmesi>(ilkNot === null ? "harita" : "notlar");
  const [acikYol, setAcikYol] = useState(ilkNot);
  const [copAcik, setCopAcik] = useState(false);
  // `null` is a note that cannot be read; `undefined`, one that was not read yet.
  const [not, setNot] = useState<VaultNote | null | undefined>(undefined);
  const [taslak, setTaslak] = useState<Taslak | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  // What was asked for while there were changes to lose; it waits for the user's answer.
  const [bekleyen, setBekleyen] = useState<(() => void) | null>(null);
  const [bildiri, setBildiri] = useState<Bildiri | null>(null);
  const [yeniNot, setYeniNot] = useState<{ ad: string; sorun: string | null } | null>(null);
  const [sorgu, setSorgu] = useState("");
  const sonuclar = useSonuclar(cekirdek, sorgu, liste);
  const aramaAlani = useRef<HTMLInputElement>(null);
  const sonOkuma = useRef(0);

  const degisti = taslak !== null && taslak.metin !== taslak.ilkMetin;

  /** Does something with the core; what goes wrong is said above the note. */
  const dene = async (is: () => Promise<void>) => {
    try {
      await is();
    } catch (hata) {
      setBildiri({ cesit: "uyari", metin: `${m.yapilamadi}: ${neden(hata)}` });
      void yenile();
    }
  };

  const oku = useCallback(
    async (yol: string): Promise<VaultNote | null> => {
      sonOkuma.current += 1;
      const bu = sonOkuma.current;
      const cevap = await cekirdek.istek({ method: "read_vault_note", params: { path: yol } });
      const okunan = cevap.type === "vault_note" ? cevap.note : null;
      // Another note may have been opened before the answer came.
      if (bu === sonOkuma.current) {
        setNot(okunan);
      }
      return okunan;
    },
    [cekirdek],
  );

  // Someone else may have changed the note, or one that links to it. A text being
  // written stays; the core sees when it is saved that the file is another one now.
  const duzenleniyor = taslak !== null;
  useEffect(() => {
    if (liste && acikYol !== null && !duzenleniyor) {
      oku(acikYol).catch((hata: unknown) => {
        console.error("phoenix: the note could not be read", hata);
      });
    }
  }, [liste, acikYol, duzenleniyor, oku]);

  /** Runs it at once, or after the user said what becomes of the changes. */
  const koru = (is: () => void) => {
    if (degisti) {
      setSekme("notlar");
      setBekleyen(() => is);
    } else {
      setTaslak(null);
      is();
    }
  };
  useCikis(cikis, koru);
  const sekmeyeGec = (yeni: VaultSekmesi) => {
    setCopAcik(false);
    setSekme(yeni);
  };
  const ac = (yol: string) => {
    setBildiri(null);
    sekmeyeGec("notlar");
    if (yol !== acikYol) {
      setNot(undefined);
      setAcikYol(yol);
    }
  };
  const sec = useSabit((yol: string) => koru(() => ac(yol)));

  const duzenle = (acilan: VaultNote, yeni = false) => {
    setBildiri(null);
    setTaslak({ metin: acilan.text, ilkMetin: acilan.text, yeni, surum: acilan.version });
  };

  const sorunMetni = (sonuc: "invalid_name" | "too_large" | { satir: number }): string =>
    sonuc === "invalid_name"
      ? m.gecersizAd
      : sonuc === "too_large"
        ? m.cokBuyuk
        : m.sirVar(sonuc.satir);

  const kaydet = (sonra?: () => void) =>
    dene(async () => {
      if (!taslak || acikYol === null || kaydediliyor) {
        return;
      }
      setKaydediliyor(true);
      try {
        const cevap = await cekirdek.istek({
          method: "write_vault_note",
          params: { path: acikYol, text: taslak.metin, based_on: taslak.surum },
        });
        if (cevap.type !== "vault_write") {
          return;
        }
        const { write: yazim } = cevap;
        switch (yazim.outcome) {
          case "saved":
          case "kept_both":
            setTaslak(null);
            setBekleyen(null);
            setAcikYol(yazim.path);
            setBildiri(null);
            if (yazim.outcome === "saved") {
              sonra?.();
            } else {
              // Two notes where the user knows of one: they stay here to be told.
              setBildiri({ cesit: "uyari", metin: m.ikiKopya(yazim.path, yazim.theirs) });
            }
            await yenile();
            return;
          case "holds_secret":
            setBildiri({ cesit: "uyari", metin: sorunMetni({ satir: yazim.line }) });
            break;
          default:
            setBildiri({ cesit: "uyari", metin: sorunMetni(yazim.outcome) });
        }
        // The text stays in the editor, and so does the user.
        setBekleyen(null);
      } finally {
        setKaydediliyor(false);
      }
    });

  const olustur = (ad: string) =>
    dene(async () => {
      const yol = /\.md$/i.test(ad) ? ad : `${ad}.md`;
      if (liste?.notes.some((bu) => bu.path === yol)) {
        setYeniNot(null);
        ac(yol);
        return;
      }
      const cevap = await cekirdek.istek({
        method: "write_vault_note",
        params: { path: yol, text: `# ${notAdi(yol)}\n\n`, based_on: null },
      });
      if (cevap.type !== "vault_write") {
        return;
      }
      const { write: yazim } = cevap;
      if (yazim.outcome === "saved" || yazim.outcome === "kept_both") {
        setYeniNot(null);
        ac(yazim.path);
        await yenile();
        const yazilan = await oku(yazim.path);
        if (yazilan) {
          duzenle(yazilan, true);
        }
        return;
      }
      setYeniNot({
        ad,
        sorun: sorunMetni(yazim.outcome === "holds_secret" ? { satir: yazim.line } : yazim.outcome),
      });
    });

  /** Closes the open note if it was among those that are gone. */
  const birakilsin = (gitti: (yol: string) => boolean) => {
    if (acikYol !== null && gitti(acikYol)) {
      setAcikYol(null);
      setNot(undefined);
    }
  };

  const copeTasi = (tasinan: Pick<VaultNote, "path" | "version">) =>
    dene(async () => {
      const cevap = await cekirdek.istek({
        method: "remove_vault_note",
        params: { path: tasinan.path, version: tasinan.version },
      });
      if (cevap.type !== "vault_removal") {
        return;
      }
      const { removal } = cevap;
      if (removal.outcome === "changed") {
        setBildiri({ cesit: "uyari", metin: m.tasinmadi });
      } else {
        birakilsin((yol) => yol === tasinan.path);
        if (removal.outcome === "removed") {
          setBildiri({
            cesit: "bilgi",
            metin: m.tasindi(notAdi(tasinan.path)),
            geriGetir: [removal.id],
          });
        }
      }
      await yenile();
    });

  const klasoruTasi = (klasor: string) =>
    dene(async () => {
      const cevap = await cekirdek.istek({
        method: "remove_vault_folder",
        params: { path: klasor },
      });
      if (cevap.type !== "vault_folder_removal") {
        return;
      }
      const { ids, stays } = cevap.removal;
      birakilsin((yol) => yol.startsWith(`${klasor}/`));
      setBildiri({
        cesit: "bilgi",
        metin: (stays ? m.klasorKaldi : m.klasorTasindi)(notAdi(klasor), ids.length),
        geriGetir: ids,
      });
      await yenile();
    });

  /** Removes what was asked for in the list, whichever note is open. */
  const sil = useSabit(({ yol, klasorMu }: SilinenSatir) => {
    const is = async () => {
      if (klasorMu) {
        await klasoruTasi(yol);
        return;
      }
      await dene(async () => {
        const cevap = await cekirdek.istek({ method: "read_vault_note", params: { path: yol } });
        if (cevap.type === "vault_note" && cevap.note) {
          await copeTasi(cevap.note);
        } else {
          await yenile();
        }
      });
    };
    if (acikYol !== null && (klasorMu ? acikYol.startsWith(`${yol}/`) : acikYol === yol)) {
      koru(() => void is());
    } else {
      void is();
    }
  });

  const geriGetir = (surumler: readonly string[]) =>
    dene(async () => {
      const yollar: string[] = [];
      for (const id of surumler) {
        const cevap = await cekirdek.istek({ method: "restore_vault_version", params: { id } });
        if (cevap.type === "vault_restore" && cevap.path !== null) {
          yollar.push(cevap.path);
        }
      }
      setBildiri(null);
      const [ilk] = yollar;
      if (ilk !== undefined && surumler.length === 1) {
        koru(() => ac(ilk));
      }
      await yenile();
    });

  const yapiSec = (yapi: VaultStructure) =>
    dene(async () => {
      if (ayar && ayar.structure !== yapi) {
        await ayariYaz({ ...ayar, structure: yapi });
      }
    });

  const formuAc = (acik: boolean) => {
    const klasor = acikYol === null ? "" : klasoru(acikYol);
    const ac = () => setYeniNot({ ad: klasor && `${klasor}/`, sorun: null });
    if (acik) {
      koru(() => {
        setSekme("notlar");
        ac();
      });
    } else {
      setYeniNot(null);
    }
  };

  useEffect(() => {
    const tus = (olay: KeyboardEvent) => {
      if (!(olay.ctrlKey || olay.metaKey) || olay.altKey || olay.shiftKey || ondePencereVarMi()) {
        return;
      }
      const harf = olay.key.toLowerCase();
      if (harf === "s" && taslak) {
        olay.preventDefault();
        if (degisti && !olay.repeat) {
          void kaydet();
        }
      } else if (harf === "o" && liste) {
        olay.preventDefault();
        if (aramaAlani.current?.getClientRects().length === 0) {
          // The map leaves the list no room in a narrow window.
          flushSync(() => setSekme("notlar"));
        }
        aramaAlani.current?.focus();
        aramaAlani.current?.select();
      }
    };
    // Before the user's own shortcuts: in the vault these keys are the ones it writes.
    window.addEventListener("keydown", tus, true);
    return () => window.removeEventListener("keydown", tus, true);
  });

  const sohbeteDon = () => koru(onSohbeteDon);
  const copuAc = () =>
    koru(() => {
      setBildiri(null);
      // In a narrow window the map hides the list, and with it the way here.
      setSekme("notlar");
      setCopAcik(true);
    });
  const sekmeler = <VaultSekmeleri secili={sekme} onSec={sekmeyeGec} onSohbeteDon={sohbeteDon} />;

  if (!liste) {
    return (
      <VaultKabugu sekme="notlar" onSohbeteDon={sohbeteDon}>
        <Kapali durum={durum.durum} onAyarlar={onAyarlar} onYeniden={() => void yenile()} />
      </VaultKabugu>
    );
  }

  const bant = bekleyen ? (
    <Bildirim
      cesit="uyari"
      onKapat={() => setBekleyen(null)}
      eylemler={
        <>
          <IkincilDugme
            onClick={() => {
              setBekleyen(null);
              setTaslak(null);
              bekleyen();
            }}
          >
            {m.degisiklikleriBirak}
          </IkincilDugme>
          <IkincilDugme cesit="birincil" onClick={() => void kaydet(bekleyen)}>
            {m.kaydet}
          </IkincilDugme>
        </>
      }
    >
      {m.kaydedilmedi}
    </Bildirim>
  ) : (
    bildiri && (
      <Bildirim
        cesit={bildiri.cesit}
        onKapat={() => setBildiri(null)}
        eylemler={
          bildiri.geriGetir &&
          bildiri.geriGetir.length > 0 && (
            <>
              <IkincilDugme onClick={copuAc}>{m.copKutusu}</IkincilDugme>
              <IkincilDugme onClick={() => void geriGetir(bildiri.geriGetir ?? [])}>
                {m.geriGetir}
              </IkincilDugme>
            </>
          )
        }
      >
        {bildiri.metin}
      </Bildirim>
    )
  );

  const yeniNotDugmesi = (
    <IkincilDugme cesit="birincil" onClick={() => formuAc(true)}>
      {m.yeniNot}
    </IkincilDugme>
  );

  return (
    <VaultKabugu
      sekme={sekme}
      kenar={
        <Kenar
          liste={liste}
          secili={acikYol}
          arama={{ sorgu, sonuclar }}
          onArama={setSorgu}
          aramaRef={aramaAlani}
          yeniNot={yeniNot}
          onYeniNotFormu={formuAc}
          onOlustur={(ad) => void olustur(ad)}
          onSec={sec}
          onSil={sil}
          onCopKutusu={() => (copAcik ? setCopAcik(false) : copuAc())}
          onSohbeteDon={sohbeteDon}
        />
      }
    >
      {copAcik ? (
        <>
          <header className="top vlt-top" {...surukleme}>
            {sekmeler}
          </header>
          <div className="sbody vlt-cop">
            <CanliCopKutusu
              cekirdek={cekirdek}
              onGeri={() => setCopAcik(false)}
              onDegisti={() => void yenile()}
              simdi={simdi}
            />
          </div>
        </>
      ) : sekme === "harita" ? (
        <>
          <VaultHaritasi
            notlar={liste.notes}
            simdi={simdi}
            onNotAc={sec}
            onYeniNot={() => formuAc(true)}
            bas={sekmeler}
          />
          {bant}
        </>
      ) : not && not.path === acikYol ? (
        <NotEkrani
          bas={sekmeler}
          not={not}
          bildirim={bant}
          duzenleme={taslak && { metin: taslak.metin, yeni: taslak.yeni, degisti, kaydediliyor }}
          yapi={ayar?.structure ?? null}
          onYapi={(yapi) => void yapiSec(yapi)}
          onSec={sec}
          onDuzenle={() => duzenle(not)}
          onMetin={(metin) => setTaslak((onceki) => onceki && { ...onceki, metin })}
          onKaydet={() => void kaydet()}
          onVazgec={() => koru(() => setTaslak(null))}
          onCopeTasi={() => void copeTasi(not)}
        />
      ) : (
        <>
          <header className="top vlt-top" {...surukleme}>
            {sekmeler}
          </header>
          {bant}
          {acikYol !== null ? (
            not === null && <VaultDurumu baslik={m.notKayboldu} />
          ) : liste.notes.length > 0 ? (
            <VaultDurumu baslik={m.notSec} />
          ) : (
            <VaultDurumu baslik={m.bosBaslik} aciklama={m.bosAciklama}>
              {yeniNotDugmesi}
            </VaultDurumu>
          )}
        </>
      )}
    </VaultKabugu>
  );
}

/** Keeps the lists it hands to the tree the same while the folder is. */
function Kenar({
  liste,
  ...ozellikler
}: { liste: { notes: { path: string }[]; folders: string[]; left_out: number } } & Omit<
  React.ComponentProps<typeof VaultKenari>,
  "notlar" | "klasorler" | "disarida"
>) {
  const son = useRef<{ liste: typeof liste; yollar: string[] } | null>(null);
  if (son.current?.liste !== liste) {
    son.current = { liste, yollar: liste.notes.map((not) => not.path) };
  }
  return (
    <VaultKenari
      {...ozellikler}
      notlar={son.current.yollar}
      klasorler={liste.folders}
      disarida={liste.left_out}
    />
  );
}

interface KapaliProps {
  durum: "yukleniyor" | "kapali" | "okunamadi" | "hazir";
  onAyarlar: () => void;
  onYeniden: () => void;
}

function Kapali({ durum, onAyarlar, onYeniden }: KapaliProps) {
  const m = useVaultMetinleri();
  const ayarlar = <IkincilDugme onClick={onAyarlar}>{m.ayarlariAc}</IkincilDugme>;
  if (durum === "kapali") {
    return (
      <VaultDurumu baslik={m.kapaliBaslik} aciklama={m.kapaliAciklama}>
        {ayarlar}
      </VaultDurumu>
    );
  }
  return durum === "okunamadi" ? (
    <VaultDurumu baslik={m.okunamadiBaslik} aciklama={m.okunamadiAciklama}>
      <div className="vlt-durum-dugmeler">
        <IkincilDugme cesit="birincil" onClick={onYeniden}>
          {m.yenidenDene}
        </IkincilDugme>
        {ayarlar}
      </div>
    </VaultDurumu>
  ) : null;
}

/** What the core finds for the words, once the typing pauses; again when the notes change. */
function useSonuclar(cekirdek: VaultCekirdegi, sorgu: string, liste: unknown): VaultHit[] | null {
  const [sonuclar, setSonuclar] = useState<VaultHit[] | null>(null);
  const aranan = sorgu.trim();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a changed note is a reason to ask again
  useEffect(() => {
    if (aranan === "") {
      setSonuclar(null);
      return;
    }
    let gecerli = true;
    const zamanlayici = setTimeout(async () => {
      try {
        const cevap = await cekirdek.istek({
          method: "search_vault_notes",
          params: { query: aranan },
        });
        // An answer to words that have changed since is not shown.
        if (gecerli && cevap.type === "vault_hits") {
          setSonuclar(cevap.hits);
        }
      } catch (hata) {
        console.error("phoenix: the vault could not be searched", hata);
      }
    }, ARAMA_BEKLEME_MS);
    return () => {
      gecerli = false;
      clearTimeout(zamanlayici);
    };
  }, [aranan, cekirdek, liste]);
  return sonuclar;
}
