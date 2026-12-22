import "./palet.css";

/** Keys as the design draws them, one cap each. */
export function Tuslar({ adlar }: { adlar: readonly string[] }) {
  return adlar.map((ad) => (
    <kbd key={ad} className="pal-tus">
      {ad}
    </kbd>
  ));
}
