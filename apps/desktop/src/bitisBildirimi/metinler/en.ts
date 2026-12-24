import type { BitisMetinleri } from "./tr";

export const en: BitisMetinleri = {
  baslik: "Finish notice",
  ayar: "Tell an address when a run ends",
  aciklama:
    "After each run a small message goes to the address you give, for a service of your own such as phone notifications or home automation.",
  adresYok: "Save an address first.",
  adres: "Address",
  adresAciklama: "Where the message goes. Only https.",
  yer: "https://example.com/phoenix",
  kaydet: "Save",
  degistir: "Change",
  vazgec: "Cancel",
  kaldir: "Remove",
  gonderilen: "What is sent",
  not: "Nothing that was written is sent. Redirects are not followed and addresses of the inner network are refused. The address is kept in the operating system’s keychain and is not shown again.",
  dene: "Send a test",
  degismedi: "The finish notice did not change",
  okunamadi: "The finish notice could not be looked at",
  politika: "The policy turns the finish notice off.",
  sonuclar: {
    delivered: "delivered",
    redirected: "the server sent it on to another address, which was not followed",
    not_found: "the address was not found",
    inner_network: "the address leads into the inner network; nothing was sent",
    unreachable: "no answer came",
    address_lost: "the address could not be read from the keychain; save it again",
  },
  kabulEdilmedi: (kod) => `the server did not accept it (HTTP ${kod})`,
  son: (sonuc, zaman) => `Last message: ${sonuc} · ${zaman}`,
  sorun: {
    locked_by_policy: "This computer’s policy file does not allow it.",
    vault_failed: "The operating system’s keychain did not answer.",
    no_address: "Save an address first.",
    not_https: "The address has to begin with https://.",
    not_understood: "This is no web address, or it holds a character that is not allowed.",
    inner_network:
      "This address belongs to the inner network or to this computer. Only addresses on the internet are taken.",
  },
};
