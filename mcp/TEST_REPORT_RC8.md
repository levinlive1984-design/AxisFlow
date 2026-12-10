# MCP rc.8 驗收 — 2026-12-10

基準：使用者最後上傳 AxisFlow-main (2).zip，網頁 rc.21、MCP rc.7；SHA-256 0e0362f2b00b7520bb093e54bdff5cf573892fcf517136548a15a6f24b6cffa4。網頁版本及原始前端、指標、主 Worker 不變。

- 移除舊中軌 MA3 矩陣公開欄位、查詢參數、掃描條件、Health 雙版本及 initialize 舊介紹。保留原九個工具；唯一規則 `ma3_rule_version: web-rc.21`。保留新版 ma3_price_* API 命名，新增圓點位置、顏色及色帶位置。當日 MA3 不可用時 ma3 為 null。
- 模組版及重新產生的 Dashboard 單檔：六份 MCP 測試程式各自通過（其中 shared-routes 為主 Worker 回歸），涵蓋 initialize、tools/list、tools/call、health、16 個歷史形態資料、六態與接觸、資料缺失、休市、即時報價、429、日線換日、六態及混合篩選、拒絕舊參數、R2、WS、CoinGlass、CMC、私有清單權限等。
- 新的單一公開契約測試在原 rc.7 明確失敗（舊 ma3_friction_pct 仍公開）；新版兩產物通過。
- 7 份前端與主 Worker Node 測試程式通過（包含 scanner、指標、MA3 歷史策略與六態、Mouse、儲存；詳細見 log）。
- Chromium 使用原網頁 CSS、MA3 renderer、共用分類函式與受控日 K，主頁及日掃描器樣式、1366px / 390px 兩種尺寸各 7 態 × 9 欄，共 252 項比對，與模組及 Dashboard 兩產物一致。包含實際圓點顏色及位置量測。此為元件測試，非正式網站整頁測試；本次沒有修改前端樣式或功能。
- 兩種 JS 產物語法檢查通過；ZIP 逐檔覆蓋、CRC、未修改檔案核對通過。
- 限制：正式 MCP 尚未部署；本地測試為受控 OHLC/WS/R2，上游 429 及日 K 未更新並未修正；ChatGPT 工具定義需在部署後刷新。沒有修改 GitHub、正式 Worker、綁定或使用者原始檔案。

重現：`node mcp/test-ma3.mjs`、`node mcp/test-ma3-price.mjs`、`TEST_DASHBOARD=1 node mcp/test-ma3.mjs`、`python tests/mcp-ma3-display-browser.py /path/to/output`。
