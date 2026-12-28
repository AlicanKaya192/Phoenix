import type { BilgisayarMetinleri } from "./tr";

export const en: BilgisayarMetinleri = {
  baslik: "Using the computer",
  ayar: "Let agents work in other programs",
  aciklama:
    "Claude, Codex and Gemini see the window of a program you allow, click and type in it. In open chats it begins with your next message; with Codex, only in new chats.",
  kipler: {
    off: "Off",
    ask_every_action: "Ask for every action",
    ask_risky_only: "Ask only when risky",
  },
  sinirlar: [
    "Which program is asked for in each chat.",
    "Phoenix, terminals, system settings and password managers stay closed until you open them below.",
    "Agents cannot type into a password field until you open that below. They do not see what stands there either: it is covered in the picture. Phoenix knows the field by what the program says of it.",
    "Buttons that seem to send, delete or buy are asked about first. Phoenix knows a button by the name its program gives; a misleading name goes unnoticed.",
    "The picture of the window goes to the agent's model; the agent's program may keep it in its own record.",
    "Ctrl+Alt+Esc closes them all at once, whichever program you are in.",
  ],
  acik: (ajan) => `${ajan} can work in other programs`,
  gosterir: (ajan) => `${ajan} can show you on the screen, but not act`,
  kapat: "Stop",
  kart: {
    guide: (ajan, uygulama) => `${ajan} wants to show you the way in ${uygulama}`,
    open: (ajan, uygulama) => `${ajan} wants to use ${uygulama}`,
    click: (ajan, uygulama) => `${ajan} wants to click in ${uygulama}`,
    drag: (ajan, uygulama) => `${ajan} wants to drag or draw in ${uygulama}`,
    type: (ajan, uygulama) => `${ajan} wants to type in ${uygulama}`,
    press: (ajan, uygulama) => `${ajan} wants to press keys in ${uygulama}`,
  },
  riskli: "May be risky",
  rehberNotu:
    "If you say yes, this chat sees that window and puts marks on your screen. It cannot click or type.",
  acmaNotu:
    "If you say yes, this chat sees that program’s window with everything shown in it. You can stop it at any time.",
  yazilacak: "What will be typed",
  programinAdi: "Name given by the program:",
  adYok: "The program gives no name for this place.",
  adimlar: {
    guide: "asked to show the way",
    point: "pointed",
    apps: "looked at the programs",
    open: "asked for a program",
    look: "looked at the window",
    click: "clicked",
    drag: "dragged",
    type: "typed",
    press: "pressed keys",
    scroll: "scrolled",
  },
};
