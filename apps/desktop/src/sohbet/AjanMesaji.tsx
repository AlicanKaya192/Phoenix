import { createContext, type MouseEvent, type ReactNode, useContext } from "react";
import Markdown, { type Components, defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { DosyaBaglantisi } from "../dosyalar/DosyaBaglantisi";
import { dosyaBaglantilari } from "../dosyalar/dosyaBaglantilari";
import { dosyaYolu } from "../dosyalar/dosyaYolu";
import { KlasorBaglami } from "./arac";

/** Opens a link outside the window; the shell provides it. */
export const BaglantiAcBaglami = createContext<(adres: string) => void>(() => {});

const DIS_BAGLANTI = /^(https?:|mailto:)/i;

function Baglanti({ href, children }: { href?: string; children?: ReactNode }) {
  const baglantiAc = useContext(BaglantiAcBaglami);
  const klasor = useContext(KlasorBaglami);
  const yol = href ? dosyaYolu(href, klasor) : null;
  if (yol !== null) {
    return <DosyaBaglantisi yol={yol}>{children}</DosyaBaglantisi>;
  }
  // A link that would do nothing when pressed is not drawn as one.
  if (!href || !DIS_BAGLANTI.test(href)) {
    return children;
  }
  // Following a link inside the window would replace Phoenix itself.
  const tikla = (olay: MouseEvent) => {
    olay.preventDefault();
    baglantiAc(href);
  };
  return (
    <a href={href} onClick={tikla}>
      {children}
    </a>
  );
}

/** How links and images are drawn wherever Markdown from elsewhere is shown. */
export const BILESENLER: Components = {
  a: ({ href, children }) => <Baglanti href={href}>{children}</Baglanti>,
  // An image would be fetched from wherever the answer points, so only its
  // description is shown.
  img: ({ alt }) => <span>{alt}</span>,
};

/**
 * An agent's answer as Markdown.
 *
 * Raw HTML in the answer stays text: react-markdown turns it into text nodes
 * unless a raw-HTML plugin is added, and none is.
 */
export function AjanMesaji({ metin, seq }: { metin: string; seq?: number }) {
  const klasor = useContext(KlasorBaglami);
  // A path is no address a page may follow, so it is dropped unless it is let through.
  const adres = (url: string) => (dosyaYolu(url, klasor) === null ? defaultUrlTransform(url) : url);
  return (
    <div className="mdmetin" data-seq={seq}>
      <Markdown
        remarkPlugins={[remarkGfm, dosyaBaglantilari]}
        components={BILESENLER}
        urlTransform={adres}
      >
        {metin}
      </Markdown>
    </div>
  );
}
