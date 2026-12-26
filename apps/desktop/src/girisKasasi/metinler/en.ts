import type { KasaMetinleri } from "./tr";

export const en: KasaMetinleri = {
  baslik: "Autofill vault",
  aciklama:
    "The agent fills in sign-in forms in its own browser once you say yes. It doesn't see your user name or password.",
  tarayiciKapali: "The agent browser is off. The vault works only while it is on.",
  kayitlar: "Logins",
  kayitYok: "No logins yet.",
  kapaliyken: "You can't add a login while the vault is off.",
  kayitEkle: "Add login",
  ad: "Name of the login",
  adNotu: "The agent sees this name.",
  site: "Site",
  kullanici: "User name",
  parola: "Password",
  kullaniciAdi: "user name",
  parolasi: "password",
  kaydet: "Save",
  vazgec: "Cancel",
  kaldir: "Remove",
  yerelNot:
    "The agent may have written a site on this computer itself. Don't use a password there that you use elsewhere.",
  sonDoldurmalar: "Recent fills",
  yersiz: "unknown address",
  korumalar: "Protections",
  okunamadi: "The autofill vault couldn't be read",
  degismedi: "The autofill vault didn't change",
  kaydiKaldir: (ad: string) => `${ad}: remove`,
  silme: {
    baslik: "Remove login",
    metin: (ad: string) =>
      `The user name and password of ${ad} are deleted from this computer. This can't be undone.`,
  },
  sonuclar: {
    filled: "filled in, you agreed",
    no_login: "not filled in: no login for this site",
    sent_elsewhere: "not filled in: the form is sent to another site",
  },
  koruma: [
    {
      ad: "The values stay in this computer's password store",
      aciklama: "They aren't written to Phoenix's own files or backups.",
    },
    {
      ad: "The agent doesn't see the values",
      aciklama: "They are hidden in the page text, the chat record and screenshots.",
    },
    { ad: "You are asked every time", aciklama: "Your yes counts for that one time only." },
    {
      ad: "Never filled in on another site",
      aciklama:
        "Nothing is filled in when the page, or the address the form is sent to, isn't the site you saved.",
    },
  ],
  uyari: {
    baslik: "Turn on the autofill vault",
    risk: "The agent doesn't see the values, but the site you fill in gets them. A mistyped site name gives your password to that site.",
    ac: "Turn on",
  },
  redler: {
    off: "Turn the vault on first.",
    bad_name: "Give the login a name of up to 60 letters.",
    same_name: "This site already has a login with that name.",
    bad_place: "Enter a site name, such as example.com or localhost:5173.",
    no_value: "Enter a user name or a password.",
    bad_value: "This value is too long or has a character that can't go in a form.",
    too_many: "The vault is full. Remove a login first.",
    vault_failed: "This computer's password store didn't respond. Try again.",
  },
  kart: {
    kayit: "Login",
    sayfa: "Page",
    gonderim: "Sent to",
    alanlar: "Fields",
    eslesiyor: "matches",
    sayfaninKendisi: "the page itself sends it",
    not: "The agent doesn't see the values. The form is only filled in, not sent.",
  },
};
