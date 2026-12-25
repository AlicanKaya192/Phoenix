import type { CSSProperties, ReactNode } from "react";
import type { Karakter } from "./karakterler";
import "./karakter.css";

/* `karakter.css` mixes the shades of a character from its one colour. */
const GOVDE = "var(--krk)";
const KOYU = "var(--krk-koyu)";
const GOLGE = "var(--krk-golge)";
const ACIK = "var(--krk-acik)";
const MUREKKEP = "var(--karakter-murekkep)";
const AK = "var(--karakter-ak)";
const DIL = "var(--karakter-dil)";
const YAPRAK = "var(--karakter-yaprak)";
const SARI = "var(--karakter-sari)";
const MOR = "var(--karakter-mor)";
const TOPRAK = "var(--karakter-toprak)";
const KREM = "var(--karakter-krem)";

/** In the drawing's 64 units: at 20 pixels it is still one pixel wide. */
const KONTUR = 3;

const govde = { fill: GOVDE, stroke: KOYU, strokeWidth: KONTUR };
const cizgi = { fill: "none", stroke: MUREKKEP, strokeWidth: KONTUR };

interface GozProps {
  x: number;
  y: number;
  r?: number;
  /** Where the pupil looks from the middle of the eye. */
  bakis?: readonly [number, number];
  bebek?: number;
}

function Goz({ x, y, r = 7, bakis: [dx, dy] = [0, 0], bebek = 3.5 }: GozProps) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={AK} stroke={MUREKKEP} strokeWidth={2.5} />
      <circle cx={x + dx} cy={y + dy} r={bebek} fill={MUREKKEP} />
    </>
  );
}

