import type { YedekMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("en");
const adet = (sayi: number, tek: string, cok: string) => `${s(sayi)} ${sayi === 1 ? tek : cok}`;

export const en: YedekMetinleri = {
  goruntuler: "Snapshots",
  sonYedek: (zaman) => `Last backup: ${zaman}`,
  yedekYok: "No backup yet",
  toplam: (sayi, boyut) => `${adet(sayi, "backup", "backups")}, ${boyut}`,
  oturum: (sayi) => adet(sayi, "session", "sessions"),
  simdiYedekle: "Back up now",
  yedekleniyor: "Backing up…",
  bakiliyor: "Looking at the backups…",
  yenidenDene: "Try again",
  bos: "Choose a folder and press “Back up now”; the backups will show here.",
  temiz: "clean",
  taramaTemiz: "Secret scan clean",
  yazilmadi: "not written",
  yazilmadiNeden: (yer) => `Not written · secret scan: found in ${adet(yer, "place", "places")}`,
  acilmiyor: "won't open",
  oncekiDurum: "The state before a restore",
  bulguyuGor: "See what was found",
  geriYukle: "Restore",

  hedefGrubu: "Backup destination",
  hedef: "Destination",
  yerelKlasor: "Local folder",
  sectiginDepo: "A repository you choose",
  klasor: "Folder",
  klasorAciklama: "Backups are written only here. Phoenix never deletes old ones.",
  klasorYok: "Not chosen. Nothing is written until you choose a folder.",
  klasorSec: "Choose folder",
  klasoruDegistir: (yol) => `Change folder: ${yol}`,
  uzakGonder: "Send to a remote repository",
  uzakAciklama: "The backup is also sent to the remote repository you choose.",
  uzakUyari: "When on, the encrypted backup leaves this computer every time one is made.",

  koruma: "Protection",
  herZaman: "always on",
  sirTaramasi: "Secret scan",
  sirAciklama:
    "A backup with a secret in it is not written; you see where it was found, not what it says.",
  sifreleme: "Encryption",
  sifrelemeAciklama: "The key stays in this computer's key store and is not in the backup.",
  baskaBilgisayar: "Restoring on another computer",
  baskaAciklama:
    "Export the key and keep it apart from the backup. Restoring asks for the backup folder and this key.",
  anahtarAktar: "Export key",
  aktarildi: (zaman) => `Last exported: ${zaman}.`,

  icerik: "What is in a backup",
  girenler: "Included",
  girenListesi: [
    "The record of every session",
    "Settings and permission rules",
    "Your agents and the rules you wrote",
  ],
  girmeyenler: "Not included",
  girmeyenListesi: [
    "Values in the key store and the CLIs' sign-in files",
    "Project files and checkpoints",
    "Vault notes: they are in their own folder; back that up separately",
    "Language, appearance and shortcut choices, the background picture and the ringtone",
  ],

  yer: {
    missing:
      "The folder is not there. If it is on a USB stick, plug it in, or choose another folder.",
    phoenix_data:
      "This is Phoenix's own folder. If the record breaks, the backup goes with it; choose another place.",
    git_folder: "Backups are not written inside a project's .git folder. Choose another folder.",
    vault: "This is inside the vault, which holds only notes. Choose another folder.",
    holds_key:
      "There is an exported key in this folder. The backups and the key should not be in one place.",
    holds_backups: "There are backups in this folder. The key is not written beside them.",
    project: "Agents work in this project and could read the key. Choose another folder.",
    unwritable: "The folder could not be written to. It may be full or read-only.",
  },
  sorun: {
    gone: "The backup or its folder is no longer there.",
    other_key:
      "The key that was tried does not open this backup. It was made with another key, or the file has changed.",
    not_a_key_file: "The file you chose is not a Phoenix key.",
    newer: "It was made by a newer Phoenix. Update Phoenix first.",
    damaged: "The file is damaged or was changed afterwards. It will not be restored.",
  },
  parca: {
    permissions: "Permission settings",
    kept_answers: "Saved permissions",
    agent_limits: "Agents working at once",
    agents: "Agents",
    guidelines: "Rules",
    workspace: "Session settings",
    local_models: "Local models",
    model_routing: "Model routing rules",
    mcp_servers: "MCP servers",
    vault: "Vault settings",
    session_list: "Session list",
    task_boards: "Task board cards",
    other: "Other settings",
  },
  kapanan: {
    shell_commands: () => "Running shell commands without asking",
    file_changes: () => "Changing files without asking",
    codex: () => "Codex's loosened permissions",
    allow_rules: (sayi) => adet(sayi, "command rule that allows", "command rules that allow"),
    keeping_answers: () => "Saving rules from the permission card",
    kept_answers: (sayi) => adet(sayi, "saved permission", "saved permissions"),
    agent_permissions: (sayi) =>
      `Wider permissions than today's for ${adet(sayi, "agent", "agents")}`,
    vault_for_agents: () => "The vault being open to agents",
    moving_chats: () => "Moving a chat to another provider",
    local_models: () => "Looking for and using local models",
    model_routing: () => "Letting rules pick the model",
    mcp_servers: (sayi) => adet(sayi, "MCP server that was on", "MCP servers that were on"),
    unknown: (sayi) => `${adet(sayi, "setting", "settings")} this version does not know`,
  },

  geriYukleBaslik: (zaman) => `Restore · ${zaman}`,
  once: "First",
  yedekAlinir: "What is here now is backed up",
  silinmez: "No file is deleted",
  degisecekler: "What changes",
  eklenir: (sayi) => `${adet(sayi, "session is", "sessions are")} added`,
  cikar: (sayi) =>
    `${adet(sayi, "session leaves", "sessions leave")} the list and stay in the backup made first`,
  oturumlar: "Sessions",
  degisir: "changes",
  degismez: "The sessions and the settings stay the same.",
  kapaliGelecekler: "Comes back off · does nothing until you turn it on again",
  kapali: "off",
  yedekBilgisi: (surum, oturumlar) => `Made with Phoenix ${surum}, ${oturumlar}`,
  yedegeBakiliyor: "Checking the whole backup…",
  yenidenBaslar: "Phoenix restarts and opens as it was in the backup.",
  geriYukleniyor: "Preparing…",
  anahtarGerek:
    "This backup was made with another key. Choose the key file you exported on that computer.",
  anahtarSec: "Choose key file",
  mesgul: "An agent is working. Try again when it has finished or you have stopped it.",
  degisti:
    "The backup or the settings have changed meanwhile. Look at what changes now and confirm again.",
  saklanamadi: "What is here now could not be backed up, so nothing was restored.",
  iptal: "Cancel",
  kapat: "Close",

  hazir: "The restore is ready",
  hazirAciklama:
    "It takes effect when Phoenix restarts. What is written until then is not in the restored record.",
  yenidenBaslat: "Restart",
  baslatilamadi: "Phoenix could not restart itself. Quit it from the tray icon and open it again.",

  bulguBaslik: "The backup was not written",
  bulguAciklama:
    "The record holds text that looks like a key or a password. You see where below, not what it says.",
  bulgular: "Where it was found",
  olay: (sira) => `event ${s(sira)}`,
  adsiz: "Untitled session",
  ayar: "Setting",
  bulguDaha: (sayi) => `${adet(sayi, "more place", "more places")}`,
  neYapmali: "What you can do",
  gercekse: "If it is a real key, replace it where you got it.",
  gizleAciklama:
    "If you back up with these hidden, dots cover them in the backup. The record in Phoenix does not change.",
  gizleyerek: "Back up with them hidden",
  gizleyerekGeri: "Back up with them hidden and restore",

  anahtarUyari:
    "This file is the key to your backups. Anyone who has it and a backup can read all of your sessions.",
  anahtarNerede: "Keep it apart from the backups, on another stick for example.",
  anahtarBesideDegil: "It is not written into a folder with backups",
  anahtarGosterilmez: "Its value is shown on no screen",
  anahtarYaz: "Choose folder and write",
  anahtarYazildi: (dosya) => `Key written: ${dosya}`,

  okunamadi: "The backups could not be read",
  yedeklenemedi: "No backup was made",
  klasorOlmaz: "This folder cannot be used",
  geriYuklenemedi: "It was not restored",
  anahtarYazilamadi: "The key was not written",
  yazildi: (dosya) => `Backup written: ${dosya}`,
};
