import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { McpPencere, Risk } from "../mcp/McpPencere";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { KilitNedeni } from "../politika/KilitNedeni";
import type { RoutingRule } from "../protokol/uretilen/RoutingRule";
import type { RoutingSettings } from "../protokol/uretilen/RoutingSettings";
import type { RoutingTarget } from "../protokol/uretilen/RoutingTarget";
import type { RoutingTrial } from "../protokol/uretilen/RoutingTrial";
import { type Bilinenler, hedefAdi, hedefSorunu, kosulOzeti, siraNo, sorunMetni } from "./kural";
import { useYonlendirmeMetinleri } from "./metinler";
import "./yonlendirme.css";

interface YonlendirmeGruplariProps {
  ayar: RoutingSettings;
  bilinenler: Bilinenler;
  onAcik?: (acik: boolean) => void;
  /** Whether a word of a rule is found with a Turkish ending as well. */
  onEklerle?: (eklerle: boolean) => void;
  /** Whether the user is asked before a dearer model. */
  onSorulsun?: (sorulsun: boolean) => void;
  onEkle?: () => void;
  onDuzenle?: (kural: RoutingRule) => void;
  onTasi?: (kural: RoutingRule, yon: -1 | 1) => void;
  onKaldir?: (kural: RoutingRule) => void;
  onVarsayilan?: () => void;
  /** While a change is being saved, the switch waits. */
  bekliyor?: boolean;
  /** Why the last change was not saved. */
  hata?: ReactNode;
  /** The text being tried, and what the core made of it. */
  deneme: { metin: string; plan: boolean; sonuc: RoutingTrial | null };
  onDeneme?: (deneme: { metin: string; plan: boolean }) => void;
  /** The design-data mode: the switch is off, and a note says what the rows show. */
  ornek?: boolean;
}

/** "Accounts and models · model routing" (v5e.py `yonlendirme`). */
export function YonlendirmeGruplari({
  ayar,
  bilinenler,
  onAcik,
  onEklerle,
  onSorulsun,
  onEkle,
  onDuzenle,
  onTasi,
  onKaldir,
  onVarsayilan,
  bekliyor = false,
  hata,
  deneme,
  onDeneme,
  ornek = false,
}: YonlendirmeGruplariProps) {
  const m = useYonlendirmeMetinleri();
  const a = useAyarMetinleri();
  const [soruyor, setSoruyor] = useState(false);
  return (
    <>
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.anahtar}
          aciklama={m.uyari}
          isaret={ayar.on && <GevsetildiIsareti />}
          kimlik="ay-yer-yonlendirme"
        >
          <Anahtar
            acik={ayar.on}
            etiket={m.anahtar}
            bekliyor={bekliyor}
            onDegistir={(acik) => (acik ? setSoruyor(true) : onAcik?.(false))}
          />
        </Satir>
        <Satir ad={m.eklerle} aciklama={m.eklerleAciklama}>
          <Anahtar
            acik={!ayar.whole_words}
            etiket={m.eklerle}
            bekliyor={bekliyor}
            onDegistir={onEklerle}
          />
        </Satir>
      </Grup>
      {hata}
      <Grup
        baslik={m.kurallar}
        ek={
          <>
            <span className="sp" />
            {ornek && <span className="ynl-ornek">{m.ornek}</span>}
            <button type="button" className="lnk ynl-ekle" onClick={onEkle}>
              <Simge ad="plus" boyut={13} kalinlik={2} />
              {a.kuralEkle}
            </button>
          </>
        }
      >
        <KuralTablosu
          ayar={ayar}
          bilinenler={bilinenler}
          onDuzenle={onDuzenle}
          onTasi={onTasi}
          onKaldir={onKaldir}
          onVarsayilan={onVarsayilan}
        />
      </Grup>
      <Grup baslik={a.kuraliDene}>
        <Deneme
          {...deneme}
          bilinenler={bilinenler}
          onDeneme={onDeneme}
          planSorulur={ayar.rules.some((kural) => kural.when.plan_first)}
        />
      </Grup>
      <Grup baslik={m.yukseltme}>
        <Satir
          ad={m.sor}
          aciklama={m.sorAciklama}
          isaret={ayar.goes_up_unasked && <GevsetildiIsareti />}
        >
          <Anahtar
            acik={!ayar.goes_up_unasked}
            etiket={m.sor}
            bekliyor={bekliyor}
            onDegistir={onSorulsun}
          />
        </Satir>
      </Grup>
      {soruyor && (
        <McpPencere
          simge="sliders"
          baslik={m.acBasligi}
          onKapat={() => setSoruyor(false)}
          dugmeler={
            <button
              type="button"
              className="btn2 pri"
              onClick={() => {
                setSoruyor(false);
                onAcik?.(true);
              }}
            >
              {m.ac}
            </button>
          }
        >
          <Risk>{m.uyari}</Risk>
          <p className="ynl-not">{`${m.sorAciklama} ${m.acNotu}`}</p>
        </McpPencere>
      )}
    </>
  );
}

