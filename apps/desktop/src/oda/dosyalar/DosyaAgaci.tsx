import { useMemo } from "react";
import { AVATAR_RENGI } from "../../ortak/ajanlar";
import { Simge } from "../../ortak/Simge";
import type { ChangedFile } from "../../protokol/uretilen/ChangedFile";
import type { ChangeKind } from "../../protokol/uretilen/ChangeKind";
import { ajanAdi, OdaAvatari } from "../parcalar";
import { agacSatirlari } from "./agac";
import { degistiren } from "./dosyaGecmisi";
import type { DosyaVerisi } from "./dosyaVerisi";
import { useDosyaMetinleri } from "./metinler";

/** Git's own letters. */
const HARF: Record<ChangeKind, string> = { added: "A", modified: "M", removed: "D", renamed: "R" };
const GIRINTI_PX = 16;
const ILK_GIRINTI_PX = 8;
/** An unignored build folder can hold tens of thousands of files. */
const EN_COK_DOSYA = 500;

interface DosyaAgaciProps extends Pick<DosyaVerisi, "izler"> {
  dosyalar: readonly ChangedFile[];
  secili?: string | null;
  onDosya: (yol: string) => void;
  /** The card's narrow form: a dot for the agent, and how many lines changed. */
  kisa?: boolean;
}

/** The changed files under their folders; pressing one shows its difference. */
export function DosyaAgaci({
  dosyalar,
  izler,
  secili = null,
  onDosya,
  kisa = false,
}: DosyaAgaciProps) {
  const m = useDosyaMetinleri();
  const satirlar = useMemo(() => agacSatirlari(dosyalar.slice(0, EN_COK_DOSYA)), [dosyalar]);
  return (
    <>
      <ul className="dos-agac">
        {satirlar.map(({ yol, ad, derinlik, dosya }) => (
          <li key={yol} style={{ paddingLeft: derinlik * GIRINTI_PX }}>
            {dosya === null || dosya.hidden ? (
              <span className="dos-satir" style={{ paddingLeft: ILK_GIRINTI_PX }}>
                <Simge ad={dosya === null ? "folder" : "lock"} boyut={13} />
                <span className="mono dos-ad">{ad}</span>
                {dosya?.hidden && <span className="faint dos-degisti">{m.degisti}</span>}
              </span>
            ) : (
              <DosyaDugmesi
                dosya={dosya}
                ad={ad}
                izler={izler}
                secili={yol === secili}
                onDosya={onDosya}
                kisa={kisa}
              />
            )}
          </li>
        ))}
      </ul>
      {dosyalar.length > EN_COK_DOSYA && (
        <p className="help dos-metin">{m.ilkDosyalar(EN_COK_DOSYA, dosyalar.length)}</p>
      )}
    </>
  );
}

interface DosyaDugmesiProps extends Required<Omit<DosyaAgaciProps, "dosyalar" | "secili">> {
  dosya: ChangedFile;
  ad: string;
  secili: boolean;
}

function DosyaDugmesi({ dosya, ad, izler, secili, onDosya, kisa }: DosyaDugmesiProps) {
  const m = useDosyaMetinleri();
  const kim = degistiren(izler(dosya));
  const tur = m.turler[dosya.kind];
  const okunan = [dosya.path, tur, kim && ajanAdi(kim.ajan, kim.ad)].filter(Boolean).join(", ");
  return (
    <button
      type="button"
      className={secili ? "dos-satir dos-dugme dos-secili" : "dos-satir dos-dugme"}
      aria-label={okunan}
      aria-pressed={kisa ? undefined : secili}
      title={dosya.path}
      onClick={() => onDosya(dosya.path)}
    >
      <Simge ad="file" boyut={13} />
      <span className="mono dos-ad">{ad}</span>
      {kim &&
        (kisa ? (
          <i className="dot" style={{ background: AVATAR_RENGI[kim.ajan] }} />
        ) : (
          <OdaAvatari ajan={kim.ajan} ad={kim.ad} boyut={18} />
        ))}
      <span className={`mono dos-harf dos-${dosya.kind}`}>{HARF[dosya.kind]}</span>
      {kisa && <SatirSayisi dosyalar={[dosya]} />}
    </button>
  );
}

/** How many lines came and went, as in "+9 −2"; nothing for none. */
export function satirSayisi(dosyalar: readonly ChangedFile[]): string {
  const topla = (alan: "added" | "removed") =>
    dosyalar.reduce((toplam, dosya) => toplam + dosya[alan], 0);
  const [gelen, giden] = [topla("added"), topla("removed")];
  return [gelen > 0 && `+${gelen}`, giden > 0 && `−${giden}`].filter(Boolean).join(" ");
}

function SatirSayisi({ dosyalar }: { dosyalar: readonly ChangedFile[] }) {
  return <span className="mono faint">{satirSayisi(dosyalar)}</span>;
}
