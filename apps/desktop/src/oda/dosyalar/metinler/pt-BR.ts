import type { DosyaMetinleri } from "./tr";

export const ptBR: DosyaMetinleri = {
  dosyalar: "Arquivos",
  degisenDosyalar: "Arquivos alterados",
  dosyaSayisi: (n) => (n === 1 ? "1 arquivo" : `${n} arquivos`),
  degisiklikSayisi: (n) => (n === 1 ? "1 alteração" : `${n} alterações`),
  degisti: "alterado",
  turler: {
    added: "adicionado",
    modified: "modificado",
    removed: "excluído",
    renamed: "renomeado ou movido",
  },
  gizliNotu: "O conteúdo de arquivos secretos não é mostrado.",
  ilkDosyalar: (gosterilen, hepsi) => `Mostrando os primeiros ${gosterilen} de ${hepsi} arquivos.`,
  dalsiz: "fora de qualquer branch",
  ileride: (n) => `${n} à frente`,
  geride: (n) => `${n} atrás`,
  commitOnde: (n) => (n === 1 ? "1 commit à frente" : `${n} commits à frente`),
  worktreeSayisi: (n) => (n === 1 ? "1 worktree" : `${n} worktrees`),
  worktreeAdedi: (n) => `worktree: ${n}`,
  okunuyor: "Lendo os arquivos alterados…",
  projeYok: "Escolha primeiro uma pasta de projeto para ver os arquivos alterados.",
  depoDegil:
    "Esta pasta não é um repositório git. Só é possível mostrar arquivos alterados de repositórios git.",
  okunamadi:
    "Não foi possível ler os arquivos alterados. O Phoenix tenta de novo em alguns segundos.",
  eskiOlabilir: "A última leitura falhou; o que aparece pode estar desatualizado.",
  degisiklikYok: "Nenhum arquivo mudou desde o último commit.",
  daldanBeriYok: (dal) => `Nenhum arquivo mudou desde a separação de ${dal}.`,
  dosyaSec: "Escolha um arquivo para ver a diferença e o histórico.",
  farkOkunuyor: "Lendo a diferença…",
  farkOkunamadi: "Não foi possível ler a diferença. O Phoenix tenta de novo em alguns segundos.",
  artikDegismemis: "Este arquivo não tem mais alterações.",
  ikili: "Este arquivo não é texto; não dá para comparar linha por linha.",
  uzun: "A diferença é muito longa; só uma parte é mostrada.",
  satirYok: "Não há linhas alteradas para mostrar.",
  eskiYeri: (yol) => `Local anterior: ${yol}`,
  gecmis: "Histórico do arquivo",
  gecmisYok:
    "Nenhum agente foi visto abrindo ou editando este arquivo. Alterações feitas por comandos não aparecem aqui.",
  worktreeler: "Worktrees",
  acikOturum: (n) => (n === 1 ? "1 sessão aberta" : `${n} sessões abertas`),
  dal: "Branch",
  ajan: "Agente",
  yol: "Caminho",
  durum: "Estado",
  projeKlasoru: "Pasta do projeto",
  oturumAcik: "sessão aberta",
  oturumYok: "sem sessão aberta",
  kaldir: "Remover",
  worktreeKaldir: (ad) => `Remover: ${ad}`,
  sandboxDegil: "Um worktree não é uma sandbox.",
  kaldirilsinMi: "Remover este worktree?",
  kapat: "Fechar",
  dalKalir: { once: "O branch", sonra: "continua no lugar" },
  dalYok: "Este worktree não está em nenhum branch",
  kaydedilmemis: (n) =>
    n === 1
      ? "1 alteração não salva: antes é criado um ponto de controle"
      : `${n} alterações não salvas: antes é criado um ponto de controle`,
  kaydedilmemisBilinmiyor:
    "Não foi possível contar as alterações não salvas; se houver, antes é criado um ponto de controle",
  acikKaldirilamaz: "Um worktree com sessão aberta não pode ser removido.",
  iptal: "Cancelar",
  kaldiriliyor: "Removendo…",
  engeller: {
    in_use: "Não removido: há uma sessão aberta nele. Pare a sessão primeiro.",
    unsaved_files:
      "Não removido: arquivos que não estão em nenhum ponto de controle seriam perdidos. Mova-os antes para outro lugar:",
    linked_folders:
      "Não removido: ele tem links para outras pastas, cujo conteúdo também poderia ser excluído. Remova antes estes links:",
    loose_commits:
      "Não removido: commits que não estão em nenhum branch seriam perdidos. Coloque-os antes em um branch.",
  },
  kaldirilamadi: (neden) => `Não foi possível remover o worktree: ${neden}`,
  dahaVar: (n) => `e mais ${n}`,
  ciGecti: "CI aprovada",
  farkiAc: "Abrir diferença",
};
