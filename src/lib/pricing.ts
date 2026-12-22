/**
 * 料金計算ロジック(UI から独立した純粋関数)。
 * 題材は架空のサービス「ミズイロ清掃(架空)」のハウスクリーニング。
 */

export type SizeId = "1r" | "1ldk" | "2ldk" | "3ldk";
export type PlanId = "light" | "standard" | "premium";
export type FrequencyId = "once" | "monthly" | "biweekly";
export type OptionId = "aircon" | "hood" | "balcony" | "fridge";

export const TAX_RATE = 0.1;
export const FIRST_COUPON = 2000;
export const BUNDLE_MIN_KINDS = 3;
export const BUNDLE_RATE = 0.1;

export const SIZES: Record<SizeId, { label: string; hint: string; baseLight: number }> = {
  "1r": { label: "1R・1K", hint: "〜25㎡", baseLight: 9800 },
  "1ldk": { label: "1LDK", hint: "〜45㎡", baseLight: 13800 },
  "2ldk": { label: "2LDK", hint: "〜65㎡", baseLight: 17800 },
  "3ldk": { label: "3LDK", hint: "〜85㎡", baseLight: 22800 },
};

export const PLANS: Record<
  PlanId,
  { label: string; multiplier: number; includes: string[]; perks: string[]; freeOptions: OptionId[] }
> = {
  light: {
    label: "ライト",
    multiplier: 1,
    includes: ["キッチン", "浴室", "トイレ"],
    perks: [],
    freeOptions: [],
  },
  standard: {
    label: "スタンダード",
    multiplier: 1.6,
    includes: ["キッチン", "浴室", "トイレ", "洗面台", "床"],
    perks: ["換気扇の簡易清掃つき"],
    freeOptions: [],
  },
  premium: {
    label: "プレミアム",
    multiplier: 2.2,
    includes: ["キッチン", "浴室", "トイレ", "洗面台", "床", "窓・サッシ"],
    perks: ["ベランダ清掃が無料", "抗菌コートが無料", "作業後の再訪チェック1回"],
    freeOptions: ["balcony"],
  },
};

export const OPTIONS: Record<OptionId, { label: string; unit: number; unitLabel: string; max: number }> = {
  aircon: { label: "エアコンクリーニング", unit: 8800, unitLabel: "1台", max: 4 },
  hood: { label: "レンジフード分解洗浄", unit: 12000, unitLabel: "1式", max: 1 },
  balcony: { label: "ベランダ清掃", unit: 5500, unitLabel: "1式", max: 1 },
  fridge: { label: "冷蔵庫の内部清掃", unit: 6600, unitLabel: "1台", max: 1 },
};

export const FREQUENCIES: Record<FrequencyId, { label: string; hint: string; rate: number }> = {
  once: { label: "1回だけ", hint: "割引なし", rate: 0 },
  monthly: { label: "月1回", hint: "10%引き", rate: 0.1 },
  biweekly: { label: "隔週", hint: "15%引き", rate: 0.15 },
};

export type Input = {
  size: SizeId;
  plan: PlanId;
  frequency: FrequencyId;
  /** オプションの数量(未指定は 0) */
  options: Partial<Record<OptionId, number>>;
  /** 初回クーポン(2,000円引き。1回だけの場合のみ有効) */
  firstCoupon: boolean;
};

export type Line = { label: string; amount: number; note?: string };

export type Result = {
  plan: PlanId;
  lines: Line[]; // 加算項目
  discounts: Line[]; // 値引き項目(amount は負の値)
  subtotal: number; // 値引き後・税抜
  tax: number;
  total: number; // 税込
  perks: string[];
};

const clampQty = (id: OptionId, q: number | undefined): number => {
  const n = Math.floor(Number.isFinite(q) ? (q as number) : 0);
  return Math.max(0, Math.min(OPTIONS[id].max, n));
};

export function basePrice(size: SizeId, plan: PlanId): number {
  // 100円単位に丸める
  return Math.round((SIZES[size].baseLight * PLANS[plan].multiplier) / 100) * 100;
}

export function calculate(input: Input): Result {
  const plan = PLANS[input.plan];
  const lines: Line[] = [
    {
      label: `${plan.label}プラン(${SIZES[input.size].label})`,
      amount: basePrice(input.size, input.plan),
      note: plan.includes.join("・"),
    },
  ];

  let optionsTotal = 0;
  let kinds = 0;
  (Object.keys(OPTIONS) as OptionId[]).forEach((id) => {
    const qty = clampQty(id, input.options[id]);
    if (qty === 0) return;
    kinds += 1;
    const opt = OPTIONS[id];
    if (plan.freeOptions.includes(id)) {
      lines.push({ label: opt.label, amount: 0, note: "プランに含まれます" });
      return;
    }
    const amount = opt.unit * qty;
    optionsTotal += amount;
    lines.push({ label: opt.label, amount, note: `${opt.unit.toLocaleString("ja-JP")}円 × ${qty}` });
  });

  const discounts: Line[] = [];
  let running = lines.reduce((s, l) => s + l.amount, 0);

  if (kinds >= BUNDLE_MIN_KINDS && optionsTotal > 0) {
    const d = Math.floor(optionsTotal * BUNDLE_RATE);
    discounts.push({ label: "オプション3種以上セット割", amount: -d, note: "オプション合計の10%" });
    running -= d;
  }

  const freq = FREQUENCIES[input.frequency];
  if (freq.rate > 0) {
    const d = Math.floor(running * freq.rate);
    discounts.push({ label: `定期割引(${freq.label})`, amount: -d, note: `${Math.round(freq.rate * 100)}%引き` });
    running -= d;
  }

  if (input.firstCoupon && input.frequency === "once") {
    const d = Math.min(FIRST_COUPON, running);
    discounts.push({ label: "初回クーポン", amount: -d });
    running -= d;
  }

  const subtotal = running;
  const tax = Math.floor(subtotal * TAX_RATE);
  return {
    plan: input.plan,
    lines,
    discounts,
    subtotal,
    tax,
    total: subtotal + tax,
    perks: plan.perks,
  };
}

/** 3プランを同じ条件で計算して比べる */
export function compareAll(input: Input): Result[] {
  return (Object.keys(PLANS) as PlanId[]).map((plan) => calculate({ ...input, plan }));
}

/** 最安のプランID(同額なら先頭) */
export function cheapest(results: Result[]): PlanId {
  return results.reduce((a, b) => (b.total < a.total ? b : a)).plan;
}

export const yen = (n: number): string => `${n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("ja-JP")}円`;
