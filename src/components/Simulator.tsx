"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FIRST_COUPON,
  FREQUENCIES,
  OPTIONS,
  PLANS,
  SIZES,
  calculate,
  cheapest,
  compareAll,
  yen,
  type FrequencyId,
  type Input,
  type OptionId,
  type PlanId,
  type SizeId,
} from "@/lib/pricing";

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}

/** 金額が変わるとき、数字をなめらかに動かす(動きを減らす設定のときは即時) */
function AnimatedYen({ value, className, testId }: { value: number; className?: string; testId?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 500);
      const e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(a + (value - a) * e);
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);
  return (
    <span className={className} data-testid={testId} data-value={value}>
      {yen(shown)}
    </span>
  );
}

const initial: Input = { size: "1ldk", plan: "standard", frequency: "once", options: {}, firstCoupon: true };

function Choice<T extends string>(props: {
  legend: string;
  value: T;
  items: { id: T; label: string; hint?: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <fieldset className="card reveal">
      <legend>{props.legend}</legend>
      <div className="choices" role="radiogroup">
        {props.items.map((it) => (
          <button
            key={it.id}
            type="button"
            role="radio"
            aria-checked={props.value === it.id}
            className={"choice" + (props.value === it.id ? " on" : "")}
            onClick={() => props.onChange(it.id)}
          >
            <span className="choice-check" aria-hidden="true">✓</span>
            <span className="choice-label">{it.label}</span>
            {it.hint && <span className="choice-hint">{it.hint}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Simulator() {
  const [input, setInput] = useState<Input>(initial);
  const [embed, setEmbed] = useState(false);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setEmbed(new URLSearchParams(window.location.search).get("embed") === "1");
  }, []);

  // iframe 埋め込み時: 親ページに高さを知らせる(親側で受け取れば高さが自動で合う)
  useEffect(() => {
    if (!embed || window.parent === window) return;
    const send = () =>
      window.parent.postMessage({ type: "price-simulator:height", height: document.documentElement.scrollHeight }, "*");
    send();
    const ro = new ResizeObserver(send);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, [embed]);

  // スクロールに合わせたフェードイン(IntersectionObserver)と、写真の視差(パララックス)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = Array.from(root.querySelectorAll<HTMLElement>(".reveal"));
    if (reduced || embed || !("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("in"));
      return;
    }
    root.classList.add("js-reveal");
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    els.forEach((e) => io.observe(e));
    const par = Array.from(root.querySelectorAll<HTMLElement>("[data-parallax]"));
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const vh = window.innerHeight;
        par.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.bottom < -100 || r.top > vh + 100) return;
          const c = r.top + r.height / 2 - vh / 2;
          el.style.setProperty("--py", `${(-c * 0.12).toFixed(1)}px`);
        });
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [embed]);

  const result = useMemo(() => calculate(input), [input]);
  const all = useMemo(() => compareAll(input), [input]);
  const best = cheapest(all);

  const setQty = (id: OptionId, qty: number) =>
    setInput((p) => ({ ...p, options: { ...p.options, [id]: Math.max(0, Math.min(OPTIONS[id].max, qty)) } }));

  return (
    <div ref={rootRef} className={"app" + (embed ? " embed" : "")}>
      {!embed && (
        <header className="hero" data-parallax>
          <div className="photo hero-photo" aria-hidden="true" />
          <div className="hero-inner">
            <p className="badge">ポートフォリオ見本・架空のサービスです</p>
            <h1>
              すっきり、
              <br />
              いくらか分かる。
            </h1>
            <p className="hero-sub">ミズイロ清掃の料金シミュレーター。選ぶだけで、料金と特典がその場で変わります。</p>
            <a className="hero-link" href="#start">見積もりをはじめる</a>
          </div>
        </header>
      )}

      <main className="layout" id="start">
        <section className="inputs" aria-label="条件の入力">
          <Choice<SizeId>
            legend="1. お部屋の広さ"
            value={input.size}
            items={(Object.keys(SIZES) as SizeId[]).map((id) => ({ id, label: SIZES[id].label, hint: SIZES[id].hint }))}
            onChange={(size) => setInput((p) => ({ ...p, size }))}
          />
          <fieldset className="card reveal">
            <legend>2. プラン</legend>
            <div className="plans" role="radiogroup">
              {(Object.keys(PLANS) as PlanId[]).map((id) => {
                const r = all.find((x) => x.plan === id)!;
                const on = input.plan === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={"plan" + (on ? " on" : "")}
                    onClick={() => setInput((p) => ({ ...p, plan: id }))}
                  >
                    <span className={"photo plan-photo ph-" + id} aria-hidden="true" />
                    {id === best && <span className="tag">最安</span>}
                    <span className="plan-body">
                      <span className="plan-name">{PLANS[id].label}</span>
                      <AnimatedYen value={r.total} className="plan-price" />
                      <span className="plan-diff">
                        {r.total === all.find((x) => x.plan === best)!.total
                          ? "いちばん手頃"
                          : `最安より +${yen(r.total - all.find((x) => x.plan === best)!.total)}`}
                      </span>
                      <span className="plan-list">{PLANS[id].includes.join("・")}</span>
                      {r.perks.map((pk) => (
                        <span key={pk} className="plan-perk">{pk}</span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <Choice<FrequencyId>
            legend="3. ご利用の頻度"
            value={input.frequency}
            items={(Object.keys(FREQUENCIES) as FrequencyId[]).map((id) => ({
              id,
              label: FREQUENCIES[id].label,
              hint: FREQUENCIES[id].hint,
            }))}
            onChange={(frequency) => setInput((p) => ({ ...p, frequency }))}
          />
          <fieldset className="card reveal">
            <legend>4. オプション(3種以上で10%引き)</legend>
            <ul className="options">
              {(Object.keys(OPTIONS) as OptionId[]).map((id) => {
                const o = OPTIONS[id];
                const qty = input.options[id] ?? 0;
                const free = PLANS[input.plan].freeOptions.includes(id);
                return (
                  <li key={id} className="option">
                    <div>
                      <div className="option-name">{o.label}</div>
                      <div className="option-price">
                        {free ? "このプランに含まれます" : `${yen(o.unit)} / ${o.unitLabel}`}
                      </div>
                    </div>
                    <div className="stepper">
                      <button type="button" aria-label={`${o.label}を減らす`} disabled={qty === 0} onClick={() => setQty(id, qty - 1)}>
                        −
                      </button>
                      <output aria-label={`${o.label}の数量`}>{qty}</output>
                      <button type="button" aria-label={`${o.label}を増やす`} disabled={qty >= o.max} onClick={() => setQty(id, qty + 1)}>
                        ＋
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </fieldset>
          <label className="card coupon reveal">
            <input
              type="checkbox"
              checked={input.firstCoupon}
              onChange={(e) => setInput((p) => ({ ...p, firstCoupon: e.target.checked }))}
            />
            <span>
              初めてのご利用(初回クーポン {yen(FIRST_COUPON)}引き)
              <small>「1回だけ」を選んだときに使えます</small>
            </span>
          </label>
        </section>

        <aside className="results" aria-live="polite">
          <section className="card total-card">
            <div className="total-label">お見積もり(税込)</div>
            <AnimatedYen className="total" testId="total" value={result.total} />
            {input.frequency !== "once" && <div className="muted">1回あたりの金額です</div>}
            {result.perks.length > 0 && (
              <ul className="perks">
                {result.perks.map((p) => (
                  <li key={p}>特典: {p}</li>
                ))}
              </ul>
            )}
            <a className="cta" href="#contact">この内容でお問い合わせ</a>
          </section>

          <section className="card">
            <button type="button" className="fold" aria-expanded={open} aria-controls="breakdown" onClick={() => setOpen((o) => !o)}>
              <span>内訳を見る</span>
              <span className="fold-icon" aria-hidden="true">＋</span>
            </button>
            <div id="breakdown" className={"fold-body" + (open ? " open" : "")}>
              <div className="fold-inner">
            <table className="breakdown">
              <tbody>
                {result.lines.map((l) => (
                  <tr key={l.label}>
                    <th scope="row">
                      {l.label}
                      {l.note && <small>{l.note}</small>}
                    </th>
                    <td>{yen(l.amount)}</td>
                  </tr>
                ))}
                {result.discounts.map((d) => (
                  <tr key={d.label} className="discount">
                    <th scope="row">
                      {d.label}
                      {d.note && <small>{d.note}</small>}
                    </th>
                    <td>{yen(d.amount)}</td>
                  </tr>
                ))}
                <tr className="sub">
                  <th scope="row">小計(税抜)</th>
                  <td>{yen(result.subtotal)}</td>
                </tr>
                <tr>
                  <th scope="row">消費税(10%)</th>
                  <td>{yen(result.tax)}</td>
                </tr>
              </tbody>
            </table>
              </div>
            </div>
          </section>
        </aside>
      </main>

      {!embed && (
        <section className="band" data-parallax aria-label="ハウスクリーニングのイメージ">
          <div className="photo band-photo" aria-hidden="true" />
          <p className="reveal">キッチンから窓まわりまで。<br />くらしの「ちょっと大変」を、まるごとおまかせ。</p>
        </section>
      )}

      {!embed && (
        <div className="bar" role="region" aria-label="現在のお見積もり">
          <div>
            <small>お見積もり(税込)</small>
            <AnimatedYen className="bar-total" value={result.total} />
          </div>
          <a className="cta" href="#contact">お問い合わせ</a>
        </div>
      )}

      {!embed && (
        <footer id="contact" className="footer">
          <p>※ 架空のサービス・架空の料金です。「お問い合わせ」ボタンの遷移先はダミーです。</p>
          <p>© Suno12 / MIT License</p>
        </footer>
      )}
    </div>
  );
}
