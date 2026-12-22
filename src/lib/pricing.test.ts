import { describe, expect, it } from "vitest";
import { basePrice, calculate, cheapest, compareAll, yen, type Input } from "./pricing";

const base: Input = { size: "1ldk", plan: "light", frequency: "once", options: {}, firstCoupon: false };

describe("basePrice", () => {
  it("ライトはサイズ表のとおり", () => {
    expect(basePrice("1r", "light")).toBe(9800);
    expect(basePrice("3ldk", "light")).toBe(22800);
  });
  it("プランの倍率が100円単位で丸められる", () => {
    expect(basePrice("1ldk", "standard")).toBe(22100); // 13800*1.6=22080
    expect(basePrice("1ldk", "premium")).toBe(30400); // 13800*2.2=30360
  });
});

describe("calculate", () => {
  it("基本料金だけなら税込は10%上乗せ", () => {
    const r = calculate(base);
    expect(r.subtotal).toBe(13800);
    expect(r.tax).toBe(1380);
    expect(r.total).toBe(15180);
  });
  it("オプションの数量を掛ける", () => {
    const r = calculate({ ...base, options: { aircon: 2 } });
    expect(r.subtotal).toBe(13800 + 8800 * 2);
  });
  it("数量は上限・下限に丸められる", () => {
    const r = calculate({ ...base, options: { aircon: 99, hood: -3 } });
    expect(r.subtotal).toBe(13800 + 8800 * 4);
    expect(r.lines.some((l) => l.label.includes("レンジフード"))).toBe(false);
  });
  it("オプション3種以上でオプション合計の10%引き", () => {
    const r = calculate({ ...base, options: { aircon: 1, hood: 1, fridge: 1 } });
    const opt = 8800 + 12000 + 6600;
    expect(r.discounts[0].amount).toBe(-Math.floor(opt * 0.1));
    expect(r.subtotal).toBe(13800 + opt - Math.floor(opt * 0.1));
  });
  it("2種ではセット割が付かない", () => {
    const r = calculate({ ...base, options: { aircon: 1, hood: 1 } });
    expect(r.discounts).toHaveLength(0);
  });
  it("定期割引は値引き後の金額にかかる", () => {
    const r = calculate({ ...base, frequency: "biweekly" });
    expect(r.discounts[0].amount).toBe(-Math.floor(13800 * 0.15));
    expect(r.subtotal).toBe(13800 - 2070);
  });
  it("初回クーポンは1回だけの場合に限り2,000円引き", () => {
    expect(calculate({ ...base, firstCoupon: true }).subtotal).toBe(11800);
    expect(calculate({ ...base, firstCoupon: true, frequency: "monthly" }).discounts.some((d) => d.label === "初回クーポン")).toBe(false);
  });
  it("プレミアムではベランダ清掃が無料で、特典が付く", () => {
    const r = calculate({ ...base, plan: "premium", options: { balcony: 1 } });
    expect(r.subtotal).toBe(30400);
    expect(r.perks).toContain("ベランダ清掃が無料");
  });
  it("値引きで0円未満にならない", () => {
    const r = calculate({ ...base, firstCoupon: true });
    expect(r.subtotal).toBeGreaterThanOrEqual(0);
  });
});

describe("compareAll / cheapest", () => {
  it("3プランを順に返し、ライトが最安", () => {
    const rs = compareAll(base);
    expect(rs.map((r) => r.plan)).toEqual(["light", "standard", "premium"]);
    expect(cheapest(rs)).toBe("light");
  });
  it("ベランダを付けるとプレミアムとの差が縮まる", () => {
    const a = compareAll(base);
    const b = compareAll({ ...base, options: { balcony: 1 } });
    expect(b[2].total - b[0].total).toBeLessThan(a[2].total - a[0].total);
  });
});

describe("yen", () => {
  it("桁区切りと符号", () => {
    expect(yen(15180)).toBe("15,180円");
    expect(yen(-2070)).toBe("−2,070円");
  });
});
