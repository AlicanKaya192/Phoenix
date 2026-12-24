import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { baslangicDili } from "../dil/DilSaglayici";
import { DilBaglami } from "../dil/dil";
import { useSistemAzHareket } from "../gorunum/GorunumSaglayici";
import { kayitliGorunum } from "../gorunum/gorunumAyari";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Logo } from "../ortak/Logo";
import type { EkranCevabi, SesliKabuk } from "../sesli/kabuk";
import { useSesliMetinleri } from "../sesli/metinler";
import { AjanMesaji } from "../sohbet/AjanMesaji";
import { okumaSuresi } from "./okumaSuresi";
import "./cevap.css";

/** Room in the window for the shadow. */
const PAY = 20;

type Kabuk = Pick<SesliKabuk, "cevabiDinle" | "cevabiYerlestir" | "cevabiTasi" | "cevabiKapat">;

const bildir = (hata: unknown) => {
  console.error("phoenix: the answer's window could not be changed", hata);
};

/** The window with Phoenix's answer over the others, and nothing else. */
export function CevapUygulama({ kabuk }: { kabuk: Kabuk }) {
  const [cevap, setCevap] = useState<EkranCevabi | null>(null);
  const sistemAz = useSistemAzHareket();
  useLayoutEffect(() => {
    const az = kayitliGorunum().azHareket ?? sistemAz;
    document.documentElement.dataset.hareket = az ? "az" : "tam";
  }, [sistemAz]);
  useEffect(() => {
    kabuk.cevabiDinle(setCevap).catch(bildir);
  }, [kabuk]);
  const [uzerinde, setUzerinde] = useState(false);
  const kalacak = cevap?.is_whole && !cevap.asks && !uzerinde ? okumaSuresi(cevap.text) : null;
  // Whoever has the pointer on it still reads; the time begins anew once it leaves.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another answer of the same length has its own time
  useEffect(() => {
    if (kalacak !== null) {
      const zaman = setTimeout(() => kabuk.cevabiKapat().catch(bildir), kalacak);
      return () => clearTimeout(zaman);
    }
  }, [kabuk, kalacak, cevap]);
  const kutu = useRef<HTMLElement>(null);
  const olcu = useRef("");
  useLayoutEffect(() => {
    const kart = kutu.current;
    if (!kart) {
      return;
    }
    const olc = () => {
      const [en, boy] = [kart.offsetWidth + 2 * PAY, kart.offsetHeight + 2 * PAY];
      if (olcu.current !== `${en} ${boy}`) {
        olcu.current = `${en} ${boy}`;
        kabuk.cevabiYerlestir(en, boy).catch(bildir);
      }
    };
    olc();
    // The words take another height once their font has come.
    const izleyen = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(olc);
    izleyen?.observe(kart);
    return () => izleyen?.disconnect();
  });
  return (
    cevap && (
      <DilBaglami value={baslangicDili(navigator.languages)}>
        <CevapKarti
          ref={kutu}
          cevap={cevap}
          onUzerinde={setUzerinde}
          onTasi={() => void kabuk.cevabiTasi().catch(bildir)}
          onKapat={() => void kabuk.cevabiKapat().catch(bildir)}
        />
      </DilBaglami>
    )
  );
}

interface CevapKartiProps {
  ref?: React.Ref<HTMLElement>;
  cevap: EkranCevabi;
  onUzerinde?: (uzerinde: boolean) => void;
  onTasi: () => void;
  onKapat: () => void;
}

/** What was asked and the answer; its head is where it is taken by. */
export function CevapKarti({ ref, cevap, onUzerinde, onTasi, onKapat }: CevapKartiProps) {
  const m = useSesliMetinleri();
  const yazi = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the answer grows at its end, which is to be seen
  useEffect(() => {
    if (!cevap.is_whole) {
      yazi.current?.scrollTo?.({ top: yazi.current.scrollHeight });
    }
  }, [cevap.text]);
  return (
    <section
      ref={ref}
      className="cvp"
      aria-label="Phoenix"
      onPointerEnter={() => onUzerinde?.(true)}
      onPointerLeave={() => onUzerinde?.(false)}
    >
      <header
        className="cvp-bas"
        title={m.tasi}
        onPointerDown={(olay) => {
          if (olay.button === 0 && !(olay.target as HTMLElement).closest("button")) {
            onTasi();
          }
        }}
      >
        <Logo size={22} />
        <span dir="auto">{cevap.question}</span>
        <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
      </header>
      <div ref={yazi} className="cvp-yazi amsg" role="status" dir="auto">
        <AjanMesaji metin={cevap.text} />
        {!cevap.is_whole && (
          <span className="cvp-surer" role="img" aria-label={m.yaziyor}>
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
    </section>
  );
}
