import { Fragment, type ReactNode } from "react";
import type { DiffHunk } from "../protokol/uretilen/DiffHunk";
import type { DiffLine } from "../protokol/uretilen/DiffLine";
import { type FarkSatirYeri, hunkBasligi, satirYeri } from "./farkSatiri";
import "../sohbet/sohbet.css";
import "./fark.css";

const CIZIM: Record<DiffLine["kind"], { sinif: string; isaret: string }> = {
  context: { sinif: "dl", isaret: " " },
  added: { sinif: "dl add", isaret: "+" },
  removed: { sinif: "dl del", isaret: "-" },
  no_final_newline: { sinif: "dl fark-sonsuz", isaret: "\\" },
};

interface FarkSatirlariProps {
  hunks: readonly DiffHunk[];
  /** Draws one line's number, such as a button that comments on it. */
  numara?: (yer: FarkSatirYeri, satir: DiffLine) => ReactNode;
  /** Drawn at the end of a line that is marked, such as a badge. */
  sonunda?: (yer: FarkSatirYeri, satir: DiffLine) => ReactNode;
  /** Drawn right below a line, such as a comment on it. */
  altinda?: (yer: FarkSatirYeri, satir: DiffLine) => ReactNode;
  /** The lines drawn as chosen. */
  secili?: (yer: FarkSatirYeri) => boolean;
}

/**
 * The lines of a file's difference. They are data an agent may have written:
 * drawn as plain text, never as markup.
 */
export function FarkSatirlari({ hunks, numara, sonunda, altinda, secili }: FarkSatirlariProps) {
  return hunks.map((hunk, bolum) => (
    <Fragment key={`${hunk.old_start}-${hunk.new_start}`}>
      {(bolum > 0 || hunk.new_start > 1) && (
        <div className="dl fark-bolum">
          <span className="ln" />
          <span className="sg" />
          <span>{hunkBasligi(hunk)}</span>
        </div>
      )}
      {hunk.lines.map((satir, sira) => {
        const yer = satirYeri(satir);
        const { sinif, isaret } = CIZIM[satir.kind];
        const rozet = yer && sonunda?.(yer, satir);
        const ek = yer && secili?.(yer) ? " fark-secili" : rozet ? " fark-riskli" : "";
        return (
          // The lines of one difference never move; their place is a stable key.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <Fragment key={sira}>
            <div className={sinif + ek}>
              {(yer && numara?.(yer, satir)) ?? <span className="ln">{yer?.no}</span>}
              <span className="sg">{isaret}</span>
              <span>{satir.text}</span>
              {rozet}
            </div>
            {yer && altinda?.(yer, satir)}
          </Fragment>
        );
      })}
    </Fragment>
  ));
}
