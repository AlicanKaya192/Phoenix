import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { NewLogin } from "../protokol/uretilen/NewLogin";
import { useKasaMetinleri } from "./metinler";

interface KayitFormuProps {
  bekliyor: boolean;
  onKaydet: (kayit: NewLogin) => Promise<void>;
  onVazgec: () => void;
}

/** A new login. What is typed here goes to the core once and is kept nowhere in the window. */
export function KayitFormu({ bekliyor, onKaydet, onVazgec }: KayitFormuProps) {
  const m = useKasaMetinleri();
  const kimlik = useId();
  const ilk = useRef<HTMLInputElement>(null);
  const [ad, setAd] = useState("");
  const [site, setSite] = useState("");
  const [kullanici, setKullanici] = useState("");
  const [parola, setParola] = useState("");
  useEffect(() => ilk.current?.focus(), []);

  const kaydet = (olay: FormEvent) => {
    olay.preventDefault();
    void onKaydet({
      name: ad,
      place: site,
      username: kullanici === "" ? null : kullanici,
      password: parola === "" ? null : parola,
    });
  };

  return (
    <form className="gks-form" onSubmit={kaydet}>
      <label>
        <span className="flbl">{m.ad}</span>
        <input
          ref={ilk}
          className="inp"
          aria-describedby={`${kimlik}-ad`}
          maxLength={60}
          value={ad}
          onChange={(olay) => setAd(olay.target.value)}
        />
        <span id={`${kimlik}-ad`} className="help">
          {m.adNotu}
        </span>
      </label>
      <label>
        <span className="flbl">{m.site}</span>
        <input
          className="inp mono"
          placeholder="localhost:5173"
          spellCheck={false}
          value={site}
          onChange={(olay) => setSite(olay.target.value)}
        />
      </label>
      <label>
        <span className="flbl">{m.kullanici}</span>
        <input
          className="inp"
          autoComplete="off"
          spellCheck={false}
          value={kullanici}
          onChange={(olay) => setKullanici(olay.target.value)}
        />
      </label>
      <label>
        <span className="flbl">{m.parola}</span>
        <input
          type="password"
          className="inp"
          autoComplete="new-password"
          value={parola}
          onChange={(olay) => setParola(olay.target.value)}
        />
      </label>
      <div className="gks-dugmeler">
        <button type="button" className="btn2" onClick={onVazgec}>
          {m.vazgec}
        </button>
        <button type="submit" className="btn2 pri" disabled={bekliyor}>
          {m.kaydet}
        </button>
      </div>
    </form>
  );
}
