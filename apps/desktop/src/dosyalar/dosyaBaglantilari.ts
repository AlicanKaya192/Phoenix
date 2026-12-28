import { tamYolMu, yollariAyir } from "./dosyaYolu";

/** What is used here of the tree that Markdown is read into. */
interface Dugum {
  type: string;
  value?: string;
  url?: string;
  children?: Dugum[];
}

const baglanti = (url: string, icerik: Dugum): Dugum => ({
  type: "link",
  url,
  children: [icerik],
});

function donustur(dugum: Dugum): Dugum[] {
  if (dugum.type === "text" && dugum.value !== undefined) {
    return yollariAyir(dugum.value).map(({ metin, yolMu }) => {
      const yazi = { type: "text", value: metin };
      return yolMu ? baglanti(metin, yazi) : yazi;
    });
  }
  if (dugum.type === "inlineCode" && dugum.value !== undefined && tamYolMu(dugum.value)) {
    return [baglanti(dugum.value, dugum)];
  }
  // A link leads where it says already.
  if (dugum.children && dugum.type !== "link" && dugum.type !== "linkReference") {
    dugum.children = dugum.children.flatMap(donustur);
  }
  return [dugum];
}

/** Makes a link of every full path an answer names, in its text or as code. */
export function dosyaBaglantilari() {
  return (kok: Dugum) => {
    donustur(kok);
  };
}
