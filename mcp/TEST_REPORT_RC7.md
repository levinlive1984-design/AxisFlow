# AxisFlow MCP v1.0.0-rc.7 — MA3 雙矩陣同步驗收

基準：使用者原始 rc.18 ZIP + 已交付 rc.19 覆蓋包。網頁版本維持 rc.19；MCP 獨立版本 rc.6 → rc.7。

## 實作
- MCP 模組版直接匯入網頁既有 ma3-matrix.js；Dashboard 單檔以原 build-dashboard.py 內嵌同一份函式。網頁分類器與 rc.19 基準 SHA-256 完全一致。新舊矩陣各自版本標記：ma3_price_rule_version=web-rc.19，ma3_rule_version=web-rc.10（相容舊中軌結構）。
- get_market_states、get_symbol_detail、scan_market_states 回傳 ma3_price_*；scan_market_states 新增 ma3_price_state、ma3_price_position、ma3_price_direction，支援 AND 組合與舊條件混合。新矩陣不受摩擦設定影響；接觸、缺資料、休市缺口按網頁分類函式處理。
- 新矩陣至少四根實際日 K（含當日），其資料有效性獨立於需更長歷史的中軌／平均K等舊指標。原 40 根歷史更新路線保留；短歷史也可獨立分類新矩陣。即時成交／同交易所報價需當日且新鮮（90 秒內）；沒有可用報價時，允許新鮮（15 分鐘內）的當日日線投影收盤作為明確標記的參考值，不能當成即時成交。沒有當日真實 OHLC 基礎時拒絕產生新訊號。兩套矩陣各有 signal_usable 欄位；僅有新矩陣篩選時不因舊指標不足而拒絕有效新訊號。既有 Pionex/R2/Worker 路線不變。

## 實測
- 新 MCP 測試先在原版執行，因缺少新六態欄位而失敗；新版模組及 Dashboard 版皆通過六態、接觸、休市、缺資料／過期、WS 投影、篩選及新舊 AND、摩擦設定獨立、health 與 schema 測試。
- Node.js 最終回歸：根目錄 7 份測試、MCP 5 份測試各執行模組及 Dashboard 兩種產物，另 1 份共享 Worker 路由測試；共 18 次測試程式執行全部成功。每種 MCP 產物原有 25 項 RPC 驗收、7 項即時同步、原 MA3 14 種形態與 CMC 測試均通過。兩種 Worker 語法檢查通過。
- Chromium/Playwright 完整網頁 1366×768 與兩種 MCP 產物（受控行情）：BTC、ETH、PEPE，每個 15 個欄位（包含完整 MA3 新矩陣及實際 DOM 色彩／方向／狀態）一致，共 90 欄比對通過；桌機布局比對通過。初次測試在 UI 刷新前讀取舊 DOM，已改為在同一瀏覽器任務內先執行實際渲染，再讀取結果。
- 手機 390×844 全頁回歸逾時，沒有取得新版手機完整回歸結果。本次無產品前端 JS、HTML、CSS 或排版修改。未驗證手機實機、正式 Worker 部署、正式 MCP schema 刷新、真實即時行情同步；兩者獨立取價時仍可能因時間差產生狀態差異。所有測資為受控行情，不冒充實際市場觀測。

## 部署
覆蓋 rc.19 專案。Cloudflare Workers & Pages → axisflow-mcp → Edit code，將 mcp/worker-dashboard.mjs 整份替換並 Deploy，保留原綁定。/health 應回傳 version=1.0.0-rc.7、ma3_price_rule_version=web-rc.19、ma3_rule_version=web-rc.10。刷新 ChatGPT 既有 MCP 工具，URL 不變。主 Worker 不必部署。正式環境未由本次任務變更。
