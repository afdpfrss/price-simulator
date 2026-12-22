# 料金シミュレーター(React / Next.js)

条件をタップで切り替えると、料金・内訳・特典・プラン比較がその場で変わる見積もり計算機の見本です。WordPress など既存サイトへの埋め込みにも対応します。

**デモ**: https://afdpfrss.github.io/price-simulator/ 

| スマホ(下に固定の見積もりバー) | PC(右に固定の結果カード) |
|---|---|
| ![スマホ幅](docs/images/mobile.png) | ![PC幅](docs/images/desktop.png) |

> 題材は「架空のハウスクリーニング会社(ミズイロ清掃)」です。会社名・サービス・料金はすべて**架空のサンプルデータ**で、実在のものとは関係ありません。

## こんな業務・ご依頼に
- 「自社サイトに、条件を選ぶと料金が出る見積もりシミュレーターを付けたい」(リフォーム・清掃・撮影・制作・保険・レンタルなど)
- 「料金プランの違いを、お客様に分かりやすく比べてもらいたい」(特典・割引の条件が複雑で、問い合わせが多い)
- 「WordPress のページに、計算機だけ後から差し込みたい」

## アピールする技術
| 技術 | この作品での使いどころ |
|---|---|
| React(関数コンポーネント・Hooks) | 条件の入力、内訳・比較のリアルタイム再計算(`useState` / `useMemo`) |
| Next.js(App Router・静的書き出し) | `output: 'export'` で静的ファイル化。GitHub Pages など安価なホスティングで動く |
| TypeScript | 料金ルール・入力値・結果を型で定義し、計算の取り違えを防ぐ |
| 純粋関数 + テスト(Vitest) | 計算ロジックを UI から分離(`src/lib/pricing.ts`)。割引の順序・端数・上限を14件のテストで確認 |
| レスポンシブ / アクセシビリティ | スマホ優先、タップしやすい大きさ、`role="radio"`・ラベル付きボタン・フォーカス表示 |
| GitHub Actions | テスト → ビルド → GitHub Pages への自動公開(`.github/workflows/deploy.yml`) |
| CSS アニメーション / IntersectionObserver | 金額のなめらかな数字アニメーション、スクロールでのフェードイン、写真の視差(パララックス)、内訳の開閉。`prefers-reduced-motion` では動きを止める |
| 写真の最適化 | WebP 変換・リサイズ(1枚あたり約25〜160KB)。Lighthouse(公開 URL、2026-12-22): スマホ・PC とも Performance 100・SEO 100、Accessibility 96、Best Practices 96〜100 |
| iframe 埋め込み対応 | `?embed=1` でヘッダー・写真等を出さず(写真は読み込まない)、親ページへ高さを通知 |

## 機能一覧
- 広さ(4段階)・プラン(3種)・利用頻度(単発 / 月1 / 隔週)・オプション(数量指定)・初回クーポンの切り替え
- 税込の合計、加算項目と値引き項目に分けた内訳表示、消費税の表示
- 値引きルール: オプション3種以上でセット割、定期割引、初回クーポン(単発のみ)
- プランの特典表示(プレミアムはベランダ清掃が無料 など)
- 3プランを写真つきの大きなカードで比較(最安の表示、差額、特典、タップで選択)
- 合計は画面に固定表示(PC は右側、スマホは下のバー)。内訳は開閉できる
- 「お問い合わせ」ボタン(遷移先は `#` のダミー。実運用ではフォームや電話リンクに差し替え)

## 使い方(動かし方)
```bash
npm install
npm run dev        # 開発サーバー http://localhost:3000/price-simulator/
npm test           # 計算ロジックのテスト
npm run build      # 静的ファイルを out/ に書き出し
npm start          # out/ を http://localhost:4311/price-simulator/ で配信(本番と同じ URL 構成)
```
料金ルール(単価・割引率・プラン内容)は `src/lib/pricing.ts` の定数にまとまっています。

## WordPress などへの埋め込み(iframe 版)
公開した URL に `?embed=1` を付けると、見出しとフッターを省いた「計算機だけ」の表示になります。

```html
<iframe id="price-sim"
  src="https://afdpfrss.github.io/price-simulator/?embed=1"
  title="料金シミュレーター" style="width:100%;border:0;min-height:900px" loading="lazy"></iframe>
<script>
  // 高さを自動で合わせる(任意)
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "price-simulator:height") {
      document.getElementById("price-sim").style.height = e.data.height + "px";
    }
  });
</script>
```
WordPress では「カスタム HTML」ブロックに貼り付けるだけです。`docs/images/embed.png` が埋め込み表示の例です。実案件では、お客様のドメイン上に配置し、料金表・デザイン(色・ロゴ)をお客様の内容に差し替えます。

## 構成
```
src/lib/pricing.ts        料金計算(純粋関数)。UI に依存しない
src/lib/pricing.test.ts   Vitest のテスト
src/components/Simulator.tsx  画面(入力・結果・比較)
src/app/                  Next.js App Router(layout / page / CSS)
scripts/serve.mjs         ビルド結果をローカル配信する小さなサーバー
.github/workflows/deploy.yml  GitHub Pages への自動公開
```
設計の要点: 計算を `calculate(input)` と `compareAll(input)` に閉じ込め、画面は結果を表示するだけにしています。料金ルールの変更・追加が画面に影響しません。値引きは「セット割 → 定期割引 → クーポン」の順に適用し、端数は切り捨て、値引きで0円未満にならないようにしています。

## テスト
- `npm test`(Vitest): 基本料金の丸め、オプション数量の上限・下限、セット割の条件、定期割引、クーポンの適用条件、プラン特典、3プラン比較、金額表示 の14件が通ることを確認。
- `npm run build` が通ること、ローカル配信(ポート 4311)のブラウザ(Playwright + Chrome)で、スマホ幅・PC 幅の表示と、条件を切り替えると合計が変わることを確認し、スクリーンショットを `docs/images/` に保存。

## 写真について
使用している写真は Pexels の無料素材です。撮影者・ページは [CREDITS.md](CREDITS.md) に記録しています。

## 制作について
個人制作です。設計・実装に Claude Code(AI)を活用しています。ご依頼はクラウドワークス / ランサーズ / ココナラの Suno12 までお願いします。

ライセンス: 閲覧のみ・無断利用禁止(`LICENSE` を参照)
