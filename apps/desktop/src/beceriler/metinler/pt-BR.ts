import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("pt-BR");
const adet = (sayi: number, tek: string) => `${s(sayi)} ${sayi === 1 ? tek : `${tek}s`}`;
const komut = (sayi: number) => adet(sayi, "comando");
const beceri = (sayi: number) => adet(sayi, "habilidade");

export const ptBR: BeceriMetinleri = {
  kutuphane: "Biblioteca",
  komutlar: "Comandos",
  beceriler: "Habilidades",
  gosterilen: "Tipo mostrado",
  komut: "Comando",
  beceri: "Habilidade",
  kaynak: "Origem",
  kapsam: "Escopo",
  kullanici: "Usuário",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "Buscar comandos e habilidades",
  araIpucu: "Nome, descrição ou caminho",

  tarama: "Varredura da biblioteca",
  saltOkur: "A varredura só lê; não altera nenhum arquivo.",
  sonTarama: (zaman) => `Última varredura: ${zaman}`,
  yenidenTara: "Varrer de novo",
  bakiliyor: "Olhando as pastas…",
  projeler: "As pastas de projeto são as dos projetos com conversa no Phoenix.",
  yalnizcaYerel:
    "Comandos e habilidades vêm apenas de arquivos deste computador. Não há download nem loja.",
  kisaltildi: "A lista foi encurtada: as pastas têm mais arquivos do que o Phoenix olha.",
  bos: "Nenhum comando ou habilidade encontrado",
  bosAciklama:
    "O Claude Code, o Codex e o Gemini leem das próprias pastas: .claude/commands, .claude/skills, .codex/skills, .gemini/config/skills e, em um projeto, .agents/skills. Coloque um arquivo lá e ele aparece aqui.",
  komutYok: "Nenhum comando.",
  beceriYok: "Nenhuma habilidade.",
  sonucYok: (aranan) => `Nada corresponde a “${aranan}”.`,

  sorun: {
    link: "Um link para outro lugar; o Phoenix não segue links.",
    too_large: "Grande demais para abrir aqui.",
    not_text: "Não pode ser lido como texto.",
    unreadable: "Não pode ser lido. Talvez você não tenha permissão para este arquivo.",
    gone: "Não está mais lá. Faça a varredura de novo.",
    read_only: "Marcado como somente leitura; não pode ser alterado.",
    unwritable: "Não foi possível gravar ou guardar o texto antigo; o arquivo não foi alterado.",
  },
  taranamadi: "Não foi possível ler as pastas",
  acilamadi: "Não foi possível abrir o arquivo",
  farkAlinamadi: "Não foi possível mostrar a diferença",
  kaydedilemedi: "Não foi salvo",

  yerelDosya: "somente arquivo local",
  metni: (ad) => `Texto de ${ad}`,
  farkiGor: "Ver a diferença",
  fark: "Diferença antes de salvar",
  farkEksik: (sayi) =>
    `${adet(sayi, "linha")} da diferença ${sayi === 1 ? "não é mostrada" : "não são mostradas"}.`,
  sirVar: (satir) =>
    `A linha ${s(satir)} tem algo parecido com uma chave ou senha. Os agentes leem este arquivo; se não precisa estar ali, remova antes de salvar.`,
  kaydet: "Salvar",
  iptal: "Cancelar",
  kaydedilmedi: "Há alterações não salvas.",
  birak: "Descartar alterações",
  duzenlemeyeDon: "Continuar editando",
  kaydedildi: "Salvo. O texto antigo está guardado aqui:",
  degisti: "O arquivo mudou no disco nesse meio-tempo",
  degistiNeden: "Nada foi salvo; o texto que você escreveu continua aqui.",
  yeniHaliyleKarsilastir: "Comparar com a nova versão",
};
