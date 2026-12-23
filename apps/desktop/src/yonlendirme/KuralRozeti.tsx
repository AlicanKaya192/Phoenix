import type { SecilenKural } from "../durum/sohbet";
import { siraNo } from "./kural";
import { useYonlendirmeMetinleri } from "./metinler";
import "./yonlendirme.css";

/** Which rule picked the model of the message this answers; its name is in the title. */
export function KuralRozeti({ kural }: { kural: SecilenKural }) {
  const m = useYonlendirmeMetinleri();
  return (
    <span className="pill ynl-rozet" title={kural.ad ?? undefined}>
      {kural.no === null ? m.secti.varsayilan : m.secti[kural.sonuc](siraNo(kural.no))}
    </span>
  );
}

/** "Sonnet 5.5 · kural 02", under the composer. */
export function useKuralliModel(model: string, kural: SecilenKural | null | undefined): string {
  const m = useYonlendirmeMetinleri();
  return kural?.no ? `${model} · ${m.kuralNo(siraNo(kural.no))}` : model;
}
