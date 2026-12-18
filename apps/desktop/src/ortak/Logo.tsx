import { useId } from "react";
import logoSource from "../../../../assets/phoenix-logo.svg?raw";

// The mark is drawn from the brand file itself, so the two cannot drift.
// The fill rule is kept too: the even-odd rule is what leaves the eye open.
const PATHS = [...logoSource.matchAll(/<path[^>]*>/g)].map(([tag]) => ({
  d: /\sd="([^"]+)"/.exec(tag)?.[1] ?? "",
  fillRule: /\sfill-rule="(evenodd|nonzero)"/.exec(tag)?.[1] as "evenodd" | "nonzero" | undefined,
}));
/** The part of the brand file's canvas the mark occupies. */
const VIEW_BOX = "40 50 430 410";

interface LogoProps {
  /** Width and height in pixels. */
  size: number;
  /** A single colour instead of the brand gradient, for small sizes and print. */
  tekRenk?: string;
}

export function Logo({ size, tekRenk }: LogoProps) {
  const gradientId = useId();
  const fill = tekRenk ?? `url(#${gradientId})`;
  return (
    <svg width={size} height={size} viewBox={VIEW_BOX} fill="none" role="img" aria-label="Phoenix">
      <defs>
        <linearGradient
          id={gradientId}
          x1="110"
          y1="395"
          x2="365"
          y2="115"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="var(--marka-kor)" />
          <stop offset="0.48" stopColor="var(--marka-alev)" />
          <stop offset="1" stopColor="var(--marka-altin)" />
        </linearGradient>
      </defs>
      {PATHS.map(({ d, fillRule }) => (
        <path key={d} d={d} fill={fill} fillRule={fillRule} clipRule={fillRule} />
      ))}
    </svg>
  );
}
