# AxisFlow v1.0.0-rc.4｜主網頁與 MCP 共用日線資料

基準：使用者上傳 AxisFlow-main (1).zip，v1.0.0-rc.3。此 ZIP 僅提供差異檔案，沒有移除既有檔案。

## 更新內容

- 網頁、MCP 共用 `daily-sync.js` 的日線投影、平均 K、中軌斜率，保留原 `monitor-engine.js` 公式；以同一份 R2 近期日線為指標基底，網頁保留較長的歷史圖表與原來 MouseTrader 的獨立模型輸入。
- MCP 優先讀取現有 R2 及 Pionex TRADE WebSocket 即時價格，必要時以派網 ticker 報價更新；只要 R2 含今日真實日 K，就不因已保存 15 分鐘以上而額外抓日線 REST。當日 00:00 UTC 的真實 4H 日內首根亦可提供開盤。
- 保留真實日內高低價，不以昨收或當前成交價捏造今日開盤。缺少有效日線／報價時仍標示資料不足，掃描不納入不可靠指標。MCP 提供快取年齡、報價時間、即時報價是否套用、日內 OHLC 可能不完整等標記。
- 主 Worker 既有 `/api/monitor/klines` 新增 `cache_only=1`，純讀 R2，不呼叫交易所 API；MCP 可直接讀既有 R2 binding。
- R2 universe 優先於派網合約清單 REST；CoinGlass 7D 原上下界保持原樣，MCP RR 使用派網價格。兩個原有 GitHub 同步程式在 429 時至少等待 65 秒（較長 Retry-After 優先），原排程不變。
- 無新 Worker、Bucket、Token、Secret、Cron、視覺功能或私人驗證機制。原網頁 1D／4H 取得與補歷史功能保留；只減少 MCP 重複日線請求，而非停止網頁所有行情請求。

## 部署順序

1. Cloudflare 主 Worker `axisflow`：Edit code → 完整貼上 `cloudflare/worker.js` → Deploy。
2. Cloudflare MCP Worker `axisflow-mcp`：Edit code → 完整貼上 `mcp/worker-dashboard.mjs` → Deploy。此檔已內嵌共用引擎，不能以 `mcp/worker.mjs` 直接貼入單檔 Dashboard。
3. GitHub AxisFlow：將覆蓋包中的相對路徑（含 `.github/`）全部覆蓋原專案，保留其他檔案；讓原本 Pages workflow 部署。必要時 Ctrl+F5。所有既有 binding、Token、Secret 與排程照舊，不需重新初始化 R2。
4. 主 Worker `https://axisflow.levinlive1984.workers.dev/api/health` 與 MCP `https://axisflow-mcp.levinlive1984.workers.dev/health` 應均顯示 `1.0.0-rc.4`。主網頁左下角應為 `v1.0.0-rc.4`。
5. 使用既有 MCP 查 `get_market_states` (BTC, ETH, PEPE) 與網頁對照中軌、平均 K、最新價格。`indicator_quote_applied:true` 且 `signal_usable:true` 表示今日真實日線與有效報價已套用。查詢時同時核對 `quote_trade_at`、`indicator_as_of`。

## 本地驗收（2026-12-08）

- RED：舊版相同當日 R2 快取（3 小時）觸發額外日線請求；新測試預期 0，舊版實測 2，修正後為 0。
- `node mcp/test.mjs`：25/25 PASS；`TEST_DASHBOARD=1 node mcp/test.mjs`：25/25 PASS。
- `node mcp/test-live-sync.mjs`：7/7 PASS；`TEST_DASHBOARD=1 node mcp/test-live-sync.mjs`：7/7 PASS（R2 universe、WS、ticker、cache-only、429 批次冷卻、真實 4H 換日、cache miss）。
- `node mcp/test-shared-routes.mjs`：PASS。
- `node tests/worker-storage.test.mjs`：PASS（設定、繪圖、標籤、工作區、警報、每分鐘 Cron、行情及退役路由）。
- `node tests/indicator-parity.test.cjs`：16/16 PASS（既有中軌公式及 HA/BB 圖表一致）。
- `node tests/mouse-core.test.cjs`：PASS（A/B/C、8 組上游 golden timestamps × 356 特徵、收盤與過期防護）。
- `python tests/deployment-browser.py`：4/4 PASS（日／週 MA3 Scanner 正常 Worker 與派網備援）。
- `python tests/live-sync-browser.py <rc3原始目錄> <rc4目錄> <輸出目錄>`：Chromium 使用固定合成行情／R2/WS fixture 啟動原版及新版；1366×768、390×844 兩組各 13 個主要元素位置及尺寸差異均 <=1 px，無 pageerror。BTC、ETH、PEPE：每幣 10 個價格、MA3、布林、OHLC、斜率及 HA 欄位與 MCP RPC 結果一致，模組及單檔各 30 個欄位。截圖亦以人工檢視確認原有介面。fixture 不實作歷史分頁標記，截圖中原版與新版均可能顯示歷史補載提醒；部分手機窄版遮疊屬於原設計，本次不更改。
- 43 JS/MJS/CJS、8 Python、4 YAML 語法解析通過。生成的 Dashboard 單檔已重跑完整 MCP 測試。

## 限制

實際網路連線在本次容器 DNS 解析失敗（curl 6）；未向正式 Cloudflare / GitHub 推送，正式環境仍需使用者部署後查驗。測試證明同一組 OHLC 與報價輸入下計算一致，不保證不同時間點或獨立 WebSocket 連線觀察到的價格、日內極值完全相同。R2 當日真實開盤缺失且派網限流時仍會誠實標示不可用；本次不是繞過交易所限流，不能保證所有請求永遠沒有 429。CMC 429 不在此次修正範圍。無獨立審查代理，已由同一執行者進行程式 diff 與回歸自查。