const CIZIMLER: Record<Karakter, ReactNode> = {
  damla: (
    <>
      <path {...govde} d="M42 3C41 15 56 26 56 41C56 54 45 61 32 61S8 54 8 41C8 25 31 22 42 3Z" />
      <path d="M16 46C18 52 22 55 27 56" fill="none" stroke={ACIK} strokeWidth={3.5} />
      <Goz x={33} y={36} r={12} bakis={[2, 1]} bebek={6} />
      <circle cx={37} cy={34} r={2} fill={AK} />
      <path {...cizgi} d="M28 53Q34 56 39 52" />
    </>
  ),
  bulut: (
    <>
      <path
        {...govde}
        d="M15 58C7 58 3 52 4 46C5 40 10 37 15 37C14 26 22 19 31 19C39 19 45 24 47 31C55 30 61 36 60 45C59 53 53 58 46 58Z"
      />
      <path {...cizgi} strokeWidth={3.5} d="M15 41Q20 46 25 41M36 41Q41 46 46 41" />
      <ellipse cx={31} cy={50} rx={4} ry={3.5} fill={MUREKKEP} />
      <path d="M46 6H58L47 18H59" fill="none" stroke={KOYU} strokeWidth={8} />
      <path d="M46 6H58L47 18H59" fill="none" stroke={GOVDE} strokeWidth={3.5} />
    </>
  ),
  kaktus: (
    <>
      <path
        d="M23 39H15Q11 39 11 34V27M41 34H49Q53 34 53 29V20"
        fill="none"
        stroke={KOYU}
        strokeWidth={13}
      />
      <path {...govde} d="M19 54V20C19 11 24 6 32 6S45 11 45 20V54Z" />
      <path
        d="M23 39H15Q11 39 11 34V27M41 34H49Q53 34 53 29V20"
        fill="none"
        stroke={GOVDE}
        strokeWidth={7}
      />
      <path d="M15 48H49L45 61H19Z" fill={TOPRAK} stroke={MUREKKEP} strokeWidth={KONTUR} />
      <circle cx={39} cy={7} r={5} fill={DIL} stroke={MUREKKEP} strokeWidth={2} />
      <Goz x={25} y={24} r={7} bebek={2.5} />
      <Goz x={40} y={24} r={7} bebek={2.5} />
      <ellipse cx={32} cy={39} rx={4} ry={5} fill={MUREKKEP} />
    </>
  ),
  kup: (
    <>
      <path d="M6 20L19 5H60L46 20Z" fill={ACIK} stroke={KOYU} strokeWidth={KONTUR} />
      <path d="M46 20L60 5V44L46 60Z" fill={GOLGE} stroke={KOYU} strokeWidth={KONTUR} />
      <path {...govde} d="M5 20H46V60H5Z" />
      <Goz x={16} y={32} r={6} bakis={[1, 1]} bebek={3} />
      <Goz x={33} y={31} r={8} bakis={[-2, 1]} bebek={4} />
      <path d="M18 45H26V55H18ZM26 45H34V55H26Z" fill={AK} stroke={MUREKKEP} strokeWidth={2.5} />
      <path {...cizgi} d="M11 45H40" />
    </>
  ),
  kabak: (
    <>
      <path
        d="M29 20C28 11 32 5 40 3L44 9C38 11 36 14 36 20Z"
        fill={YAPRAK}
        stroke={MUREKKEP}
        strokeWidth={KONTUR}
      />
      <ellipse cx={17} cy={38} rx={14} ry={20} fill={GOLGE} stroke={KOYU} strokeWidth={KONTUR} />
      <ellipse cx={47} cy={38} rx={14} ry={20} fill={GOLGE} stroke={KOYU} strokeWidth={KONTUR} />
      <ellipse {...govde} cx={32} cy={38} rx={15} ry={22} />
      <Goz x={23} y={31} bakis={[1.5, 1]} />
      <Goz x={41} y={31} bakis={[-1.5, 1]} />
      <path
        d="M32 43C27 38 20 40 17 45C14 49 9 48 7 43C6 53 15 58 23 55C28 53 31 50 32 47C33 50 36 53 41 55C49 58 58 53 57 43C55 48 50 49 47 45C44 40 37 38 32 43Z"
        fill={MUREKKEP}
      />
    </>
  ),
  mantar: (
    <>
      <path
        d="M20 32C19 46 15 52 17 57C19 62 45 62 47 57C49 52 45 46 44 32Z"
        fill={KREM}
        stroke={KOYU}
        strokeWidth={KONTUR}
      />
      <path {...govde} d="M3 31C3 14 16 4 32 4S61 14 61 31C61 37 52 36 32 36S3 37 3 31Z" />
      <circle cx={18} cy={19} r={5} fill={ACIK} />
      <circle cx={37} cy={13} r={5.5} fill={ACIK} />
      <circle cx={50} cy={25} r={4} fill={ACIK} />
      <path {...cizgi} d="M29 43H35" />
      <circle cx={21} cy={43} r={8.5} fill={AK} stroke={MUREKKEP} strokeWidth={3.5} />
      <circle cx={43} cy={43} r={8.5} fill={AK} stroke={MUREKKEP} strokeWidth={3.5} />
      <circle cx={23} cy={44} r={3.5} fill={MUREKKEP} />
      <circle cx={41} cy={44} r={3.5} fill={MUREKKEP} />
      <path {...cizgi} d="M28 56Q32 58 36 56" />
    </>
  ),
  ahtapot: (
    <>
      <path
        {...govde}
        d="M12 40C10 27 19 20 32 20S54 27 52 40C52 46 61 46 61 53C61 60 53 61 50 55C49 62 40 62 38 56C36 62 28 62 26 56C24 62 15 62 14 55C11 61 3 60 3 53C3 46 12 46 12 40Z"
      />
      <g transform="rotate(-10 32 18)">
        <path d="M21 19V3H43V19Z" fill={MOR} stroke={MUREKKEP} strokeWidth={KONTUR} />
        <path d="M22.5 12H41.5V17H22.5Z" fill={SARI} />
        <path d="M13 20H51" stroke={MUREKKEP} strokeWidth={7} />
        <path d="M13 20H51" stroke={MOR} strokeWidth={2.5} />
      </g>
      <Goz x={24} y={35} bakis={[2, 0]} />
      <Goz x={41} y={35} bakis={[2, 0]} />
      <path {...cizgi} d="M27 47Q35 51 40 45" />
    </>
  ),
  limon: (
    <>
      <path
        d="M31 15C31 6 39 2 50 4C48 13 41 17 31 15Z"
        fill={YAPRAK}
        stroke={MUREKKEP}
        strokeWidth={KONTUR}
      />
      <path
        {...govde}
        d="M3 38C8 37 10 33 12 29C16 19 24 14 32 14S48 19 52 29C54 33 56 37 61 38C56 40 54 43 52 47C48 56 40 60 32 60S16 56 12 47C10 43 8 40 3 38Z"
      />
      <Goz x={23} y={37} bakis={[2, 1]} />
      <Goz x={41} y={37} bakis={[-2, 1]} />
      <path d="M13 26L29 34M51 26L35 34" stroke={MUREKKEP} strokeWidth={5.5} />
      <path {...cizgi} strokeWidth={3.5} d="M24 53Q32 46 40 53" />
    </>
  ),
  tas: (
    <>
      <path {...govde} d="M4 52L8 32L20 13L38 7L54 20L61 45L55 58H11Z" />
      <path d="M20 13L38 7L54 20L41 18L29 21Z" fill={ACIK} />
      <Goz x={23} y={29} r={6} bakis={[1, 1]} bebek={3} />
      <Goz x={43} y={29} r={6} bakis={[-1, 1]} bebek={3} />
      <path
        d="M12 39H54C52 50 44 54 33 54S14 50 12 39Z"
        fill={AK}
        stroke={MUREKKEP}
        strokeWidth={KONTUR}
      />
      <path d="M23 39V52M43 39V52" stroke={MUREKKEP} strokeWidth={2.5} />
      <path d="M33 39H43V47H33Z" fill={MUREKKEP} />
    </>
  ),
  yumurta: (
    <>
      <path d="M24 50V60H17M40 50V60H47" fill="none" stroke={MUREKKEP} strokeWidth={7} />
      <path d="M24 50V60H17M40 50V60H47" fill="none" stroke={SARI} strokeWidth={3} />
      <path {...govde} d="M32 3C43 3 53 20 53 34C53 47 44 54 32 54S11 47 11 34C11 20 21 3 32 3Z" />
      <Goz x={23} y={26} r={8} bakis={[1, -4]} />
      <Goz x={41} y={26} r={8} bakis={[1, -4]} />
      <path {...cizgi} d="M26 43Q29 39 32 43T38 43" />
    </>
  ),
  kurbaga: (
    <>
      <path d="M7 40C3 -6 61 -6 57 40" fill="none" stroke={MUREKKEP} strokeWidth={8} />
      <path d="M7 40C3 -6 61 -6 57 40" fill="none" stroke={MOR} strokeWidth={3} />
      <circle {...govde} cx={20} cy={24} r={11} />
      <circle {...govde} cx={44} cy={24} r={11} />
      <ellipse {...govde} cx={32} cy={42} rx={24} ry={18} />
      <path d="M15 30H25M39 30H49" stroke={GOVDE} strokeWidth={9} />
      <path {...cizgi} strokeWidth={4} d="M14 28Q20 18 26 28M38 28Q44 18 50 28" />
      <path d="M18 39H21M43 39H46" stroke={DIL} strokeWidth={5} />
      <path
        d="M22 43H42C41 51 37 54 32 54S23 51 22 43Z"
        fill={DIL}
        stroke={MUREKKEP}
        strokeWidth={KONTUR}
      />
      <path
        d="M3 35Q3 32 6 32H12V52H6Q3 52 3 49ZM61 35Q61 32 58 32H52V52H58Q61 52 61 49Z"
        fill={MOR}
        stroke={MUREKKEP}
        strokeWidth={KONTUR}
      />
    </>
  ),
  alev: (
    <>
      <path
        {...govde}
        d="M35 2C36 14 55 21 56 40C57 53 46 61 32 61S7 53 8 39C9 30 14 26 13 14C20 17 24 22 25 26C31 20 35 12 35 2Z"
      />
      <path
        d="M33 25C38 32 48 36 47 47C46 55 40 58 32 58S18 55 17 47C16 38 27 36 33 25Z"
        fill={SARI}
      />
      <Goz x={23} y={38} r={7} bakis={[1, 0]} />
      <path {...cizgi} strokeWidth={4} d="M37 33L46 38L37 43" />
      <path d="M28 49V55A4.5 4.5 0 0 0 37 55V49Z" fill={DIL} stroke={MUREKKEP} strokeWidth={2.5} />
      <path {...cizgi} d="M22 49H42" />
    </>
  ),
};

interface KarakterCizimiProps {
  karakter: Karakter;
  boyut: number;
}

/** One of the ready-made characters; decorative, because a name is always next to it. */
export function KarakterCizimi({ karakter, boyut }: KarakterCizimiProps) {
  return (
    <svg
      className="krk"
      data-karakter={karakter}
      style={{ "--krk": `var(--karakter-${karakter})` } as CSSProperties}
      width={boyut}
      height={boyut}
      viewBox="0 0 64 64"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {CIZIMLER[karakter]}
    </svg>
  );
}
