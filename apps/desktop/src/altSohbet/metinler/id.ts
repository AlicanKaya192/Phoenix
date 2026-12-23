import type { AltSohbetMetinleri } from "./tr";

export const id: AltSohbetMetinleri = {
  ac: "Buka subobrolan",
  goster: "Tampilkan subobrolan",
  gizle: "Sembunyikan subobrolan",
  altinda: (baslik: string) => `Subobrolan: dibuka di bawah “${baslik}”`,
  vazgec: "Bukan sebagai subobrolan",
};
