import type { ReactNode } from "react";
import { DisAdres } from "./CanliOnizleme";
import { Onizleme } from "./Onizleme";

const SECILEN = {
  tag: "button",
  id: "",
  classes: ["devam-et"],
  text: "Kaldığın yerden devam et",
  width: 220,
  height: 40,
};
const ONCEKI = "http://127.0.0.1:5173/giris";
const hicbirSey = () => {};

/** The design's sample states (v5b.py `onizleme`), for the design-data mode only. */
export function OnizlemeTasarimi({ dis = false }: { dis?: boolean }): ReactNode {
  return (
    <>
      <Onizleme
        adres={dis ? ONCEKI : "http://127.0.0.1:5173/ders/12"}
        onAdres={hicbirSey}
        onGit={hicbirSey}
        sayfa="yerel"
        sorun={null}
        tasarim={!dis}
        onTasarim={hicbirSey}
        secilen={dis ? null : SECILEN}
        istek="Geri dönünce bu düğme görünmüyor; kayıtlı konum varsa göster."
        onIstek={hicbirSey}
        ajan="gemini"
        onGonder={hicbirSey}
        onYenile={hicbirSey}
        onKapat={hicbirSey}
      />
      {dis && (
        <DisAdres nereden={ONCEKI} nereye="https://giris.example.com/oturum" onYanit={hicbirSey} />
      )}
    </>
  );
}
