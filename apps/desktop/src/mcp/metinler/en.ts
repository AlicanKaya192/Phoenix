import type { McpMetinleri } from "./tr";

const servers = (n: number) => (n === 1 ? "1 server" : `${n} servers`);
const tools = (n: number) => (n === 1 ? "1 tool" : `${n} tools`);

export const en: McpMetinleri = {
  sunucular: "Servers",
  ozet: (n, acik) => `${servers(n)} · ${acik} on`,
  iceAktar: "Import",
  sunucuEkle: "Add server",
  sutunSunucu: "Server",
  sutunDurum: "Status",
  sutunDeneme: "Last try",
  sutunEylem: "Try, turn on or off",
  onayli: "approved",
  onaysiz: "not approved",
  denenmedi: "not tried",
  denenemez: "cannot be tried",
  cevapYok: (zaman) => `no answer · ${zaman}`,
  aracSayisi: (n, zaman) => `${tools(n)} · ${zaman}`,
  dene: "Try",
  deneAdi: (ad) => `${ad}: try`,
  duzenleAdi: (ad) => `${ad}: edit`,
  degisti: "The command has changed. It will not run until you approve it again.",
  inceleVeOnayla: "Review and approve",
  degerYok: (adlar) => `No value for ${adlar}. It stays off until there is one.`,
  degeriGir: "Enter the value",
  bos: "No servers yet",
  bosAciklama: "Until you add or import one, nothing runs and no settings file is read.",

  hesapBagla: "Connect account",
  hesapBasligi: (ad) => `${ad} account`,
  baglaAdi: (ad) => `Connect your ${ad} account`,
  bagla: "Connect",
  hesapAciklama:
    "The service's own sign-in page opens in your browser. Phoenix never sees your password; the key it gets stays in this computer's keychain and is not told to agents.",
  hesapRiski:
    "What the agent gives to the tools goes to that service, and it may ask for whatever your account can do there. Every tool call goes through the permission rules.",
  baskaHizmet: "MCP address of another service",
  girisBekleniyor: (ad) =>
    `Sign in and allow it on the ${ad} page that opened in your browser. This window then closes by itself.`,
  sayfayiAc: "Open the page again",
  sayfadaDonus: "You can go back to Phoenix and close this tab.",
  hesapBagli: "account connected",
  baglantiyiKes: "Disconnect",
  baglantiyiKesAdi: (ad) => `${ad}: disconnect the account`,
  hesapBitti: "The account is signed out. Agents cannot use it until you connect it again.",
  yenidenBagla: "Connect again",

  neredeDurur: "Where it is written",
  tanimlar: "List of servers",
  tanimlarAciklama: "In Phoenix's encrypted record. The CLIs' own settings files are left alone.",
  sirlar: "Secrets in environment variables",
  sirlarAciklama: "Kept in the system keychain; masked on screen, never in the record.",
  herZamanAcik: "always on",
  not: "Every tool call of a server goes through the permission rules. Agents cannot write to the list; if a command, an argument or a variable name changes, the server needs your approval again.",
  sonrakiOturum: "Changes to the list apply to new sessions; running ones are not affected.",
  kimlereVerilir:
    "Servers that are on are given to Claude, Codex and Gemini sessions. An address that needs a header's value is given to Claude only; the others would have to be told the value itself.",

  duzenleBaslik: (ad) => `Edit ${ad}`,
  ad: "Name",
  ajan: "Agent",
  yalnizcaClaude: "Claude only",
  komutYaDaAdres: "Command or address",
  komutYardimi:
    "No shell reads the command: ~, $ and | are passed as they are. Put an argument with spaces in quotes.",
  degiskenler: "Environment variables",
  basliklar: "Headers",
  degiskenAdi: (sira) => `Name of variable ${sira}`,
  degiskenDegeri: (sira) => `Value of variable ${sira}`,
  kayitliDeger: "stored, type to replace",
  degiskenEkle: "Add variable",
  baslikEkle: "Add header",
  degiskeniCikar: (sira) => `Take out variable ${sira}`,
  degerYardimi: "Values go to the system keychain. Once saved, they are not shown here either.",
  tirnakAcik: "A quote is not closed.",
  onayDusecek:
    "Saving takes the approval back and turns the server off; you will review it again when you turn it on.",
  ekle: "Add",
  kaydet: "Save",
  kaldir: "Remove",
  kaldirOnay: "Remove with its values",
  kaldirAdi: (ad) => `Remove: ${ad}`,
  kaldirBasligi: (ad) => `Remove ${ad}?`,
  kaldirAciklama:
    "Its linked account and the values Phoenix keeps for it are deleted too. Agents can no longer use it; you can add it again.",
  iptal: "Cancel",
  kapat: "Close",

  onayBasligi: (ad) => `Turn ${ad} on?`,
  onayKomut: "While it is on, new sessions run this command on this computer, under your account:",
  onayAdres: "While it is on, new sessions connect to this address:",
  onayRiskKomut:
    "The program can reach your files and the network. Phoenix asks about its tool calls but cannot watch the program itself.",
  onayRiskAdres: "What the agent passes to the tools goes to this address.",
  ortam: "Variables",
  gonderilenBasliklar: "Headers",
  anahtarliktan: "value from the keychain",
  onaylaVeAc: "Approve and turn on",

  deneBasligi: (ad) => `Try ${ad}`,
  deneMetni: "This command will now run on this computer, under your account:",
  deneRiski:
    "While it runs, the server can reach your files and the network. It is stopped once the list of tools is in.",
  calistir: "Run",
  calisiyor: "Running…",
  araclar: tools,
  dahasiVar: "There is more; only the start of the list is shown.",
  aracYok: "The server answered but offers no tools.",
  aracNotu: "The server wrote the names and descriptions.",

  iceAktarBasligi: "Import servers",
  okunuyor: "Reading the files…",
  dosyaYok: "There is no such file.",
  dosyaOkunamadi: "The file could not be read.",
  dosyadaSunucuYok: "No servers in the file.",
  zatenEkli: "already added",
  okunamayanTanim: "It uses a setting Phoenix does not support (such as $NAME, sse or a sign-in).",
  aktarinca: "When you import",
  aktarmaKurallari: [
    "The server comes switched off and not approved",
    "Its full command is shown before it runs",
    "Variable values are copied to the keychain",
    "The source files do not change",
  ],
  aktar: (n) => `Import (${n})`,

  acilamadi: (adlar) => `MCP server not opened: ${adlar}. The session goes on without its tools.`,
  denetim: (n) => (n === 0 ? "No MCP server is on" : `MCP servers on: ${n}`),
  ret: {
    unknown: "This server is no longer in the list.",
    name_invalid:
      "A name has at most 32 characters: English letters, digits, hyphens and single underscores.",
    name_reserved: "This name is reserved. Pick one that does not start with “phoenix”.",
    name_taken: "There is already a server with this name.",
    command_missing: "Enter a command or an address.",
    command_not_absolute:
      "Name the program alone (such as npx) or by its full path. A path relative to the folder could run another program from the project.",
    text_invalid: "The command is too long, or holds a line break or an invisible character.",
    secret_in_text:
      "There seems to be a password or key in the command or address, where anyone could see it. Enter it as a variable instead.",
    address_not_allowed:
      "Only addresses that start with https:// or http://127.0.0.1 can be added, without a user name or password in them.",
    not_what_was_seen: "The server changed while you were looking. Look at it again and retry.",
    vault_failed: "The system keychain did not take or give the value.",
    sign_in_not_offered: "This address offers no sign-in with an account.",
    sign_in_needs_registration:
      "This service only accepts apps that were registered with it beforehand; your account cannot be connected from here.",
    sign_in_unreachable: "The service could not be reached. Check your connection and try again.",
    sign_in_not_safe:
      "What the address says about signing in does not fit together. It was not connected, as that is not safe.",
    sign_in_refused: "The sign-in was not allowed.",
    sign_in_timed_out: "The sign-in was not finished within ten minutes. Try again.",
    sign_in_given_up: "The sign-in was given up.",
  },
  retAdli: {
    variable_invalid: (ad) => `“${ad}” cannot be the name of a variable or header.`,
    variable_repeated: (ad) => `“${ad}” is there twice.`,
    value_invalid: (ad) =>
      `The value of “${ad}” is too long or has a character that cannot be used.`,
    value_missing: (ad) => `“${ad}” has no value. The server does not open without it.`,
  },
  deneme: {
    program_not_found: "Program not found. Check that it is installed and spelled right.",
    argument_not_safe: (parametre) =>
      `This program is a Windows script (.cmd or .bat), and the argument “${parametre}” cannot be passed to it safely. It was not run.`,
    not_started: "The server could not be started.",
    ended: (kod) =>
      kod === null
        ? "The server closed without answering."
        : `The server closed without answering (exit code ${kod}).`,
    timed_out: "The server did not answer within a minute and was stopped.",
    too_much_output: "The server wrote too much and was stopped.",
    not_understood: "The answer is not one of an MCP server.",
    address_not_tried: "Servers at an address cannot be tried from here.",
  },
};
