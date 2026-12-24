import type { ResimMetinleri } from "./tr";

export const ptBR: ResimMetinleri = {
  baslik: "Capturas de tela",
  ayar: "Adicionar capturas às mensagens",
  aciklama:
    "A caixa de texto ganha um botão; a imagem da única janela que você escolher entra na mensagem.",
  uyari:
    "Segredos visíveis na janela podem chegar ao agente. Você vê a imagem antes, nenhum agente a recebe antes do envio e o Phoenix não a guarda.",
  ekle: "Adicionar captura de tela",
  pencereler: "Qual janela?",
  bakiliyor: "Procurando as janelas…",
  pencereYok: "Nenhuma janela aberta pode ser capturada.",
  desteklenmiyor: "Capturas de tela ainda não estão disponíveis neste sistema.",
  alinamadi: "Não foi possível capturar esta janela. Veja se ela está aberta e não minimizada.",
  yerelOlmaz: "Não é possível enviar imagens a modelos locais.",
  buyut: "Ampliar",
  cikar: "Remover",
  onizleme: "A imagem que o agente vai receber",
  kapat: "Fechar",
  gonderilmedi:
    "A imagem não está mais lá e a mensagem não foi enviada. Remova-a e adicione de novo.",
  dolu: "Uma mensagem aceita até 4 imagens.",
  gonderilen: (n) => (n === 1 ? "1 captura de tela" : `${n} capturas de tela`),
};
