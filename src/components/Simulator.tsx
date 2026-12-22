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

const initial: Input = { size: "1ldk", plan: "standard", frequency: "once", options: {}, firstCoupon: true };

function Choice<T extends string>(props: {
  legend: string;
  value: T;
  items: { id: T; label: string; hint?: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <fieldset className="card">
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

  const result = useMemo(() => calculate(input), [input]);
  const all = useMemo(() => compareAll(input), [input]);
  const best = cheapest(all);

  const setQty = (id: OptionId, qty: number) =>
    setInput((p) => ({ ...p, options: { ...p.options, [id]: Math.max(0, Math.min(OPTIONS[id].max, qty)) } }));

  return (
    <div ref={rootRef} className={"app" + (embed ? " embed" : "")}>
      {!embed && (
        <header className="hero">
          <p className="badge">ポートフォリオ見本・架空のサービスです</p>
          <h1>ミズイロ清掃 料金シミュレーター</h1>
          <p>条件をタップで切り替えると、料金と特典がその場で変わります。</p>
        </header>
      )}

      <main className="layout">
        <section className="inputs" aria-label="条件の入力">
          <Choice<SizeId>
            legend="1. お部屋の広さ"
            value={input.size}
            items={(Object.keys(SIZES) as SizeId[]).map((id) => ({ id, label: SIZES[id].label, hint: SIZES[id].hint }))}
            onChange={(size) => setInput((p) => ({ ...p, size }))}
          />
          <Choice<PlanId>
            legend="2. プラン"
            value={input.plan}
            items={(Object.keys(PLANS) as PlanId[]).map((id) => ({
              id,
              label: PLANS[id].label,
              hint: PLANS[id].includes.length + "か所",
            }))}
            onChange={(plan) => setInput((p) => ({ ...p, plan }))}
          />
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
          <fieldset className="card">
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
          <label className="card coupon">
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
            <div className="total" data-testid="total">{yen(result.total)}</div>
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
            <h2>内訳</h2>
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
          </section>

          <section className="card">
            <h2>プランを比べる</h2>
            <p className="muted">いまの広さ・頻度・オプションで3プランを計算しています。</p>
            <div className="compare">
              {all.map((r) => (
                <button
                  key={r.plan}
                  type="button"
                  className={"compare-col" + (r.plan === input.plan ? " on" : "")}
                  onClick={() => setInput((p) => ({ ...p, plan: r.plan }))}
                  aria-label={`${PLANS[r.plan].label}プランを選ぶ`}
                >
                  {r.plan === best && <span className="tag">最安</span>}
                  <span className="compare-name">{PLANS[r.plan].label}</span>
                  <span className="compare-price">{yen(r.total)}</span>
                  <span className="compare-diff">
                    {r.total === all.find((x) => x.plan === best)!.total
                      ? "—"
                      : `+${yen(r.total - all.find((x) => x.plan === best)!.total)}`}
                  </span>
                  <ul>
                    {PLANS[r.plan].includes.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                    {r.perks.map((p) => (
                      <li key={p} className="perk">{p}</li>
                    ))}
                  </ul>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </main>

      {!embed && (
        <footer id="contact" className="footer">
          <p>※ 架空のサービス・架空の料金です。「お問い合わせ」ボタンの遷移先はダミーです。</p>
          <p>© Suno12 / MIT License</p>
        </footer>
      )}
    </div>
  );
}
