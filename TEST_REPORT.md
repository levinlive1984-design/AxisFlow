# AxisFlow v1.0.0-rc.1 驗收報告

狀態：本地候選版，部分驗收完成；未宣稱正式上線。原始備份保持不變。

| 測試 | 結果 |
|---|---|
| JS/mjs 語法 | 38 檔通過 |
| HTML 引用及 inline JS | 34 項本地引用存在，inline JS 通過 |
| Python 語法 | 通過 |
| MouseTraderAI 模型 | A/B/C 特徵相容、8 組歷史 golden vectors（每組共 356 features）、非法模型／未收 K guard 通過 |
| 中軌及 HA/BB | 16 組 OHLC，與原始演算法及 chart_30d 非 CCI 欄位完全一致 |
| Chromium / Playwright | 1792×864、1366×768、760×420 原新對照；清單 S/CCI 移除，剩餘指標順序正確，未新增 7D/RR 欄；每尺寸 23 個可見 AI 圖示無重疊、0 pageerror |
| AI 互動 | long/short/wait、資料不足、卡片、品質顯示、RR 預覽開關不污染持久繪圖、冠軍 A→B 更新、手機卡片可捲動，使用 fixtures 通過 |
| Worker | 原行情代理、WS upgrade / upstream error、tickers、4H/1D、R2 settings/workspace/marks/drawings、revision conflict、空警報 cron、舊路由 404；模擬通過 |
| MCP | 23 項模擬測試通過（Pionex-only、WS/REST/R2 fallback、最新 trade、stale guard、CoinGlass 不使用代理估計） |

## 元素量測（px）
| 視窗 | 原右清單 → 新右清單 | 原自由清單 → 新自由清單 | 原圖表 → 新圖表 |
|---|---:|---:|---:|
|1792×864|331.52 → 255.52|331.52 → 257.52|1439 → 1515|
|1366×768|305 → 229|305 → 231|1040 → 1116|
|760×420|300 → 261|305 → 266|442 → 481|

測量來自 `verification/measurements.json`，截圖為 Chromium 真實渲染的合成行情 fixtures；不是實盤圖。原備份同一測資作為對照，不要求合成行情長相等同使用者 CKB 圖。Logo 使用指定 WebP 原圖。測試中無變動原 name/price 區塊寬度。

## 未驗證／限制
- Remote Desktop Commander 所有已列裝置離線，未在使用者電腦測試或寫入 Downloads。
- 環境的 Chromium URL 導航（本地 HTTP 與虛擬 HTTPS）皆被管理策略阻擋；使用原有 `page.set_content` 渲染測試可執行，正式 HTTP/HTTPS Pages 資源載入未實測。靜態引用已檢查存在。
- 未提供新 GitHub owner、Worker、正式 MouseTraderAI 連結與 secrets；未更動遠端服務、未發送真實 Telegram、未寫入真實 R2、未驗證即時行情／CoinGlass。不能標為正式可用穩定版。
- 未逐一完成每個原圖表操作、每個繪圖工具及日/週 Scanner 真實市場掃描的全功能驗收。以不修改原圖表核心與掃描公式降低風險。
- 原備份自動 RR 掃描為退役 stub；保留原手動工具與 AI RR 預覽，不新增掃描器。原 sector-flow cron 的 workflow 缺失，保留端點與程式，範本只啟用有效 cron。
- 保留原 R2 與 localStorage key、原 Worker URL 作遷移基準；必須確認正式設定後才開新頁同步。模型相容用的 S/CCI 計算仍存在於共用引擎，不再提供交易 UI 欄位。採自我程式碼審查，無獨立 reviewer。
