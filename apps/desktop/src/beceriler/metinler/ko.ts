import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("ko");
const komut = (sayi: number) => `명령 ${s(sayi)}개`;
const beceri = (sayi: number) => `스킬 ${s(sayi)}개`;

export const ko: BeceriMetinleri = {
  kutuphane: "라이브러리",
  komutlar: "명령",
  beceriler: "스킬",
  gosterilen: "표시할 종류",
  komut: "명령",
  beceri: "스킬",
  kaynak: "출처",
  kapsam: "범위",
  kullanici: "사용자",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "명령과 스킬 검색",
  araIpucu: "이름, 설명 또는 경로",

  tarama: "라이브러리 확인",
  saltOkur: "확인은 읽기만 하며 어떤 파일도 바꾸지 않습니다.",
  sonTarama: (zaman) => `마지막 확인: ${zaman}`,
  yenidenTara: "다시 확인",
  bakiliyor: "폴더를 확인하는 중…",
  projeler: "프로젝트 폴더는 Phoenix에 대화가 있는 프로젝트의 폴더입니다.",
  yalnizcaYerel: "명령과 스킬은 이 컴퓨터의 파일에서만 가져옵니다. 다운로드도 마켓도 없습니다.",
  kisaltildi: "목록이 줄었습니다. 폴더에 Phoenix가 확인하는 것보다 많은 파일이 있습니다.",
  bos: "명령이나 스킬을 찾지 못했습니다",
  bosAciklama:
    "Claude Code, Codex, Gemini는 각자의 폴더에서 읽습니다: .claude/commands, .claude/skills, .codex/skills, .gemini/config/skills, 프로젝트에서는 .agents/skills. 그곳에 파일을 두면 여기에 나타납니다.",
  komutYok: "명령이 없습니다.",
  beceriYok: "스킬이 없습니다.",
  sonucYok: (aranan) => `“${aranan}”와 일치하는 항목이 없습니다.`,

  sorun: {
    link: "다른 곳으로 가는 링크입니다. Phoenix는 링크를 따라가지 않습니다.",
    too_large: "여기서 열기에는 너무 큽니다.",
    not_text: "텍스트로 읽을 수 없습니다.",
    unreadable: "읽을 수 없습니다. 이 파일에 대한 권한이 없을 수 있습니다.",
    gone: "더 이상 그 자리에 없습니다. 다시 확인하세요.",
    read_only: "읽기 전용으로 표시되어 바꿀 수 없습니다.",
    unwritable: "쓰지 못했거나 이전 내용을 보관하지 못했습니다. 파일은 바뀌지 않았습니다.",
  },
  taranamadi: "폴더를 읽지 못했습니다",
  acilamadi: "파일을 열지 못했습니다",
  farkAlinamadi: "차이를 표시하지 못했습니다",
  kaydedilemedi: "저장되지 않았습니다",

  yerelDosya: "로컬 파일만",
  metni: (ad) => `${ad}의 텍스트`,
  farkiGor: "차이 보기",
  fark: "저장하기 전 차이",
  farkEksik: (sayi) => `차이 중 ${s(sayi)}줄은 표시되지 않습니다.`,
  sirVar: (satir) =>
    `${s(satir)}번째 줄에 키나 비밀번호처럼 보이는 내용이 있습니다. 에이전트가 이 파일을 읽으니, 꼭 필요하지 않다면 저장하기 전에 지우세요.`,
  kaydet: "저장",
  iptal: "취소",
  kaydedilmedi: "저장하지 않은 변경 사항이 있습니다.",
  birak: "변경 사항 버리기",
  duzenlemeyeDon: "계속 편집",
  kaydedildi: "저장했습니다. 이전 내용은 여기에 있습니다:",
  degisti: "그사이 디스크의 파일이 바뀌었습니다",
  degistiNeden: "아무것도 저장되지 않았습니다. 작성한 텍스트는 그대로 있습니다.",
  yeniHaliyleKarsilastir: "새 버전과 비교",
};
