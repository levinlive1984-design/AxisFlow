# AxisFlow — 掃・轉・回・進（動態 Sn 做多掃描器）

**版本：v1.0.0-rc.62**｜僅做多／第一階段日線 1D｜可部署在 GitHub Pages 的獨立頁面

## 開啟網址

部署至 `levinlive1984-design/AxisFlow` 主分支並由 GitHub Pages 發布後，入口為：

`https://levinlive1984-design.github.io/AxisFlow/SweepFlowLong/`

此網址是預期部署路徑；**並非本次已完成的線上發布驗證**。Github Pages 只需上傳本資料夾以及已存在的根目錄 `config.js`、`symbol-identity.js`、`axisflow-logo.webp`、`favicon.svg`。**請勿將 ZIP 多包一層**：`SweepFlowLong/index.html` 就是路徑。

## 執行順序

1. 預設不讀取真實行情、不產生假價格。按「掃描全部」才使用原 AxisFlow 資料源（TradingView PIONEX 永續合約 + Worker 官方合約清單 + Worker R2 1D 快取）。
2. R2 快取先以並行 6 檔讀取；過期或不足者經同一 Worker `refresh=1` **以 >=1100ms 間隔串列補抓**。收到 HTTP 429 依 Retry-After 冷卻，連續限流則停下保留待辦清單。
3. 參數變更後可按「重新計算」：直接用既有 K 線、不重新呼叫資料源。「停止／繼續補抓」保留工作進度。
4. 點擊列表可檢查近期日線、S1…Sn 價位、掃／轉／回／進事件；按階段篩選、搜尋、依欄位排序、匯出 CSV。
5. 「展示測資（驗收用）」只讀本資料夾 `sweep-flow-qa.js`，顯示 `MOCK-*` 標的與明顯警示，**沒有真實金融資訊**。

## 核心判定

- 底齊／頂齊的來源是原 `PIONEX_SweepTurnBack_Scanner.html` 的 `levelsOrig` 配對與確認規則。新模組自行採相同算法、只讓已確認的水平線參與當前 K 判斷。
- 支援任意 N 層 S1…Sn。`sweep-flow-sweep.js` 對影線掃破和收盤失守分開計數；整輪會完整追蹤被掃層。
- **掃**：一層或多層有效底齊已被掃破（影線也記錄），尚未滿足轉。**轉**：本輪曾收盤失守的所有底齊均由已收盤 K 收回，且收盤突破掃前已固定的 MSS 價位。
- **回**：轉後回踩最高的受保護底齊（設容差），收盤沒有再次失守。**進**：回後下一根以上的陽 K **收盤價** 超過前一根**完整 K 的最高價**。
- 已收盤 K 與盤中現價嚴格區分。收盤跌破受保護底齊，該輪結果變成**失效**；不是直接跌到第二層就仍保持上一輪的「轉／進」。
- **MSS 備援**：若原有算法沒有在掃前提供符合條件的有效頂齊，則以掃前 8 根已收盤 K 的最高價作為保守備援（會在選取標的詳情標記）。此備援屬目前可驗收的工程規則，而非已經實證為最佳交易結構的市場定律。
- **結構完成度分數**：20（有掃）＋最多25（回收比例）＋25（已轉）＋20（已回）＋10（已進），**不是勝率、預期報酬或下單建議**。止損、目標欄僅表示結構參考區，不會下單。
- 動態 Sn 不代表任何歷史長度都能找到所有底齊；目前按原 Worker 一次最多讀 300 根 1D K 線。

## 每個 JS 的責任（按實際檔案）

| JS | 功能／驗收點 |
|---|---|
| `sweep-flow-source.js` | TV Pionex 清單、Worker 合約碼、R2 cache-only、串列補抓／429／資料來源旗標 |
| `sweep-flow-levels.js` | OHLC 正規化、頂底齊確認（無未來資訊）、去重、已收盤濾除、層級排序 |
| `sweep-flow-sweep.js` | 影線掃破／收盤失守、逐層紀錄、單根貫穿多層、延續掃至更深層 |
| `sweep-flow-turn.js` | 每道失守底齊是否收回，掃前固定 MSS，收回全部＋MSS 才能「轉」 |
| `sweep-flow-pullback.js` | 轉後回踩守住；收盤失守立即失效 |
| `sweep-flow-entry.js` | 回踩後已收盤陽 K 突破前一根 K 高點，確認候選進場 |
| `sweep-flow-state.js` | 依歷史時間順序管理 NONE / SWEEP / TURN / PULLBACK / ENTRY / INVALID，保留事件和理由 |
| `sweep-flow-score.js` | 結構完成度 0～100 分（非勝率） |
| `sweep-flow-ui.js` | 欄位、排序結果 HTML、SVG 蠟燭圖／底齊／事件、CSV 文字 |
| `sweep-flow-app.js` | 操作按鈕、選取標的、停止／續抓／重算／篩選、進度與診斷資訊 |
| `sweep-flow-qa.js` | 獨立驗收展示用 MO​​CK 資料，與真實查價互斥 |

查看：[`docs/JS架構圖.svg`](docs/JS架構圖.svg)、[`docs/策略流程圖_動態Sn.svg`](docs/策略流程圖_動態Sn.svg)、[`docs/JS架構及驗收.md`](docs/JS架構及驗收.md)。

## 測試與限制

`node tests/sweep-flow.acceptance.test.cjs`

部署前可按「展示測資」檢查表格和詳細 K 線。測試模式會明確標示，切回「掃描全部」即清除測試資料。

**已完成：** 核心 20 項單元斷言、Chromium 144 桌機（1648×927）、筆電（1366×768）、手機視窗（390×844）渲染操作、篩選／搜尋／單標檢查／CSV／Mock Worker 網路流程，以及 503 清單 fallback、快取更新、429 防護。其他 39 項藍圖情境中尚未逐條自動化的部分請參見報告。

**尚未驗證：** 真實 Pionex／Worker HTTP、正式 GitHub Pages 部署、真實手機實機與市場上的訊號有效性。執行環境 Chromium 企業政策禁止 URL 導航，因此瀏覽器採本機 HTML/CSS/JS 內容注入並用 Mock API 測試；不能冒充真實網頁端到端測試。
