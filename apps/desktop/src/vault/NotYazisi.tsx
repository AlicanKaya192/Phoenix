import { createContext, useContext } from "react";
import Markdown, { type Components, defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { VaultLink } from "../protokol/uretilen/VaultLink";
import { BILESENLER } from "../sohbet/AjanMesaji";
import { useVaultMetinleri } from "./metinler";
import { bagHedefi, vaultBaglari } from "./notMetni";

interface Baglar {
  baglar: readonly VaultLink[];
  onSec: (yol: string) => void;
}

const BaglarBaglami = createContext<Baglar>({ baglar: [], onSec: () => {} });

function NotBagi({ hedef, children }: { hedef: string; children?: React.ReactNode }) {
  const m = useVaultMetinleri();
  const { baglar, onSec } = useContext(BaglarBaglami);
  const yol = baglar.find((bag) => bag.target === hedef)?.path;
  if (!yol) {
    return (
      <span className="vlt-bag yok" title={m.boyleNotYok}>
        {children}
      </span>
    );
  }
  return (
    <button type="button" className="vlt-bag" title={yol} onClick={() => onSec(yol)}>
      {children}
    </button>
  );
}

const DisBag = BILESENLER.a as React.ComponentType<React.ComponentProps<"a">>;

// Images are left as an answer's are: only their description, nothing is fetched.
const NOT_BILESENLERI: Components = {
  ...BILESENLER,
  a: ({ href, children }) => {
    const hedef = bagHedefi(href);
    return hedef === null ? (
      <DisBag href={href}>{children}</DisBag>
    ) : (
      <NotBagi hedef={hedef}>{children}</NotBagi>
    );
  },
};

/** The usual filter for addresses, with the notes' own let through. */
const adresiSuz = (adres: string) =>
  bagHedefi(adres) === null ? defaultUrlTransform(adres) : adres;

const EKLENTILER = [remarkGfm, vaultBaglari];

/**
 * A note's text. It may come from anywhere: HTML in it stays text, images are
 * not loaded and a link opens only in the user's browser, when pressed.
 */
export function NotMetni({ metin, baglar, onSec }: Baglar & { metin: string }) {
  return (
    <BaglarBaglami value={{ baglar, onSec }}>
      <Markdown remarkPlugins={EKLENTILER} components={NOT_BILESENLERI} urlTransform={adresiSuz}>
        {metin}
      </Markdown>
    </BaglarBaglami>
  );
}
