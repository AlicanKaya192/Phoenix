import jsQR from "jsqr";
import { type RefObject, useEffect, useState } from "react";

/** A code is looked for this often; each look costs a phone some milliseconds. */
const ARA_MS = 200;
/** Wide enough for the code, and small enough to be looked through in time. */
const EN = 480;

/** Shows the back camera in `video` and gives the first code it sees. `true` where it cannot. */
export function useKamera(video: RefObject<HTMLVideoElement | null>, onKod: (kod: string) => void) {
  const [yok, setYok] = useState(false);
  useEffect(() => {
    let akis: MediaStream | undefined;
    let gecerli = true;
    const tuval = document.createElement("canvas");
    const cizim = tuval.getContext("2d", { willReadFrequently: true });
    const bak = () => {
      const goruntu = video.current;
      if (!goruntu?.videoWidth || !cizim) {
        return;
      }
      tuval.width = EN;
      tuval.height = Math.round((EN * goruntu.videoHeight) / goruntu.videoWidth);
      cizim.drawImage(goruntu, 0, 0, tuval.width, tuval.height);
      const { data, width, height } = cizim.getImageData(0, 0, tuval.width, tuval.height);
      const kod = jsQR(data, width, height, { inversionAttempts: "dontInvert" });
      if (kod?.data) {
        clearInterval(saat);
        onKod(kod.data);
      }
    };
    const saat = setInterval(bak, ARA_MS);
    const ac = async () => {
      akis = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (!gecerli) {
        birak(akis);
      } else if (video.current) {
        video.current.srcObject = akis;
        await video.current.play();
      }
    };
    ac().catch(() => setYok(true));
    return () => {
      gecerli = false;
      clearInterval(saat);
      if (akis) {
        birak(akis);
      }
    };
  }, [video, onKod]);
  return yok;
}

function birak(akis: MediaStream): void {
  for (const parca of akis.getTracks()) {
    parca.stop();
  }
}
