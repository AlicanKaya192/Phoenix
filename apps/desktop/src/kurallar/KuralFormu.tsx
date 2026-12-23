import { useState } from "react";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { Guideline } from "../protokol/uretilen/Guideline";
import { useKuralMetinleri } from "./metinler";

/** As the core takes it (`guidelines.rs`). */
const EN_UZUN_KURAL = 2000;
const EN_UZUN_ETIKET = 24;

interface KuralFormuProps {
  kural: Guideline;
  /** The agents a general rule can be kept to; absent where it holds for one or a project. */
  tanimlar?: readonly AgentDefinition[];
  onKaydet: (kural: Guideline) => void;
  onVazgec: () => void;
}

/** Writes one rule. Enter saves it: a rule is one line, also when it is pasted as more. */
export function KuralFormu({ kural, tanimlar, onKaydet, onVazgec }: KuralFormuProps) {
  const m = useKuralMetinleri();
  const [metin, setMetin] = useState(kural.text);
  const [etiket, setEtiket] = useState(kural.label);
  const [kapsam, setKapsam] = useState(kural.scope);
  const kisi = kapsam.kind === "general" && tanimlar?.length ? kapsam : null;
  const bos = metin.trim() === "";

  const kaydet = () => {
    if (!bos) {
      onKaydet({ ...kural, text: metin.trim(), label: etiket.trim(), scope: kapsam });
    }
  };

  return (
    <form
      className="krl-form"
      aria-label={m.kural}
      onSubmit={(olay) => {
        olay.preventDefault();
        kaydet();
      }}
      onKeyDown={(olay) => {
        if (olay.key === "Escape") {
          olay.stopPropagation();
          onVazgec();
        }
      }}
    >
      <textarea
        // biome-ignore lint/a11y/noAutofocus: the user has just asked to write here
        autoFocus
        className="inp krl-yazi"
        aria-label={m.kuralMetni}
        placeholder={m.kuralOrnegi}
        rows={2}
        maxLength={EN_UZUN_KURAL}
        value={metin}
        onChange={(olay) => setMetin(olay.target.value.replace(/\s*[\r\n\u2028\u2029]+\s*/g, " "))}
        onKeyDown={(olay) => {
          if (olay.key === "Enter" && !olay.nativeEvent.isComposing) {
            olay.preventDefault();
            kaydet();
          }
        }}
      />
      {kisi && (
        <fieldset className="krl-kime" aria-label={m.kime}>
          <button
            type="button"
            className="mchip"
            aria-pressed={kisi.definition_ids.length === 0}
            onClick={() => setKapsam({ ...kisi, definition_ids: [] })}
          >
            {m.tumAjanlar}
          </button>
          {tanimlar?.map(({ id, name }) => {
            const secili = kisi.definition_ids.includes(id);
            return (
              <button
                key={id}
                type="button"
                className="mchip"
                aria-pressed={secili}
                onClick={() =>
                  setKapsam({
                    ...kisi,
                    definition_ids: secili
                      ? kisi.definition_ids.filter((diger) => diger !== id)
                      : [...kisi.definition_ids, id],
                  })
                }
              >
                {name}
              </button>
            );
          })}
        </fieldset>
      )}
      <div className="krl-alt">
        <input
          className="inp krl-etiket"
          aria-label={m.etiket}
          placeholder={m.etiketOrnegi}
          maxLength={EN_UZUN_ETIKET}
          value={etiket}
          onChange={(olay) => setEtiket(olay.target.value)}
        />
        <span className="help">{m.etiketAciklama}</span>
        <span className="sp" />
        <button type="button" className="btn2" onClick={onVazgec}>
          {m.vazgec}
        </button>
        <button type="submit" className="btn2 pri" disabled={bos}>
          {m.kaydet}
        </button>
      </div>
    </form>
  );
}
