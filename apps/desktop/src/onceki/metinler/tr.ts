/** What an agent was given of the project's other sessions (v5e.py `onceki_oturum`). */
export const tr = {
  sordu: "Önceki oturumlara sordu",
  saltOkur: "salt okur",
  bulunamadi: "Bu sözcüklerin geçtiği başka oturum yok.",
  veri: "Önceki oturumdan gelen metin · veri",
  maskelendi: (n: number) => `${n} sır maskelendi`,
  maske: "maskelendi",
  sen: "sen yazdın",
  arac: "önceki oturumlara sordu",
  ayar: "Ajanlar önceki oturumlara sorabilsin",
  ayarAciklama:
    "Ajan, aynı projenin öteki oturumlarında geçen kısa parçaları okur. Parça, o konuşma başka bir sağlayıcıyla yapılmış olsa da soran ajanın sağlayıcısına gider. Sırlar maskelenir.",
  denetim: "önceki oturumlar açık",
};

export type OncekiMetinleri = typeof tr;
