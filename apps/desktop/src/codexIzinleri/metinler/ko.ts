import type { CodexIzinMetinleri } from "./tr";

export const ko: CodexIzinMetinleri = {
  grupNotu: "Codex가 묻지 않는 작업은 Phoenix가 검사할 수 없습니다",
  neZamanSorsun: "Codex가 묻는 시점",
  nereyeYazabilsin: "Codex가 쓸 수 있는 위치",
  onay: {
    every_action: {
      ad: "작업마다 묻기",
      aciklama: "명령을 실행하거나 파일을 바꾸기 전에 묻습니다.",
    },
    when_needed: {
      ad: "필요할 때 묻기",
      aciklama: "언제 물을지 Codex가 정하며, 묻지 않는 작업도 있습니다.",
    },
    never: { ad: "묻지 않기", aciklama: "어떤 작업도 묻지 않으며 Phoenix도 검사할 수 없습니다." },
  },
  yazma: {
    read_only: { ad: "읽기만 하기", aciklama: "파일을 읽기만 하고 바꿀 수 없습니다." },
    project_folder: { ad: "프로젝트 폴더에 쓰기", aciklama: "선택한 프로젝트의 폴더만 바꿉니다." },
    everywhere: {
      ad: "어디에나 쓰기",
      aciklama: "이 컴퓨터에서 내가 접근할 수 있는 모든 폴더를 바꿀 수 있습니다.",
    },
  },
  varsayilan: "기본값",
  varsayilanaDon: "기본값으로 되돌리기",
  kabukNotu: (secenek) => `Codex는 예외입니다. 아래에서 "${secenek}"이(가) 선택되어 있습니다.`,
  uyariSatiri: "완화 경고",
  uyariSatiriAciklama: (secenek) =>
    `"${secenek}"에 대해 꺼져 있습니다. 켜면 이 옵션으로 바꿀 때 다시 표시됩니다.`,
  uyariyiAc: "경고 다시 켜기",
  gevsetme: {
    when_needed: {
      baslik: "Codex가 덜 묻게 할까요?",
      ne: "이 설정에서는 어떤 작업을 물을지 Codex가 스스로 정합니다.",
      risk: "Phoenix의 시험에서 이 설정일 때 일부 명령과 파일 변경이 승인 카드를 거치지 않고 실행되었습니다. 묻지 않는 작업은 Phoenix가 검사할 수 없어 금지 규칙과 파괴적 명령 경고도 적용되지 않습니다.",
    },
    never: {
      baslik: "Codex가 전혀 묻지 않게 할까요?",
      ne: "Codex가 묻지 않고 명령을 실행하고 파일을 바꿉니다.",
      risk: "어떤 작업도 승인 카드에 나오지 않고 Phoenix는 아무것도 검사할 수 없습니다. 금지 규칙과 파괴적 명령 경고도 적용되지 않습니다. 잘못된 명령은 실행된 뒤에야 볼 수 있습니다.",
    },
    everywhere: {
      baslik: "Codex가 어디에나 쓰게 할까요?",
      ne: "Codex가 프로젝트 폴더 밖의 파일도 바꿀 수 있습니다.",
      risk: "문서, 설정 파일, 다른 프로젝트도 포함됩니다. 프로젝트 밖의 변경은 프로젝트의 Git 기록으로 되돌릴 수 없습니다.",
    },
  },
  degismeyenler: "바뀌지 않는 것",
  sorulanOnaydanGecer: "Codex가 묻는 작업은 여전히 내 승인을 거칩니다",
  yazmaYeriDegismez: "Codex가 쓸 수 있는 위치는 바뀌지 않습니다",
  komutlarGorunur: "실행된 명령은 여전히 대화에 표시됩니다",
  sormaZamaniDegismez: "Codex가 묻는 시점은 바뀌지 않습니다",
  geriDonebilirsin: (secenek) => `언제든 기본값으로 돌아갈 수 있습니다: "${secenek}"`,
  birDahaGosterme: "이 경고 다시 보지 않기",
  birDahaGostermeAciklama: "이 옵션에만 적용됩니다. 보안 페이지에서 다시 켤 수 있습니다.",
  iptal: "취소",
  yineDeDegistir: "그래도 변경",
  kapat: "닫기",
};
