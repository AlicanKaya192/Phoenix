import type { BilgisayarAdimi } from "./adim";
import { useBilgisayarMetinleri } from "./metinler";

/** What the card says of a step in another program's window. */
export function BilgisayarIzni({ adim }: { adim: BilgisayarAdimi }) {
  const m = useBilgisayarMetinleri();
  if (adim.eylem === "open" || adim.eylem === "guide") {
    return (
      <>
        <div className="cmd mono">{adim.program ?? adim.uygulama}</div>
        <div className="x4a-desc">{adim.eylem === "guide" ? m.rehberNotu : m.acmaNotu}</div>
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
            {m.programinAdi} <b>{adim.oge}</b>
          </>
        ) : (
          m.adYok
        )}
      </div>
    </>
  );
}
