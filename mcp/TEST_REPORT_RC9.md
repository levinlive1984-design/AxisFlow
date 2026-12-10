# AxisFlow MCP rc.9 — MA3 規則自述

基準：使用者最後上傳的 AxisFlow-main (2).zip，網頁 rc.21，疊加 rc.8 MCP 覆蓋包。網頁、資料來源、分類演算法、主 Worker 與權限均不改。

- 本輪正式環境讀取：/health 為 MCP rc.8、web-rc.21，線上 tools/list 只有新三個 MA3 篩選參數；ChatGPT 當前工具定義仍是舊版。因此不把線上更新等同於客戶端工具快取更新。
- 新增 get_ma3_rules（無參數、唯讀、無外部請求）及 GET /ma3-rules。六態由原 classifyPrice 與 priceFields 產生，含公式、比較公差、框色、2px 色帶、圓點、接觸／缺資料及篩選參數。現有三個分析工具都附上 ma3_rules。即使行情缺失或 429，規則仍能閱讀；不捏造行情。
- 測試先於 rc.8 失敗（沒有規則工具），rc.9 模組與 Dashboard 單檔均通過。測試在模擬 429 的情境中驗證規則查詢完全不使用行情 API、分析工具全數缺資料時仍附規則、掃描不誤收缺資料、六態與原分類函式一致、HTTP 與工具回傳相同。
- 20 組 Node 測試通過（7 前端／主 Worker、6 MCP 各兩種產物、1 shared-routes），含新規則測試、舊六色欄位與參數拒絕測試。Chromium 使用網頁原 CSS、渲染器與受控日 K：主頁／掃描器 1366px 與 390px，各 7 態 9 欄，共 252 項比對通過（含兩種 MCP 產物一致性）；非正式整頁實測。最終 JS 語法及 ZIP 完整性通過。
- 限制：新版未部署至正式 Cloudflare；沒有 Cloudflare 部署授權工具，不修改正式帳戶或 GitHub。ChatGPT 舊工具快取須部署後刷新；真實上游 429 未修復，本次僅讓規則不依賴行情。

部署：以 mcp/worker-dashboard.mjs 整份覆蓋 axisflow-mcp 並 Deploy，保留既有綁定。Health 預期 version=1.0.0-rc.9、ma3_rule_version=web-rc.21；/ma3-rules 可獨立檢查。網頁版本維持 rc.21。
