import type { FarkMetinleri } from "./tr";

export const ptBR: FarkMetinleri = {
  degisiklikler: "Alterações",
  sohbeteDon: "Voltar à conversa",
  farkiAc: "Abrir o diff",
  toplam: (dosya, satir) => `${dosya} ${dosya === 1 ? "arquivo" : "arquivos"} · ${satir}`,
  tur: { added: "novo", modified: "alterado", removed: "excluído", renamed: "movido" },
  okunuyor: "Lendo as alterações…",
  depoYok: "Esta pasta não é um repositório git; não dá para mostrar as alterações.",
  okunamadi: "Não foi possível ler as alterações. O git está instalado e a pasta ainda existe?",
  degisiklikYok: "Nenhum arquivo mudou desde o último commit.",
  gizli: "Este arquivo pode conter chaves ou senhas; o conteúdo não é mostrado.",
  ikili: "Arquivo binário; não tem linhas.",
  satirYok: "O conteúdo não mudou.",
  kisaltildi: "O diff é muito longo; parte dele não é mostrada.",
  satiraYorum: (no, silinmis) =>
    silinmis ? `Comentar a linha excluída ${no}` : `Comentar a linha ${no}`,
  satiraYaz: "Comentar esta linha",
  vazgec: "Cancelar",
  ekle: "Adicionar comentário",
  sen: "Você",
  duzenle: "Editar",
  sil: "Excluir",
  yorumSayisi: (sayi) =>
    sayi === 0 ? "Nenhum comentário" : sayi === 1 ? "1 comentário" : `${sayi} comentários`,
  yalnizcaYorumlar:
    "Só os seus comentários vão para o agente; o conteúdo do diff continua sendo dado.",
  gonder: (ajan) => `Enviar os comentários ao ${ajan}`,
  gonderilemedi: "Não foi possível enviar os comentários; eles continuam aqui.",
  mesajBasligi: "Comentário do usuário (em linhas alteradas):",
  mesajSatiri: (dosya, no, silinmis) =>
    silinmis ? `${dosya}, linha excluída ${no}:` : `${dosya}, linha ${no}:`,
};