type KuralTablosuProps = Pick<
  YonlendirmeGruplariProps,
  "ayar" | "bilinenler" | "onDuzenle" | "onTasi" | "onKaldir" | "onVarsayilan"
>;

function KuralTablosu({
  ayar,
  bilinenler,
  onDuzenle,
  onTasi,
  onKaldir,
  onVarsayilan,
}: KuralTablosuProps) {
  const m = useYonlendirmeMetinleri();
  const { rules, fallback } = ayar;
  const govde = useRef<HTMLTableSectionElement>(null);
  // The rule that was moved keeps the focus, although its row was put elsewhere.
  const [tasinan, setTasinan] = useState<string | null>(null);
  const siralama = rules.map((kural) => kural.id).join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: the new order is what it waits for
  useEffect(() => {
    if (tasinan !== null) {
      govde.current?.querySelector<HTMLElement>(`[data-kural="${tasinan}"] .ibtn`)?.focus();
    }
  }, [tasinan, siralama]);
  const tasinanYer = rules.findIndex((kural) => kural.id === tasinan);

  return (
    <div className="ynl-tablo-yeri">
      <table className="ynl-tablo" aria-label={m.kurallar}>
        <thead>
          <tr>
            <th scope="col">{m.sira}</th>
            <th scope="col">{m.kosul}</th>
            <th scope="col">{m.kademeVeModel}</th>
            <th scope="col" />
          </tr>
        </thead>
        <tbody ref={govde}>
          {rules.map((kural, yer) => (
            <tr key={kural.id} data-kural={kural.id}>
              <td className="mono faint">{siraNo(yer + 1)}</td>
              <td>
                <span className="ynl-ad">{kural.name}</span>
                <span className="ynl-kosul">{kosulOzeti(m, kural.when)}</span>
              </td>
              <td>
                <Hedef hedef={kural.to} bilinenler={bilinenler} />
              </td>
              <td>
                <KuralMenusu
                  kural={kural}
                  ilk={yer === 0}
                  son={yer === rules.length - 1}
                  onDuzenle={() => onDuzenle?.(kural)}
                  onTasi={(yon) => {
                    setTasinan(kural.id);
                    onTasi?.(kural, yon);
                  }}
                  onKaldir={() => onKaldir?.(kural)}
                />
              </td>
            </tr>
          ))}
          {rules.length === 0 && (
            <tr>
              <td colSpan={4} className="ynl-bos">
                {m.bos}
              </td>
            </tr>
          )}
          <tr className="ynl-son">
            <td className="mono faint" aria-hidden="true">
              ··
            </td>
            <td>
              <span className="ynl-ad">{m.hicbiri}</span>
              <span className="ynl-kosul">{m.hicbiriAciklama}</span>
            </td>
            <td>
              <Hedef hedef={fallback} bilinenler={bilinenler} />
            </td>
            <td>
              <SimgeDugmesi
                simge="edit"
                boyut={15}
                etiket={m.varsayilaniDuzenle}
                onClick={onVarsayilan}
              />
            </td>
          </tr>
        </tbody>
      </table>
      <span className="mcp-gizli" role="status">
        {tasinanYer >= 0 && m.tasindi(rules[tasinanYer]?.name ?? "", tasinanYer + 1)}
      </span>
    </div>
  );
}

/** Where a row sends the job; one the core would stop at says why. */
function Hedef({ hedef, bilinenler }: { hedef: RoutingTarget; bilinenler: Bilinenler }) {
  const m = useYonlendirmeMetinleri();
  const kimlik = useId();
  const sorun = hedefSorunu(hedef, bilinenler);
  const ad = hedefAdi(m, hedef);
  return (
    <>
      <span className={sorun ? "ynl-hedef kilitli" : "ynl-hedef"}>
        <span className="pill">{m.kademeler[hedef.tier]}</span>
        <span className="ynl-model" title={ad} aria-describedby={sorun ? kimlik : undefined}>
          {ad}
        </span>
      </span>
      {sorun && <KilitNedeni kimlik={kimlik}>{sorunMetni(m, sorun, hedef)}</KilitNedeni>}
    </>
  );
}

