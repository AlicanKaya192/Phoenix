import { AjanLogosu } from "../ortak/AjanLogosu";
import { modelAdi } from "../ortak/modelAdi";
import { Simge } from "../ortak/Simge";
import { kisaSayi } from "../ortak/sayi";
import type { ModelPayi } from "./kullanim";

const YUZ = 100;

interface ModelListesiProps {
  modeller: readonly ModelPayi[];
  toplam: number;
}

/** The models with their share of the whole. */
export function ModelListesi({ modeller, toplam }: ModelListesiProps) {
  return (
    <ul className="mbl-modeller">
      {modeller.map(({ model, ajan, token }) => {
        const yuzde = toplam > 0 ? (token / toplam) * YUZ : 0;
        return (
          <li key={model}>
            {ajan ? (
              <AjanLogosu tur={ajan} boyut={24} halka="var(--surface)" />
            ) : (
              <Simge ad="cpu" boyut={20} />
            )}
            <span className="mbl-kisalt">{modelAdi(model)}</span>
            <span className="mbl-sayisi">{kisaSayi(token)}</span>
            <span className="mbl-pay" aria-hidden="true">
              <i style={{ width: `${yuzde}%` }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
