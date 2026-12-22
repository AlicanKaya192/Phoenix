import type { ReactNode } from "react";
import type { AjanHali } from "../odaDurumu";

const SEKILLER: Record<AjanHali, ReactNode> = {
  calisiyor: (
    <>
      <circle cx="6" cy="6" r="4" />
      <circle cx="6" cy="6" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  izin: <circle cx="6" cy="6" r="5" fill="currentColor" stroke="none" />,
  sirada: <circle cx="6" cy="6" r="4" strokeDasharray="1.6 2" />,
  sessiz: <path d="M6 1.4 11 10.4H1Z" />,
  askida: <path d="M4.2 2.6v6.8M7.8 2.6v6.8" />,
  bosta: <path d="M2 6h2.4M5.6 6h2.4M9.2 6H11" />,
};

/** Each state's own shape, so that colour is not the only sign of it. */
export function HalSimgesi({ hal }: { hal: AjanHali }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {SEKILLER[hal]}
    </svg>
  );
}
