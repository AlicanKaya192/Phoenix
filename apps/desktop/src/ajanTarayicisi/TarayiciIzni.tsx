import { DoldurmaIzni } from "../girisKasasi/DoldurmaIzni";
import type { TarayiciAdimi } from "./adim";
import { useTarayiciMetinleri } from "./metinler";

/** What the card says of a step in the agent's browser. */
export function TarayiciIzni({ adim }: { adim: TarayiciAdimi }) {
  const m = useTarayiciMetinleri();
  if (adim.doldurma !== null) {
    return <DoldurmaIzni doldurma={adim.doldurma} />;
  }
  if (adim.eylem === "open") {
    return (
      <>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a long address is scrolled with the keyboard */}
        <section className="cmd mono perm-not" aria-label={adim.site ?? undefined} tabIndex={0}>
          {adim.adres}
        </section>
        <div className="x4a-desc">{m.acmaNotu}</div>
      </>
    );
  }
  return (
    <>
      {adim.metin !== null && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a long text is scrolled with the keyboard
        <section className="cmd perm-not" aria-label={m.yazilacak} tabIndex={0}>
          {adim.metin}
        </section>
      )}
      <div className="x4a-desc">
        {adim.oge ? (
          <>
            {m.sayfaninAdi} <b>{adim.oge}</b>
          </>
        ) : (
          m.adYok
        )}
      </div>
    </>
  );
}
