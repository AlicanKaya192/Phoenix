import type { ReactNode } from "react";
import { Grup, Secim } from "../ayarlar/parcalar";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { klasorAdi } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { LibraryEntry } from "../protokol/uretilen/LibraryEntry";
import type { LibraryKind } from "../protokol/uretilen/LibraryKind";
import type { LibraryListing } from "../protokol/uretilen/LibraryListing";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { useBeceriMetinleri } from "./metinler";
import "./beceriler.css";

interface BecerilerSayfasiProps {
  liste: LibraryListing;
  tur: LibraryKind;
  onTur?: (tur: LibraryKind) => void;
  /** What is searched for; without it there is no field, as in the design. */
  arama?: { metin: string; onMetin: (metin: string) => void };
  onAc?: (dosya: LibraryEntry) => void;
  onYenidenTara?: () => void;
  /** While the folders are looked at, the buttons wait. */
  bekliyor?: boolean;
  hata?: ReactNode;
  /** Phoenix's own skills, which stand above the ones of the programs. */
  phoenix?: ReactNode;
  simdi: Date;
  /** The row the design draws as chosen. */
  secili?: string;
}

/** The products that read a file; Codex is written as the design does. */
function kaynakAdi(ajanlar: AjanTuru[]): string {
  return ajanlar
    .map((ajan) => (ajan === "claude" ? AJAN_ADLARI.claude.urun : AJAN_ADLARI[ajan].ad))
    .join(", ");
}

function eslesiyor(dosya: LibraryEntry, aranan: string): boolean {
  const kelimeler = aranan.toLowerCase().split(/\s+/).filter(Boolean);
  const metin = `${dosya.name}\n${dosya.description}\n${dosya.path}`.toLowerCase();
  return kelimeler.every((kelime) => metin.includes(kelime));
}