interface KuralMenusuProps {
  kural: RoutingRule;
  ilk: boolean;
  son: boolean;
  onDuzenle: () => void;
  onTasi: (yon: -1 | 1) => void;
  onKaldir: () => void;
}

/** What can be done with a rule. Alt with an arrow moves it without opening the menu. */
function KuralMenusu({ kural, ilk, son, onDuzenle, onTasi, onKaldir }: KuralMenusuProps) {
  const m = useYonlendirmeMetinleri();
  const a = useAyarMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLElement>("[role=menuitem]:enabled")?.focus();
    }
  }, [acik, menu]);
  const sec = (yap: () => void) => () => {
    kapat();
    yap();
  };
  const tasi = (olay: KeyboardEvent) => {
    const yon = olay.key === "ArrowUp" ? -1 : olay.key === "ArrowDown" ? 1 : null;
    if (!olay.altKey || yon === null) {
      return;
    }
    olay.preventDefault();
    if (!(yon === -1 ? ilk : son)) {
      onTasi(yon);
    }
  };
  return (
    <div className="ynl-menu-yeri">
      <button
        ref={dugme}
        type="button"
        className="ibtn"
        aria-label={m.secenekler(kural.name)}
        title={m.secenekler(kural.name)}
        aria-haspopup="menu"
        aria-expanded={acik}
        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
        onClick={degistir}
        onKeyDown={tasi}
      >
        <Simge ad="dots" boyut={15} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="ay-menu"
          role="menu"
          aria-label={m.secenekler(kural.name)}
          onKeyDown={(olay) => oklarlaGez(olay, "[role=menuitem]:enabled")}
        >
          <button type="button" role="menuitem" onClick={sec(onDuzenle)}>
            {m.duzenle}
          </button>
          <button type="button" role="menuitem" disabled={ilk} onClick={sec(() => onTasi(-1))}>
            {m.yukari}
            <kbd>Alt ↑</kbd>
          </button>
          <button type="button" role="menuitem" disabled={son} onClick={sec(() => onTasi(1))}>
            {m.asagi}
            <kbd>Alt ↓</kbd>
          </button>
          <button type="button" role="menuitem" className="ay-kaldir" onClick={sec(onKaldir)}>
            {a.kaldir}
          </button>
        </div>
      )}
    </div>
  );
}

interface DenemeProps {
  metin: string;
  plan: boolean;
  sonuc: RoutingTrial | null;
  bilinenler: Bilinenler;
  onDeneme?: (deneme: { metin: string; plan: boolean }) => void;
  /** Whether a rule asks about the plan; only then is there something to say of it. */
  planSorulur: boolean;
}

function Deneme({ metin, plan, sonuc, bilinenler, onDeneme, planSorulur }: DenemeProps) {
  const m = useYonlendirmeMetinleri();
  const kimlik = useId();
  const sorun = sonuc && hedefSorunu(sonuc.to, bilinenler);
  return (
    <div className="x4b-try">
      <label className="flbl" htmlFor={kimlik}>
        {m.isTarifi}
      </label>
      <input
        id={kimlik}
        className="inp"
        value={metin}
        placeholder={m.isTarifiOrnegi}
        readOnly={!onDeneme}
        onChange={(olay) => onDeneme?.({ metin: olay.target.value, plan })}
      />
      {planSorulur && (
        <div className="ynl-plan">
          <span>{m.planAcikmis}</span>
          <Anahtar
            acik={plan}
            etiket={m.planAcikmis}
            onDegistir={(yeni) => onDeneme?.({ metin, plan: yeni })}
          />
        </div>
      )}
      <div className="x4b-res ynl-sonuc" role="status">
        {sonuc && (
          <>
            {sorun ? (
              <Simge ad="lock" boyut={14} />
            ) : (
              <Simge ad={sonuc.rule ? "check" : "info"} boyut={14} />
            )}
            <span>{sonuc.rule ? m.secenKural : m.eslesenYok}</span>
            {sonuc.rule && (
              <>
                <span className="mono">{siraNo(sonuc.rule.number)}</span>
                <span>{sonuc.rule.name}</span>
              </>
            )}
            <span className="faint">·</span>
            <b>{hedefAdi(m, sonuc.to)}</b>
            {(sorun || sonuc.asks) && <span className="faint">·</span>}
            {sorun ? (
              <span>{sorunMetni(m, sorun, sonuc.to)}</span>
            ) : (
              sonuc.asks && <span>{m.sorulur}</span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
