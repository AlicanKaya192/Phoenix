import type { TelefonAdimi } from "./adim";
import { useTelefonIsiMetinleri } from "./metinler";

/** What the card says of a step on the user's phone. */
export function TelefonIzni({ adim }: { adim: TelefonAdimi }) {
  const m = useTelefonIsiMetinleri();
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
            {m.ekrandakiAdi} <b>{adim.oge}</b>
          </>
        ) : (
          m.adYok
        )}
      </div>
    </>
  );
}
