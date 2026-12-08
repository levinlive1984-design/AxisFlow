# AxisFlow v1.0.0-rc.2 新帳號連線覆蓋包

以 rc.1 完整 ZIP、已交付的主 Worker JS、MCP rc.2 ZIP 為基準，沒有重新設計介面或指標。

## 上傳與刪除
將此 ZIP 內容依原目錄覆蓋 GitHub AxisFlow main；不含憑證、不需要重建 R2 或重新貼上 Worker。若 GitHub 上已有自行修改，先比較差異，尤其是 config.js 的冠軍大腦網址。手動刪除退役檔案：
- `.github/workflows/us-stock-symbol-sync.yml`
- `engine/us_stock_symbols_sync.py`

其他 4 個原 Actions 不變。初次建立 R2 後執行一次 Pionex Monitor Universe + Kline Sync；確認成功後開啟 `/api/monitor/symbols` 檢查完整清單及來源時間，然後再測試自由清單。

## 這次測試
- `node tests/mouse-core.test.cjs` PASS；8 組歷史向量、A/B/C 模型。
- `node tests/indicator-parity.test.cjs` PASS；16 組中軌及 HA/BB 對照。
- `node tests/worker-storage.test.mjs` PASS；模擬 R2 讀寫及每分鐘排程。
- `node mcp/test-shared-routes.mjs` PASS；模擬共用路由。
- `node mcp/test.mjs` 25/25 PASS；`TEST_DASHBOARD=1 node mcp/test.mjs` 25/25 PASS。
- `python tests/deployment-browser.py`：Chromium 日／週 MA3 各兩項，共四項 PASS，新 Worker / 原派網 API 備援；不請求舊 R2。瀏覽器導航遭環境阻擋，改用 set_content 內嵌原 HTML/JS 與模擬 fetch，並非實際網域測試。

## 限制
GitHub 連接器 403（帳號 suspended），未直接讀取或修改遠端 repository。無法從目前環境直接驗證新 Worker 或新 MouseTraderAI 網址。老鼠冠軍網址留空，CMC 429、CoinGlass API Key、Telegram 真實通知與 R2 實際同步、私人工作區身分驗證尚待處理。此次不修改 UI CSS 或核心算法；未重跑全部主頁視覺測試。R2 公開直讀備援改為可選，預設關閉，原 Worker R2 路徑和派網官方備援保留。
