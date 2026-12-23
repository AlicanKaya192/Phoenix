import { type Engel, gorunur } from "./birlestirmeVerisi";
import { useBirlestirmeMetinleri } from "./metinler";
import type { BirlestirmeMetinleri } from "./metinler/tr";

/** Why the core did not do what was asked, with the files that are in the way. */
export function EngelUyarisi({ engel }: { engel: Engel | null }) {
  const m = useBirlestirmeMetinleri();
  if (engel === null) {
    return null;
  }
  const { metin, dosyalar, dahasi } = anlat(engel, m);
  return (
    <div className="dos-engel" role="alert">
      <p>{metin}</p>
      {dosyalar.length > 0 && (
        <ul className="bk-dosyalar">
          {dosyalar.map((yol) => (
            <li key={yol} className="mono">
              {gorunur(yol)}
            </li>
          ))}
          {dahasi > 0 && <li>{m.dahaVar(dahasi)}</li>}
        </ul>
      )}
    </div>
  );
}

const EN_COK_DOSYA = 6;

function anlat(
  engel: Engel,
  m: BirlestirmeMetinleri,
): { metin: string; dosyalar: readonly string[]; dahasi: number } {
  const yalniz = (metin: string) => ({ metin, dosyalar: [], dahasi: 0 });
  if (engel.tur === "hata") {
    return yalniz(m.yapilamadi(engel.neden));
  }
  const { ret } = engel;
  switch (ret.reason) {
    case "unsaved": {
      const dosyalar = ret.files.slice(0, EN_COK_DOSYA);
      return { metin: m.kaydedilmemis(ret.count), dosyalar, dahasi: ret.count - dosyalar.length };
    }
    case "open_elsewhere":
      return yalniz(m.baskaYerde(gorunur(ret.path)));
    default:
      return yalniz(m.redler[ret.reason]);
  }
}
