import { GeriYukle } from "./GeriYukle";
import { LISTE, ONIZLEME, SIMDI, YAZILMAYAN } from "./ornekVeri";
import { YedekSayfasi } from "./YedekSayfasi";

const ETKISIZ = () => {};

/** The page as the design draws it, and the preview over it. */
export function YedekTasarimi({ onizleme = false }: { onizleme?: boolean }) {
  return (
    <>
      <YedekSayfasi liste={LISTE} yazilmayan={YAZILMAYAN} simdi={SIMDI} onUzak={ETKISIZ} tumu />
      {onizleme && (
        <GeriYukle
          onizleme={ONIZLEME}
          zaman={ONIZLEME.at_ms}
          onGeriYukle={ETKISIZ}
          onKapat={ETKISIZ}
          simdi={SIMDI}
        />
      )}
    </>
  );
}
