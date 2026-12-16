# AxisFlow — Market Structure & Intelligence

目前版本：**v1.0.0-rc.42**：新增底部「美股攻防指數」按鈕，首次點擊才載入獨立 MRI 頁面，沿用恐懼與貪婪的 1020 × 660px 卡片上限。主 Worker、MRI Worker、資料來源、既有圖表均不修改。

歷史版本：**v1.0.0-rc.24**（全頁符號顯示統一取 Pionex `contract.symbol`，而非 `baseCurrency`）。本次驗收見 `RC24_PIONEX_SYMBOL_DISPLAY_REPORT.md`。

MCP 獨立版本：**v1.0.0-rc.10**（唯一 MA3 規則與網頁 rc.21 一致；新增獨立規則查詢）。部署見 `mcp/README.md`。

初始部署版本：**v1.0.0-rc.2**（新帳號連線候選版）。基準：使用者提供的 `SStateMarketTerminal-main (2)(2).zip`，Radar v2.3.1-rc.1。以原 Radar 作為根目錄，非重寫圖表。

## 功能與範圍
- 保留原 Pionex 行情、布林帶、日／週 MA3、平均 K、原 7D 清算界線、RR 繪圖、老鼠推論與信心評分、四圖工作區、繪圖、書籤、自由清單、價格警報及 R2 同步。
- 清單只有原有書籤、鈴鐺、幣種、老鼠、現價／漲跌、中軌、平均 K；不新增 7D/RR 欄。
- 移除舊主頁、舊訓練／機率、Signal Spotlight、CCI／S 交易介面和排序、HA＋CCI 雙黃 Scanner。舊模型相容引擎保留，以免破壞 C 冠軍模型。原本已退役的自動 RR 掃描仍為退役狀態，不重新發明。
- 保留既有同步格式、R2 object key 和本機 storage key；新 GitHub Pages origin 與舊 origin 的本機資料不共享，先保護原有雲端資料。

## 新帳號部署（v1.0.0-rc.2）
1. GitHub：`levinlive1984-design/AxisFlow`，Pages Source 選 GitHub Actions。既有行情同步 workflows 保留。
2. 主 Worker：`https://axisflow.levinlive1984.workers.dev`，R2 binding `JSON_BUCKET` → `axisflow-data`。使用已部署的 `cloudflare/worker.js`，唯一 Cron 為 `* * * * *`。不需要 GitHub PAT 或每日美股 dispatch。
3. Worker Variables：`ALLOWED_ORIGIN=https://levinlive1984-design.github.io`。Secrets：`CALLBACK_TOKEN`、`TELEGRAM_BOT_TOKEN`、`TELEGRAM_CHAT_ID`、`COINGLASS_API_KEY`（官方 7D API 所需；尚未配置）。不得將憑證寫入前端。
4. GitHub Actions repository secrets：`WORKER_BASE_URL=https://axisflow.levinlive1984.workers.dev`、`WORKER_CALLBACK_TOKEN`（與主 Worker `CALLBACK_TOKEN` 一致）。先手動執行一次 Pionex Monitor Universe + Kline Sync，確認合約清單成功寫入 R2，再執行 Pionex Monitor Watchlist Kline Refresh（如有需要）。
5. 原每日美股 workflow `.github/workflows/us-stock-symbol-sync.yml`及 `engine/us_stock_symbols_sync.py` 已退役。覆蓋 ZIP 不會自動刪除遠端檔案，請在 GitHub 手動刪除這兩份檔案。保留美股永續合約及原交易時段功能。
6. `config.js` 的新主 Worker URL 已設定。兩個 MA3 Scanner 預設從主 Worker 讀取 R2 日 K，若失敗仍沿用派網原 API。`publicR2Url` 預設留空，避免連到舊帳號或公開私人 R2。
7. `mouseChampionUrl` 暫留空，待確認新 MouseTraderAI `champion.json` 公開網址再填；同路徑的 `adaptive-confidence.json` 必須與模型一致。不假造模型。
8. MCP：使用 v1.0.0-rc.2 已交付模組；Worker 為 `axisflow-mcp.levinlive1984.workers.dev`，R2 binding `JSON_BUCKET`、service binding `SSTATE_MARKET` → `axisflow`。Dashboard 單檔 `mcp/worker-dashboard.mjs`。私人 watchlist 配置保留使用者已設定的環境變數；覆蓋 GitHub 原始碼不需要重新部署 MCP 或更動 Secrets。
9. 貪婪指數 Worker `cmc-fear-greed.levinlive1984.workers.dev` 已建立，CMC 429 問題待驗證。主 Worker CMC 代理路由保留。
10. 新 R2 不公開；既有主 Worker 個人 API 的身分驗證尚未新增，CORS 不是身分驗證。私人工作區保護須另行整合後才能聲稱安全。新 R2 不會自動繼承舊帳號的資料。
11. 線上驗收：`/api/health`、`/api/monitor/symbols`、行情與 K 線、Telegram 測試警報、跨設備繪圖與設定、MCP 實際工具、冠軍大腦。不要把本地模擬當作正式驗收。

## 測試
`TEST_REPORT.md` 記錄本次驗證結果及限制。Node.js 22：
```
node tests/mouse-core.test.cjs
node tests/indicator-parity.test.cjs
node tests/worker-storage.test.mjs
node mcp/test-shared-routes.mjs
node mcp/test.mjs
```
Chromium + Python Playwright 比對（需原版解壓資料夾）：
```
python tests/mouse-browser.py /path/to/SStateMarketTerminal-main /path/to/AxisFlow /path/to/test-output
```
本地瀏覽器測試採合成行情、模型和 R2 fixtures，不代表即時行情、正式大腦、真實 Telegram/R2 端到端驗收。正式 GitHub Pages 與 Worker 網址已提供，線上端到端測試尚未完成。
