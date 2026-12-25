import type { KolMetinleri } from "./tr";

export const ptBR: KolMetinleri = {
  ac: "Abrir a thread",
  kapat: "Fechar a thread",
  durdur: "Parar a thread",
  gorev: "O trabalho que o chat passou",
  cevapGeldi: (b) => `“${b}” respondeu`,
  surenler: (n) => (n === 1 ? "1 thread trabalhando" : `${n} threads trabalhando`),
  hepsi: "As threads deste chat",
  panel: (b) => `Thread: ${b}`,
  yaz: "Escrever nesta thread",
  gonder: "Enviar",
  gitmedi: "A mensagem não chegou à thread. Tente de novo.",
  arac: { basladi: "Iniciou uma thread", bakti: "Consultou as threads" },
  haller: {
    calisiyor: "Trabalhando",
    onay: "Aguardando permissão",
    sira: "Aguardando vaga",
    askida: "Suspensa",
    bitti: "Concluída",
    hata: "Com erro",
    durduruldu: "Parada",
  },
};
