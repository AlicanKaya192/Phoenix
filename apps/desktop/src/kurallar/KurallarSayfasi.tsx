import { type ReactNode, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { Secim } from "../ayarlar/parcalar";
import { IkincilDugme } from "../ortak/Dugme";
import { klasorAdi } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { Guideline } from "../protokol/uretilen/Guideline";
import type { GuidelineScope } from "../protokol/uretilen/GuidelineScope";
import { KuralListesi } from "./KuralListesi";
import { ayniKlasor } from "./klasor";
import { useKuralMetinleri } from "./metinler";
import "./kurallar.css";

export type KuralKapsami = "genel" | "proje";

export interface KurallarEylemleri {
  kapsamSec: (kapsam: KuralKapsami) => void;
  projeSec: (klasor: string) => void;
  kaydet: (kural: Guideline) => void;
  sil: (id: string) => void;
  /** Whose text the preview shows; `null` is a session without an agent of the user's. */
  onizle: (ajan: string | null) => void;
  dosyadanAl: () => void;
}

interface KurallarSayfasiProps {
  kurallar: readonly Guideline[];
  tanimlar: readonly AgentDefinition[];
  /** The projects there were sessions in, and those that have rules. */
  projeler: readonly string[];
  kapsam: KuralKapsami;
  proje: string | null;
  onizleme: { ajan: string | null; metin: string };
  eylemler: KurallarEylemleri;
  hata?: ReactNode;
  children?: ReactNode;
}

/** The rules every agent reads, and those of one project (v3.py `rules_page`). */
export function KurallarSayfasi({
  kurallar,
  tanimlar,
  projeler,
  kapsam,
  proje,
  onizleme,
  eylemler,
  hata,
  children,
}: KurallarSayfasiProps) {
  const m = useKuralMetinleri();
  const [yazilan, setYazilan] = useState<Guideline | null>(null);
  const genel = kapsam === "genel";
  const gorunen = kurallar.filter(({ scope }) =>
    genel
      ? scope.kind === "general"
      : scope.kind === "project" && proje !== null && ayniKlasor(scope.folder, proje),
  );
  const yeniKapsam: GuidelineScope | null = genel
    ? { kind: "general", definition_ids: [] }
    : proje === null
      ? null
      : { kind: "project", folder: proje };

  return (
    <>
      {hata}
      <div className="krl-arac">
        <Secim
          etiket={m.kapsamlar}
          secenekler={[
            { deger: "genel", ad: m.genel },
            { deger: "proje", ad: m.proje },
          ]}
          secili={kapsam}
          onSec={(yeni) => {
            setYazilan(null);
            eylemler.kapsamSec(yeni);
          }}
        />
        {!genel && proje !== null && (
          <AcilirSecim
            etiket={m.projeSec}
            secenekler={projeler.map((klasor) => ({ deger: klasor, ad: klasorAdi(klasor) }))}
            secili={proje}
            onSec={(klasor) => {
              setYazilan(null);
              eylemler.projeSec(klasor);
            }}
          />
        )}
        <span className="sp" />
        <IkincilDugme
          simge="file"
          simgeBoyutu={14}
          devreDisi={projeler.length === 0}
          onClick={eylemler.dosyadanAl}
        >
          {m.dosyadanAl}
        </IkincilDugme>
        <IkincilDugme
          simge="plus"
          cesit="birincil"
          devreDisi={yeniKapsam === null}
          onClick={() =>
            yeniKapsam &&
            setYazilan({
              id: crypto.randomUUID(),
              text: "",
              label: "",
              scope: yeniKapsam,
              on: true,
            })
          }
        >
          {m.kuralEkle}
        </IkincilDugme>
      </div>
      {!genel && proje === null ? (
        <p className="help krl-bos">{m.projeYok}</p>
      ) : (
        <KuralListesi
          etiket={genel ? m.genel : m.proje}
          kurallar={gorunen}
          bos={genel ? m.genelBos : m.projeBos}
          tanimlar={genel ? tanimlar : undefined}
          yazilan={yazilan}
          onYaz={setYazilan}
          onKaydet={eylemler.kaydet}
          onSil={eylemler.sil}
        />
      )}
      <p className="note2 krl-not">
        <Simge ad="info" boyut={14} />
        <span>
          {m.not} {m.yeniOturumda}
        </span>
      </p>
      <section className="krl-onizleme" aria-label={m.onizleme}>
        <div className="krl-obas">
          <span className="flbl">{m.onizleme}</span>
          <span className="sp" />
          <AcilirSecim
            etiket={m.onizlemeAjani}
            secenekler={[
              { deger: "", ad: m.ajansiz },
              ...tanimlar.map(({ id, name }) => ({ deger: id, ad: name })),
            ]}
            secili={onizleme.ajan ?? ""}
            onSec={(ajan) => eylemler.onizle(ajan || null)}
          />
        </div>
        {onizleme.metin ? (
          <pre className="mono">{onizleme.metin}</pre>
        ) : (
          <p className="help krl-bos">{m.onizlemeBos}</p>
        )}
      </section>
      {children}
    </>
  );
}
