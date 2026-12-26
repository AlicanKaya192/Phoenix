import { Component, type ReactNode } from "react";
import { baslangicDili } from "../dil/DilSaglayici";
import { IkincilDugme } from "../ortak/Dugme";
import { ceviriler } from "./metinler";
import "./hata.css";

/** How long a window with no room for words waits before it opens itself again. */
export const KENDI_ACILIR_MS = 10_000;

interface HataSiniriProps {
  /** A window of its own shape, such as the island: it shows nothing and comes back by itself. */
  sessiz?: boolean;
  yenidenAc?: () => void;
  children: ReactNode;
}

/**
 * Stands where an error left React nothing to draw. Without it the whole window stays empty,
 * the title bar included, and nobody knows why.
 */
export class HataSiniri extends Component<HataSiniriProps, { hata: string | null }> {
  override state = { hata: null };
  private bekleyen: ReturnType<typeof setTimeout> | undefined;

  static getDerivedStateFromError(hata: unknown) {
    return { hata: hata instanceof Error ? hata.message : String(hata) };
  }

  override componentDidCatch() {
    if (this.props.sessiz) {
      this.bekleyen = setTimeout(this.yenidenAc, KENDI_ACILIR_MS);
    }
  }

  override componentWillUnmount() {
    clearTimeout(this.bekleyen);
  }

  private yenidenAc = () => {
    const ac = this.props.yenidenAc ?? (() => window.location.reload());
    ac();
  };

  override render() {
    const { hata } = this.state;
    if (hata === null) {
      return this.props.children;
    }
    if (this.props.sessiz) {
      return null;
    }
    // Whatever gave the texts before may be what broke.
    const m = ceviriler[baslangicDili(navigator.languages)];
    return (
      <main className="hata-ekrani" role="alert" data-tauri-drag-region>
        <h1>{m.baslik}</h1>
        <p>{m.aciklama}</p>
        <code>{hata}</code>
        <IkincilDugme cesit="birincil" onClick={this.yenidenAc}>
          {m.yenidenAc}
        </IkincilDugme>
      </main>
    );
  }
}
