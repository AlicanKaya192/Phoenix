import type { PlanLine } from "../protokol/uretilen/PlanLine";
import type { PlanMetinleri } from "./metinler";
import { adimlar, numarala, type Plan } from "./planDurumu";

/** Code and links are left as they are; of all else the signs Markdown would read are caught. */
const PARCA =
  /(`+)(?:(?!\1)[\s\S])+\1(?!`)|\[[^\][]*\]\(https?:[^()\s]*\)|https?:\/\/[^\s|]+|([\\`*_~<>[\]#|&])/g;

/** A pipe ends a table's cell even within code. */
const hucrelik = (metin: string) => metin.replaceAll("|", "\\|");

/** An agent's words as they stand on the card: `__init__.py` is a name and nothing bold. */
function oldugu(metin: string): string {
  return metin.replace(PARCA, (parca, _tirnak, isaret?: string) =>
    isaret ? `\\${isaret}` : hucrelik(parca),
  );
}

function dosyalari(m: PlanMetinleri, { paths }: PlanLine): string {
  return [...new Set(paths)]
    .map((yol) => {
      const yazi = yol.includes("`") ? oldugu(yol) : `\`${hucrelik(yol)}\``;
      return /[\\/]$/.test(yol) ? `${yazi} (${m.klasorunTamami})` : yazi;
    })
    .join(", ");
}

const tabloSatiri = (hucreler: readonly string[]) => `| ${hucreler.join(" | ")} |`;

function adimTablosu(m: PlanMetinleri, satirlar: readonly PlanLine[]): string {
  const durumlu = satirlar.some(({ mark }) => mark === "added" || mark === "finished");
  const basliklar = [m.belge.no, m.belge.adim, m.belge.dosyalar];
  const durumu = ({ mark }: PlanLine) =>
    mark === "added" || mark === "finished" ? m.isaret[mark] : "";
  return [
    tabloSatiri(durumlu ? [...basliklar, m.belge.durum] : basliklar),
    tabloSatiri(Array<string>(durumlu ? 4 : 3).fill("---")),
    ...numarala(satirlar).map(({ satir, no }) => {
      const hucreler = [`${no}`, oldugu(satir.text), dosyalari(m, satir) || m.dosyaYazmaz];
      return tabloSatiri(durumlu ? [...hucreler, durumu(satir)] : hucreler);
    }),
  ].join("\n");
}

/** The plan of a card as a document in Markdown, with all that the card says. */
export function planBelgesi({ satirlar, not }: Plan, m: PlanMetinleri): string {
  const cikanlar = satirlar.filter(({ mark }) => mark === "removed");
  return [
    `# ${m.belge.baslik}`,
    not && oldugu(not),
    `## ${m.belge.adimlar}`,
    adimTablosu(m, adimlar(satirlar)),
    ...(cikanlar.length > 0
      ? [
          `## ${m.belge.cikarilan}`,
          cikanlar
            .map((satir) => {
              const yollar = dosyalari(m, satir);
              return `- ${oldugu(satir.text)}${yollar && ` (${yollar})`}`;
            })
            .join("\n"),
        ]
      : []),
  ]
    .filter(Boolean)
    .join("\n\n");
}
