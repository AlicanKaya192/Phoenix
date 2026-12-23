import { useEffect, useId, useRef } from "react";
import { Simge } from "../../ortak/Simge";
import type { ProjectChanges } from "../../protokol/uretilen/ProjectChanges";
import { BirlestirmeKuyrugu } from "../birlestirme/BirlestirmeKuyrugu";
import { BolumSecici } from "../birlestirme/BolumSecici";
import { DosyaAgaci } from "./DosyaAgaci";
import type { DosyaVerisi } from "./dosyaVerisi";
import { bosMetni, durumMetni } from "./durumMetni";
import { FarkPaneli } from "./FarkPaneli";
import { KaldirmaPenceresi } from "./KaldirmaPenceresi";
import { useDosyaMetinleri } from "./metinler";
import type { DosyaMetinleri } from "./metinler/tr";
import { Worktreeler } from "./Worktreeler";
import "../../sohbet/sohbet.css";
import "./dosyalar.css";

/** The control room's files tab (v4b.py `oda_dosyalar`, v4d.py `oda_worktree`). */
export function DosyalarSekmesi(veri: DosyaVerisi) {
  const { klasor, degisiklikler, worktreeler, kaldirma } = veri;
  const izgara = useRef<HTMLDivElement>(null);
  const acan = useRef<HTMLElement | null>(null);
  const pencereAcik = kaldirma !== null;
  // Behind the dialog nothing holds the focus; afterwards it is back where it was.
  useEffect(() => {
    if (pencereAcik) {
      return () => {
        const hedef = acan.current?.isConnected ? acan.current : izgara.current;
        hedef?.focus();
      };
    }
  }, [pencereAcik]);
  const liste = worktreeler.deger ?? [];
  if (veri.birlestirme.acik) {
    return <BirlestirmeKuyrugu {...veri} />;
  }
  return (
    <>
      <div className="dos-izgara" ref={izgara} tabIndex={-1} inert={pencereAcik}>
        {degisiklikler.deger ? (
          <Degisiklikler {...veri} bulunan={degisiklikler.deger} worktreeSayisi={liste.length} />
        ) : (
          <Durum {...veri} />
        )}
        {klasor !== null && liste.length > 0 && (
          <Worktreeler
            {...veri}
            klasor={klasor}
            worktreeler={liste}
            onKaldir={(worktree, dugme) => {
              acan.current = dugme;
              veri.onKaldir(worktree);
            }}
          />
        )}
      </div>
      {kaldirma && <KaldirmaPenceresi {...veri} {...kaldirma} />}
    </>
  );
}

/** Why no files are shown, in one card. */
function Durum(okuma: Pick<DosyaVerisi, "klasor" | "degisiklikler">) {
  const m = useDosyaMetinleri();
  return (
    <section className="card dos-tam">
      <p className="help dos-metin" role="status">
        {durumMetni(m, okuma)}
      </p>
    </section>
  );
}

interface DegisikliklerProps extends DosyaVerisi {
  bulunan: ProjectChanges;
  worktreeSayisi: number;
}

function Degisiklikler({ bulunan, worktreeSayisi, ...veri }: DegisikliklerProps) {
  const m = useDosyaMetinleri();
  const baslik = useId();
  const { files } = bulunan;
  const { secili } = veri;
  const dosya = files.find((aday) => aday.path === secili && !aday.hidden);
  return (
    <>
      <DalSeridi
        {...bulunan}
        worktreeSayisi={worktreeSayisi}
        eski={veri.degisiklikler.hata}
        tumu={veri.tumu}
        birlestirme={veri.birlestirme}
      />
      {files.length === 0 ? (
        <section className="card dos-tam">
          <p className="help dos-metin">{bosMetni(m, bulunan)}</p>
        </section>
      ) : (
        <>
          <section className="card dos-liste" aria-labelledby={baslik}>
            <div className="ch">
              <h2 id={baslik}>{m.degisenDosyalar}</h2>
              <span className="sp" />
              <span className="faint">{m.dosyaSayisi(files.length)}</span>
            </div>
            <div className="dos-kaydir">
              <DosyaAgaci
                dosyalar={files}
                izler={veri.izler}
                secili={secili}
                onDosya={veri.onDosya}
              />
            </div>
            <p className="help dos-alt">{m.gizliNotu}</p>
          </section>
          {dosya ? (
            <FarkPaneli {...veri} dosya={dosya} />
          ) : (
            <section className="card dos-fark">
              <p className="help dos-metin">{secili === null ? m.dosyaSec : m.artikDegismemis}</p>
            </section>
          )}
        </>
      )}
    </>
  );
}

type DalSeridiProps = Pick<ProjectChanges, "branch" | "base" | "ahead" | "behind"> &
  Pick<DosyaVerisi, "tumu" | "birlestirme"> & {
    worktreeSayisi: number;
    /** The last reading failed. */
    eski: boolean;
  };

function DalSeridi({
  branch,
  base,
  ahead,
  behind,
  worktreeSayisi,
  eski,
  tumu,
  birlestirme,
}: DalSeridiProps) {
  const m = useDosyaMetinleri();
  const uzaklik = uzakliklar(ahead, behind, m);
  return (
    <div className="dos-serit">
      <Simge ad="branch" boyut={15} />
      {branch === null ? (
        <span>{m.dalsiz}</span>
      ) : (
        <span className="mono dos-ad" title={branch}>
          {branch}
        </span>
      )}
      {base !== null && <span className="faint dos-temel">← {base}</span>}
      {uzaklik && (
        <>
          <span className="dos-ayrac" />
          <span>{uzaklik}</span>
        </>
      )}
      {worktreeSayisi > 0 && (
        <>
          <span className="dos-ayrac" />
          <span>{m.worktreeAdedi(worktreeSayisi)}</span>
        </>
      )}
      <span className="sp" />
      {eski && (
        <span className="dos-ad dos-eski" role="status" title={m.eskiOlabilir}>
          {m.eskiOlabilir}
        </span>
      )}
      {tumu && (
        <span className="st st-ok">
          <i />
          {m.ciGecti}
        </span>
      )}
      <BolumSecici {...birlestirme} />
    </div>
  );
}

/** How far the branch is from what it left, as far as git knows. */
function uzakliklar(ahead: number | null, behind: number | null, m: DosyaMetinleri): string {
  return [ahead !== null && m.ileride(ahead), behind !== null && m.geride(behind)]
    .filter(Boolean)
    .join(" · ");
}
