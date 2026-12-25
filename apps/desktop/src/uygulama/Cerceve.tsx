import type { ReactNode } from "react";
import type { AnaKip } from "../anaMenu/kip";
import { Pencere } from "../pencere/Pencere";
import { type MenuIslevleri, PencereMenusu } from "./PencereMenusu";
import "./cerceve.css";

interface CerceveProps {
  kenar: ReactNode;
  /** The sidebar gave its place to the panes; `kenar` is then only its drawer, or nothing. */
  kenarGizli?: boolean;
  /** The sidebar's switch; among the chats what belongs to code is left out. */
  kip?: AnaKip;
  /** What the menu's entries do; without it the menu is the design's sample. */
  menu?: MenuIslevleri;
  /** The design's sample draws the menu open. */
  menuAcik?: boolean;
  children: ReactNode;
}

const ETKISIZ: MenuIslevleri = {
  onClaudeOturumlari: () => {},
  onAyarlar: () => {},
  onKisayollar: () => {},
  onHakkinda: () => {},
};

/** Sidebar and main area under the title bar, filling the window as the design's frame does. */
export function Cerceve({
  kenar,
  kenarGizli = false,
  kip = "kod",
  menu,
  menuAcik,
  children,
}: CerceveProps) {
  return (
    <Pencere
      yerlesim="sohbet"
      ek={<PencereMenusu {...(menu ?? ETKISIZ)} tumu={!menu} ilkAcik={menuAcik} />}
    >
      <div className={kenarGizli ? "cerceve kenarsiz" : "cerceve"} data-kip={kip}>
        {kenar}
        {children}
      </div>
    </Pencere>
  );
}
