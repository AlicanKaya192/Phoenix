import { useCallback, useState } from "react";
import { klasorAdi } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { Kabuk, EklenenDosyalar as Sonuc } from "../uygulama/kabuk";
import { useProjesizMetinleri } from "./metinler";
import "../ortak/ortak.css";
import "./projesiz.css";

/** What became of the last files the user picked; `null` when they could not be asked for. */
type Ekleme = Sonuc | null;

export interface DosyaEkleme {
  /** Lets the user pick files for the folder; `anahtar` is the draft they are added to. */
  ekle: (anahtar: string, klasor: string) => Promise<void>;
  sonuc: (anahtar: string) => Ekleme | undefined;
  /** How many files were added in all, however many times the user picked some. */
  sayi: (anahtar: string) => number;
  unut: (anahtar: string) => void;
}

/** The files the user adds to sessions without a project, by the draft that shows them. */
export function useDosyaEkleme({ dosyaEkle }: Pick<Kabuk, "dosyaEkle">): DosyaEkleme | undefined {
  const [sonuclar, setSonuclar] = useState<ReadonlyMap<string, Ekleme>>(new Map());
  const [adlar, setAdlar] = useState<ReadonlyMap<string, ReadonlySet<string>>>(new Map());
  const yaz = useCallback((anahtar: string, sonuc: Ekleme) => {
    setSonuclar((onceki) => new Map(onceki).set(anahtar, sonuc));
    setAdlar((onceki) =>
      new Map(onceki).set(
        anahtar,
        new Set([...(onceki.get(anahtar) ?? []), ...(sonuc?.names ?? [])]),
      ),
    );
  }, []);
  if (!dosyaEkle) {
    return undefined;
  }
  return {
    ekle: async (anahtar, klasor) => {
      try {
        // The shell knows where these folders are; it is told the name alone.
        const sonuc = await dosyaEkle(klasorAdi(klasor));
        if (sonuc.names.length > 0 || sonuc.refused.length > 0) {
          yaz(anahtar, sonuc);
        }
      } catch (hata) {
        console.error("phoenix: the files could not be added", hata);
        yaz(anahtar, null);
      }
    },
    sonuc: (anahtar) => sonuclar.get(anahtar),
    sayi: (anahtar) => adlar.get(anahtar)?.size ?? 0,
    unut: (anahtar) => {
      setSonuclar((onceki) => anahtarsiz(onceki, anahtar));
      setAdlar((onceki) => anahtarsiz(onceki, anahtar));
    },
  };
}

function anahtarsiz<T>(harita: ReadonlyMap<string, T>, anahtar: string): ReadonlyMap<string, T> {
  const kalan = new Map(harita);
  kalan.delete(anahtar);
  return kalan;
}

/** Above the composer: which files were copied and which were not. */
export function EklenenDosyalar({ sonuc }: { sonuc: Ekleme }) {
  const m = useProjesizMetinleri();
  if (sonuc === null) {
    return <Engel metin={m.eklenemedi} />;
  }
  return (
    <>
      {sonuc.names.length > 0 && (
        <div className="note2 prj-eklenen" role="status">
          <Simge ad="file" boyut={14} />
          <span>{m.kopyalandi(sonuc.names.join(", "))}</span>
        </div>
      )}
      {sonuc.refused.map(({ name, problem }) => (
        <Engel
          key={name}
          metin={problem === "secret" ? m.sirDosyasi(name) : m.kopyalanamadi(name)}
        />
      ))}
    </>
  );
}

function Engel({ metin }: { metin: string }) {
  return (
    <div className="note2 prj-eklenen" role="alert">
      <Simge ad="alert" boyut={14} renk="var(--warn)" />
      <span>{metin}</span>
    </div>
  );
}
