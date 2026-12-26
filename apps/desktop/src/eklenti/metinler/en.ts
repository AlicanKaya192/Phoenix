import type { EklentiMetinleri } from "./tr";

export const en: EklentiMetinleri = {
  baslik: "Installed plugins",
  ozet: (sayi, acik) => `${sayi} ${sayi === 1 ? "plugin" : "plugins"} · ${acik} on`,
  denetim: (sayi) => (sayi === 0 ? "No plugin is on" : `Plugins on: ${sayi}`),
  okunuyor: "Reading the plugins…",
  okunamadi: "The plugins could not be read.",
  yenidenDene: "Try again",
  olmadi: "Phoenix could not do that. Try again.",
  mcpyeGit: "MCP servers and accounts",
  klasordenKur: "Install from folder",
  bos: "No plugins installed",
  bosAciklama:
    "A plugin is a small program you install from a folder on your computer: it does something when work is done, or gives the agents tools.",
  not: "A plugin is a separate program; its code does not run inside Phoenix. When an agent calls one of its tools, you are asked as usual.",
  kaynak:
    "A plugin is only installed from a folder on this computer; Phoenix downloads none. It comes switched off.",
  dosya: "Plugin file",
  ad: "Name",
  surum: "Version",
  yayimci: "Author",
  dosyaSayisi: "Files",
  dinler: "Listener",
  arac: "Tools",
  yazan: (kim) => `By ${kim}`,
  secenekler: (ad) => `${ad}: options`,
  izinleriDegistir: "Change permissions",
  degerleriGir: "Enter values",
  kaldir: "Remove",
  ajan: {
    ad: "Plugin agent",
    urun: "The plugins' agents",
    baslik: "Agent",
    sormayabilir: "may act unasked",
    aciklama:
      "The agent it brings is somebody else's program: it can change files and run commands without asking. Phoenix asks you only what it asks about, and shows what it does in the chat.",
    kapali:
      "The plugin that brings this chat's agent is off or gone. Switch the plugin on and the chat goes on.",
  },
  istekler: "What it asks for",
  istek: {
    olay: (olaylar) => `Is told: ${olaylar}`,
    okur: "Read what is written in chats",
    yazar: "Write messages into chats",
    arac: "Give the agents tools",
    ajan: "Bring an agent of its own",
    site: (site) => `Internet: ${site}`,
    deger: (ad) => `Value: ${ad}`,
  },
  olaylar: {
    session_started: "a chat started",
    turn_started: "an agent started working",
    waiting_for_you: "it waits for your answer",
    turn_finished: "work is done",
    turn_failed: "work broke off",
    session_ended: "a chat closed",
  },
  izinYok: "not allowed",
  zorlanamaz: "cannot be enforced",
  zorlanamazAciklama:
    "A line marked “cannot be enforced” is only the plugin's own word; Phoenix cannot control where the program goes on the internet.",
  durum: {
    off: "off",
    ready: "on",
    running: "running",
    ended: "ended",
    not_started: "not started",
    wrote_too_often: "stopped",
    changed: "file changed",
  },
  durumAciklama: {
    ended: (kod) =>
      kod === null
        ? "The program closed by itself."
        : `The program closed by itself (code ${kod}).`,
    not_started:
      "The program could not be started. A program it needs may not be installed on this computer.",
    wrote_too_often: "It was stopped because it wrote more than 60 messages in an hour.",
    changed: (dosya) =>
      `The file “${dosya}” has changed since it was installed. If you trust it, install it again from its folder.`,
  },
  yenidenBaslat: "Start again",
  kur: {
    baslik: "Install a plugin from a folder",
    klasor: "Folder",
    sec: "Choose folder",
    baska: "Another folder",
    okunuyor: "Reading the folder…",
    yerine: (eski) =>
      `It takes the place of version ${eski}; you are asked for its permissions again.`,
    kapaliGelir: "It comes switched off; you choose what it may do when you switch it on.",
    kur: "Install",
  },
  ac: {
    baslik: (ad) => `Switch on ${ad}`,
    risk: "This program runs with your rights on your computer: it can read your files and go on the internet. Do not switch it on if you do not trust its author.",
    izinler: "What it may do",
    okur: "Read what is written in chats",
    okurAciklama: "It sees your messages and the agents' answers in every chat.",
    yazar: "Write messages into chats",
    yazarAciklama:
      "A message it writes sets the agent to work and begins with the plugin's name. The agent works under your permission settings.",
    ac: "Switch on",
    kaydet: "Save",
  },
  deger: {
    baslik: (ad) => `${ad}: values`,
    aciklama: "They are kept in the system keychain and given to this plugin only.",
    kayitli: "saved",
    yok: "not entered",
    kaydet: "Save",
  },
  kaldirma: {
    baslik: (ad) => `Remove ${ad}?`,
    ne: "Its copy in Phoenix, its permissions and its saved values are deleted. The folder you installed it from is not touched.",
    kaldir: "Remove",
  },
  ret: {
    unknown: "This plugin is no longer in the list.",
    folder_unreadable: "The folder could not be read.",
    no_plugin_file:
      "There is no phoenix-eklenti.json file in this folder; it is not a Phoenix plugin.",
    made_for_newer: "This plugin is written for a newer Phoenix.",
    id_invalid:
      "The plugin's id does not fit: it may have letters, digits, - and _, and cannot begin with “phoenix”.",
    name_taken: "You have an MCP server of the same name. Rename that one first.",
    asks_nothing: "This plugin does nothing: it has no listener, no tools and no agent.",
    too_large: "The folder is too large: at most 500 MB and 20,000 files can be installed.",
    secret_in_text:
      "There is a password or key in plain sight in the plugin file. Its author should move it to the “secrets” list.",
    not_what_was_seen: "The folder has changed since you looked. Look again.",
    vault_failed: "The system keychain did not take the value.",
    copy_failed: "The files could not be copied. Check that there is room on the disk.",
  },
  retAyrinti: {
    file_not_understood: (neden) => `The plugin file was not understood: ${neden}`,
    command_invalid: (komut) => `The program it runs was not found: ${komut}`,
    value_name_invalid: (ad) => `The value does not fit: ${ad}`,
    link_inside: (dosya) =>
      `The folder has a link inside that leads elsewhere: ${dosya}. Such a folder is not installed.`,
    changed: (dosya) =>
      `The file “${dosya}” has changed since it was installed. Install it again from its folder.`,
    value_missing: (ad) => `Enter the value ${ad} first.`,
  },
};
