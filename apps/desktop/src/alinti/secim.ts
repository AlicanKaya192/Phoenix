/** The words of the agent and of the user; not the cards, tools and buttons between them. */
const MESAJ = ".amsg > .mdmetin, .umsg";

/** Where a line of its own begins and ends. */
const BLOK =
  /^(?:P|DIV|SECTION|UL|OL|LI|DL|DT|DD|PRE|BLOCKQUOTE|TABLE|THEAD|TBODY|TR|H[1-6]|HR|FIGURE)$/;

export interface SecilenMesaj {
  yazi: string;
  /** The parts of the page it stands in, one for each message. */
  araliklar: Range[];
}

const blokMu = (dugum: Node | null) => dugum !== null && BLOK.test(dugum.nodeName);

/**
 * What a range reads like, line by line. `Range.toString` runs the lines together, and
 * `Selection.toString` also has the cards in it that the selection goes over.
 */
function aralikYazisi(aralik: Range): string {
  let yazi = "";
  const satirBasi = () => {
    if (yazi !== "" && !yazi.endsWith("\n")) {
      yazi += "\n";
    }
  };
  const ekle = (dugum: Node, oldugugibi: boolean) => {
    if (dugum instanceof Text) {
      // Between two blocks it is only how the page's source is laid out.
      const arada = blokMu(dugum.previousSibling) || blokMu(dugum.nextSibling);
      if (oldugugibi) {
        yazi += dugum.data;
      } else if (!(arada && dugum.data.trim() === "")) {
        yazi += dugum.data.replace(/\s+/g, " ");
      }
      return;
    }
    const ad = dugum.nodeName;
    if (ad === "BUTTON") {
      return;
    }
    if (ad === "BR") {
      yazi += "\n";
    } else if ((ad === "TD" || ad === "TH") && yazi !== "" && !yazi.endsWith("\n")) {
      yazi += "\t";
    }
    if (blokMu(dugum)) {
      satirBasi();
    }
    for (const alt of dugum.childNodes) {
      ekle(alt, oldugugibi || ad === "PRE");
    }
    if (blokMu(dugum)) {
      satirBasi();
    }
  };

  const ortak = aralik.commonAncestorContainer;
  const kap = ortak instanceof Element ? ortak : ortak.parentElement;
  ekle(aralik.cloneContents(), kap?.closest("pre, .umsg") != null);
  return yazi.trim();
}

/** The part of the range that lies in the message. */
function mesajdaki(aralik: Range, mesaj: Element): Range {
  const kesisim = document.createRange();
  kesisim.selectNodeContents(mesaj);
  if (aralik.compareBoundaryPoints(Range.START_TO_START, kesisim) > 0) {
    kesisim.setStart(aralik.startContainer, aralik.startOffset);
  }
  if (aralik.compareBoundaryPoints(Range.END_TO_END, kesisim) < 0) {
    kesisim.setEnd(aralik.endContainer, aralik.endOffset);
  }
  return kesisim;
}

/** What is selected of the messages in `akis`; `null` where nothing can be quoted. */
export function secilenMesaj(secim: Selection | null, akis: Element): SecilenMesaj | null {
  if (!secim || secim.isCollapsed || !akis.contains(secim.anchorNode)) {
    return null;
  }
  const butunu = secim.getRangeAt(0);
  const parcalar = [...akis.querySelectorAll(MESAJ)]
    .filter((mesaj) => butunu.intersectsNode(mesaj))
    .map((mesaj) => mesajdaki(butunu, mesaj))
    .map((aralik) => ({ aralik, yazi: aralikYazisi(aralik) }))
    .filter(({ yazi }) => yazi !== "");
  return parcalar.length === 0
    ? null
    : {
        yazi: parcalar.map(({ yazi }) => yazi).join("\n"),
        araliklar: parcalar.map(({ aralik }) => aralik),
      };
}

export interface SecimKutusu {
  sol: number;
  ust: number;
  alt: number;
}

/** Where on the screen the selected words stand now. */
export function secimKutusu(araliklar: readonly Range[]): SecimKutusu {
  const kutular = araliklar.map((aralik) => aralik.getBoundingClientRect());
  return {
    sol: Math.min(...kutular.map(({ left }) => left)),
    ust: Math.min(...kutular.map(({ top }) => top)),
    alt: Math.max(...kutular.map(({ bottom }) => bottom)),
  };
}

interface Boyut {
  en: number;
  boy: number;
}

/** Between the bar and the words, and between it and the window's edge. */
const ARALIK = 8;
/** The window's own bar and the chat's header are above this. */
const UST_SINIR = 56;

/** Over the words, else under them; over long ones that leave no room, at the top. */
export function cubukYeri(
  { sol, ust, alt }: SecimKutusu,
  cubuk: Boyut,
  pencere: Boyut,
): { sol: number; ust: number } {
  const ustte = ust - ARALIK - cubuk.boy;
  const altta = alt + ARALIK;
  const alttaSigar = altta + cubuk.boy + ARALIK <= pencere.boy;
  return {
    sol: Math.max(ARALIK, Math.min(sol, pencere.en - cubuk.en - ARALIK)),
    ust: ustte >= UST_SINIR ? ustte : alttaSigar ? altta : UST_SINIR,
  };
}
