import type { DikteMetinleri } from "./tr";

export const ko: DikteMetinleri = {
  sesleYaz: "음성으로 입력",
  dil: "받아쓰기 언어",
  dilAciklama: "메시지 입력란의 마이크에 말하는 언어입니다.",
  aciliyor: "마이크를 여는 중…",
  ilkYazi: "듣고 있습니다. 첫 글자가 나오기까지 몇 초 걸릴 수 있으니 계속 말씀하세요.",
  dinliyor: "듣고 있습니다. 잠시 멈출 때마다 입력됩니다. 끝내려면 Esc나 마이크를 누르세요.",
  bitiyor: "마지막 말을 입력하는 중…",
  dosyaYok: (boyut) =>
    `음성으로 입력하려면 먼저 듣기 모델을 받아야 합니다: ${boyut}, 한 번만, huggingface.co에서. 목소리는 이 컴퓨터에서 글자로 바뀌며 저장되지 않습니다.`,
  sorun: {
    no_microphone: "마이크를 찾을 수 없습니다. 연결한 뒤 다시 시도하세요.",
    gone: "듣기가 예기치 않게 멈췄습니다. 입력된 글은 그대로 있으며 다시 시작할 수 있습니다.",
    baslamadi: "듣기를 시작하지 못했습니다. 다시 시도하세요.",
  },
};
