import { Anahtar } from "../ayarlar/parcalar";
import { SimgeDugmesi } from "../ortak/Dugme";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { Guideline } from "../protokol/uretilen/Guideline";
import { KuralFormu } from "./KuralFormu";
import { useKuralMetinleri } from "./metinler";
import "./kurallar.css";

interface KuralListesiProps {
  /** Names the list for a screen reader. */
  etiket: string;
  kurallar: readonly Guideline[];
  /** Said when there are none and none is being written. */
  bos: string;
  /** Given where the rules can hold for some of the agents only. */
  tanimlar?: readonly AgentDefinition[];
  /** The rule being written: one of the list, or a new one with an id of its own. */
  yazilan: Guideline | null;
  onYaz: (kural: Guideline | null) => void;
  onKaydet: (kural: Guideline) => void;
  onSil: (id: string) => void;
}

/** Rules in the order the agent reads them (v3.py `rules_page`). */
export function KuralListesi({
  etiket,
  kurallar,
  bos,
  tanimlar,
  yazilan,
  onYaz,
  onKaydet,
  onSil,
}: KuralListesiProps) {
  const m = useKuralMetinleri();
  const yeniMi = yazilan !== null && !kurallar.some(({ id }) => id === yazilan.id);
  const form = yazilan && (
    <KuralFormu
      key={yazilan.id}
      kural={yazilan}
      tanimlar={tanimlar}
      onVazgec={() => onYaz(null)}
      onKaydet={(kural) => {
        onYaz(null);
        onKaydet(kural);
      }}
    />
  );
  if (kurallar.length === 0 && !yeniMi) {
    return <p className="help krl-bos">{bos}</p>;
  }
  return (
    <ol className="krl-liste" aria-label={etiket}>
      {kurallar.map((kural, sira) => (
        <li key={kural.id} className="krl-satir" data-kapali={!kural.on || undefined}>
          {yazilan?.id === kural.id ? (
            form
          ) : (
            <>
              <span className="krl-no mono">{String(sira + 1).padStart(2, "0")}</span>
              <span className="krl-metin">{kural.text}</span>
              {tanimlar && <span className="krl-kimin">{kimin(kural, tanimlar, m)}</span>}
              {kural.label && <span className="pill">{kural.label}</span>}
              <SimgeDugmesi
                simge="edit"
                boyut={14}
                etiket={`${m.duzenle}: ${kural.text}`}
                onClick={() => onYaz(kural)}
              />
              <SimgeDugmesi
                simge="cop"
                boyut={14}
                etiket={`${m.sil}: ${kural.text}`}
                onClick={() => onSil(kural.id)}
              />
              <Anahtar
                acik={kural.on}
                etiket={kural.text}
                onDegistir={(on) => onKaydet({ ...kural, on })}
              />
            </>
          )}
        </li>
      ))}
      {yeniMi && <li className="krl-satir">{form}</li>}
    </ol>
  );
}

function kimin(
  { scope }: Guideline,
  tanimlar: readonly AgentDefinition[],
  m: ReturnType<typeof useKuralMetinleri>,
): string {
  if (scope.kind !== "general" || scope.definition_ids.length === 0) {
    return m.tumAjanlar;
  }
  return scope.definition_ids
    .map((id) => tanimlar.find((tanim) => tanim.id === id)?.name ?? m.silinmisAjan)
    .join(", ");
}
