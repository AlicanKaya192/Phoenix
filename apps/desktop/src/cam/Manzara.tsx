import { useId } from "react";
import {
  KOR_KIVILCIMLARI,
  KOR_SIRTLARI,
  type Nokta,
  YAYLA_CICEKLERI,
  YAYLA_KUSLARI,
  YAYLA_OTLARI,
  YAYLA_SEKILLERI,
} from "./manzaraCizimi";
import type { Manzara } from "./palet";

// The ready-made backgrounds (v6e.py `_manzara_sakin`, `_manzara_acik`).

const EN = 1440;
const BOY = 900;
const PUS_BOYU = 120;

const kor = (renk: string) => `var(--kor-vadisi-${renk})`;
const yayla = (renk: string) => `var(--ogle-yaylasi-${renk})`;

function Noktalar({
  noktalar,
  renk,
}: {
  noktalar: readonly Nokta[];
  renk: (ad: string) => string;
}) {
  return noktalar.map((nokta) => (
    <path
      key={nokta.d}
      d={nokta.d}
      stroke={renk(nokta.renk)}
      strokeWidth={nokta.cap}
      strokeLinecap="round"
      opacity={nokta.opaklik}
    />
  ));
}

function KorVadisi() {
  const kimlik = useId();
  return (
    <>
      <defs>
        <linearGradient id={`${kimlik}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={kor("gok-ust")} />
          <stop offset=".42" stopColor={kor("gok-orta")} />
          <stop offset=".62" stopColor={kor("gok-alt")} />
          <stop offset=".76" stopColor={kor("ufuk")} />
        </linearGradient>
        <radialGradient id={`${kimlik}h`}>
          <stop offset="0" stopColor={kor("gunes")} stopOpacity=".55" />
          <stop offset="1" stopColor={kor("gunes")} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${kimlik}m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={kor("ufuk")} stopOpacity=".22" />
          <stop offset="1" stopColor={kor("ufuk")} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={EN} height={BOY} fill={`url(#${kimlik}g)`} />
      <circle cx="990" cy="560" r="300" fill={`url(#${kimlik}h)`} />
      <circle cx="990" cy="560" r="58" fill={kor("gunes")} />
      {KOR_SIRTLARI.map(({ renk, pus, d }) => (
        <g key={renk}>
          <path d={d} fill={kor(renk)} />
          <rect y={pus} width={EN} height={PUS_BOYU} fill={`url(#${kimlik}m)`} />
        </g>
      ))}
      <Noktalar noktalar={KOR_KIVILCIMLARI} renk={kor} />
    </>
  );
}

function OgleYaylasi() {
  const kimlik = useId();
  return (
    <>
      <defs>
        <linearGradient id={`${kimlik}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={yayla("gok-ust")} />
          <stop offset=".36" stopColor={yayla("gok-orta")} />
          <stop offset=".54" stopColor={yayla("ak")} />
        </linearGradient>
        <radialGradient id={`${kimlik}h`}>
          <stop offset="0" stopColor={yayla("ak")} />
          <stop offset="1" stopColor={yayla("ak")} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={EN} height={BOY} fill={`url(#${kimlik}g)`} />
      <circle cx="1190" cy="140" r="230" fill={`url(#${kimlik}h)`} />
      <circle cx="1190" cy="140" r="56" fill={yayla("ak")} />
      {YAYLA_SEKILLERI.map(({ renk, d }) => (
        <path key={d} d={d} fill={yayla(renk)} />
      ))}
      <path d={YAYLA_OTLARI} stroke={yayla("koyu")} strokeWidth="1.5" />
      <Noktalar noktalar={YAYLA_CICEKLERI} renk={yayla} />
      <path d={YAYLA_KUSLARI} stroke={yayla("koyu")} strokeWidth="2" />
    </>
  );
}

/** A ready-made background, cropped to fill the box it stands in. */
export function ManzaraCizimi({ manzara }: { manzara: Manzara }) {
  return (
    <svg
      viewBox={`0 0 ${EN} ${BOY}`}
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      aria-hidden="true"
    >
      {manzara === "kor-vadisi" ? <KorVadisi /> : <OgleYaylasi />}
    </svg>
  );
}