/** The commands and skills the last look found (v5c.py `komut_beceri`). */
export function BecerilerSayfasi({
  liste,
  tur,
  onTur,
  arama,
  onAc,
  onYenidenTara,
  bekliyor = false,
  hata,
  phoenix,
  simdi,
  secili,
}: BecerilerSayfasiProps) {
  const m = useBeceriMetinleri();
  const programlarin = liste.entries.filter((dosya) => !dosya.own);
  const sayisi = (aranan: LibraryKind) =>
    programlarin.filter((dosya) => dosya.kind === aranan).length;
  const aranan = arama?.metin.trim() ?? "";
  const gorunen = programlarin.filter((dosya) => dosya.kind === tur && eslesiyor(dosya, aranan));
  return (
    <>
      {hata}
      {phoenix}
      <div className="bcr-baslik">
        <div>
          <h2>{m.kutuphane}</h2>
          <p>{m.ikiSayi(sayisi("command"), sayisi("skill"))}</p>
        </div>
        <span className="sp" />
        {arama && (
          <label className="bcr-ara">
            <Simge ad="search" boyut={15} />
            <input
              type="search"
              aria-label={m.ara}
              placeholder={m.araIpucu}
              value={arama.metin}
              onChange={(olay) => arama.onMetin(olay.target.value)}
            />
          </label>
        )}
        <Secim
          etiket={m.gosterilen}
          secenekler={[
            { deger: "command", ad: m.komutlar },
            { deger: "skill", ad: m.beceriler },
          ]}
          secili={tur}
          onSec={onTur}
        />
      </div>
      {liste.shortened && (
        <p className="bcr-uyari" role="note">
          <Simge ad="alert" boyut={15} />
          <span>{m.kisaltildi}</span>
        </p>
      )}
      <div className="sgbox bcr-tablo">
        <div className="bcr-satir bcr-ust" aria-hidden="true">
          <span>{tur === "skill" ? m.beceri : m.komut}</span>
          <span>{m.kaynak}</span>
          <span>{m.kapsam}</span>
          <span />
        </div>
        {gorunen.length === 0 ? (
          <Bos toplam={programlarin.length} tur={tur} aranan={aranan} />
        ) : (
          <ul aria-label={tur === "skill" ? m.beceriler : m.komutlar}>
            {gorunen.map((dosya) => (
              <li key={dosya.id}>
                <DosyaSatiri dosya={dosya} secili={dosya.id === secili} onAc={onAc} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <Tarama
        liste={liste}
        bekliyor={bekliyor}
        onYenidenTara={onYenidenTara}
        simdi={simdi}
        projeNotu={arama !== undefined}
      />
      <div className="note2">
        <Simge ad="info" boyut={14} />
        <span>{m.yalnizcaYerel}</span>
      </div>
    </>
  );
}

/** Nothing on the computer, nothing of this kind, or nothing that matches. */
function Bos({ toplam, tur, aranan }: { toplam: number; tur: LibraryKind; aranan: string }) {
  const m = useBeceriMetinleri();
  if (toplam === 0) {
    return (
      <div className="bcr-bos">
        <b>{m.bos}</b>
        <span>{m.bosAciklama}</span>
      </div>
    );
  }
  const turYok = tur === "skill" ? m.beceriYok : m.komutYok;
  return (
    <div className="bcr-bos">
      <span>{aranan === "" ? turYok : m.sonucYok(aranan)}</span>
    </div>
  );
}

interface DosyaSatiriProps {
  dosya: LibraryEntry;
  secili: boolean;
  onAc?: (dosya: LibraryEntry) => void;
}

/**
 * One file. Its name and description are someone else's words: drawn as plain
 * text, never as markup. A file that cannot be opened says why instead.
 */
function DosyaSatiri({ dosya, secili, onAc }: DosyaSatiriProps) {
  const m = useBeceriMetinleri();
  const icerik = (
    <>
      <span className="pcol">
        <b className="mono">{dosya.name}</b>
        {dosya.description !== "" && <span className="bcr-anlati">{dosya.description}</span>}
        <span className="mono bcr-yol">{dosya.path}</span>
        {dosya.problem && <span className="bcr-neden">{m.sorun[dosya.problem]}</span>}
      </span>
      <span className="bcr-hucre">{kaynakAdi(dosya.agents)}</span>
      <span className="bcr-hucre" title={dosya.project ?? undefined}>
        {dosya.project === null ? m.kullanici : klasorAdi(dosya.project)}
      </span>
    </>
  );
  if (dosya.problem) {
    return (
      <div className="bcr-satir bcr-kapali">
        {icerik}
        <span />
      </div>
    );
  }
  return (
    <button
      type="button"
      className={secili ? "bcr-satir bcr-secili" : "bcr-satir"}
      onClick={() => onAc?.(dosya)}
    >
      {icerik}
      <span className="bcr-ok">
        <Simge ad="chevr" boyut={15} />
      </span>
    </button>
  );
}

interface TaramaProps {
  liste: LibraryListing;
  bekliyor: boolean;
  onYenidenTara?: () => void;
  simdi: Date;
  projeNotu: boolean;
}

/** The folders that were looked at, and when. */
function Tarama({ liste, bekliyor, onYenidenTara, simdi, projeNotu }: TaramaProps) {
  const m = useBeceriMetinleri();
  const tarih = useTarihMetni(simdi);
  return (
    <Grup baslik={m.tarama}>
      {(liste.folders.length > 0 || projeNotu) && (
        <div className="bcr-klasorler">
          {liste.folders.map((klasor) => (
            <div key={klasor.path} className="bcr-klasor">
              <Simge ad="folder" boyut={14} />
              <span className="mono">{klasor.path}</span>
              <span className={klasor.problem ? "bcr-neden" : "faint"}>
                {klasor.problem
                  ? m.sorun[klasor.problem]
                  : klasor.kind === "skill"
                    ? m.beceriSayisi(klasor.entries)
                    : m.komutSayisi(klasor.entries)}
              </span>
            </div>
          ))}
          {projeNotu && <p className="help">{m.projeler}</p>}
        </div>
      )}
      <div className="bcr-alt">
        <Simge ad="shield" boyut={13} />
        <span>
          {m.saltOkur} {m.sonTarama(tarih(liste.looked_at_ms))}
        </span>
        <span className="sp" />
        <button
          type="button"
          className="btn2 bcr-kucuk"
          disabled={bekliyor}
          aria-busy={bekliyor || undefined}
          onClick={onYenidenTara}
        >
          {m.yenidenTara}
        </button>
      </div>
    </Grup>
  );
}
