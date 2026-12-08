# AxisFlow — Market Structure & Intelligence

版本：**v1.0.0-rc.1**（獨立遷移候選版）。基準：使用者提供的 `SStateMarketTerminal-main (2)(2).zip`，Radar v2.3.1-rc.1。以原 Radar 作為根目錄，非重寫圖表。

## 功能與範圍
- 保留原 Pionex 行情、布林帶、日／週 MA3、平均 K、原 7D 清算界線、RR 繪圖、老鼠推論與信心評分、四圖工作區、繪圖、書籤、自由清單、價格警報及 R2 同步。
- 清單只有原有書籤、鈴鐺、幣種、老鼠、現價／漲跌、中軌、平均 K；不新增 7D/RR 欄。
- 移除舊主頁、舊訓練／機率、Signal Spotlight、CCI／S 交易介面和排序、HA＋CCI 雙黃 Scanner。舊模型相容引擎保留，以免破壞 C 冠軍模型。原本已退役的自動 RR 掃描仍為退役狀態，不重新發明。
- 保留既有同步格式、R2 object key 和本機 storage key；新 GitHub Pages origin 與舊 origin 的本機資料不共享，先保護原有雲端資料。

## 重新部署（先設定再開頁）
1. 建立新 GitHub repository `AxisFlow`，將本 ZIP **根目錄**的所有檔案（含 `.github`、`.nojekyll`）放到 `main`。沿用原版 Pages deploy workflow：Settings → Pages → Source: GitHub Actions。沒有新增分析排程。已有的兩個行情快取 Actions 排程原樣保留。
2. Cloudflare：先確認原 Worker/R2 是否可存取，備份原 bucket 及 Worker 版本；不要刪除原 bucket 或清空任何資料。用 `cloudflare/worker.js` 更新原 Worker（最短路徑），或另建 Worker。`cloudflare/wrangler.toml.example` 為設定範本；如採 Wrangler，複製為 `cloudflare/wrangler.toml` 後，填實際 Worker 名稱、GitHub owner/repo、Origin 及原 R2 bucket 名稱。`JSON_BUCKET` binding 必須指向原有資料 bucket。Cloudflare Dashboard 可直接部署單檔 JS。
3. Worker Variables：`GITHUB_REPOSITORY=新帳號/AxisFlow`、`GITHUB_BRANCH=main`、`ALLOWED_ORIGIN=https://新帳號.github.io`（實際 origin 不含 `/AxisFlow/`）。Secrets：`GITHUB_TOKEN`（能 dispatch 新 repo 的 Actions）、`CALLBACK_TOKEN`（同下一步）、`TELEGRAM_BOT_TOKEN`、`TELEGRAM_CHAT_ID`，以及原本使用的 `COINGLASS_API_KEY`（若原 7D 服務需要）。不要將憑證放入 GitHub Pages、ZIP 或前端 config。
4. GitHub Actions Secrets：`WORKER_BASE_URL`（實際 Worker HTTPS URL）、`WORKER_CALLBACK_TOKEN`（須和 Worker 的 `CALLBACK_TOKEN` 相同）。保留原行情快取 workflows。手動執行 US-stock Symbol Sync Runner 確認 R2 更新。Worker Cron 保留 `* * * * *`（價格警報）及 `1 0 * * *`（台北 08:01 美股清單）。舊訓練與主頁分析 cron 移除。原 `31 13 * * *` 分支原先依賴 `sector-flow.yml`，但本次原始 ZIP 沒有該 workflow；保留既有 sector-flow 讀取端點及程式，範本不啟用這個失效 dispatch。若你另有原 workflow，再恢復對應設定。
5. 前端 `config.js`：將 `workerUrl` 改成已驗證的 Worker URL（原網址暫留作遷移基準）；`mouseChampionUrl` 填寫新 MouseTraderAI 專案的實際 `champion.json` 公開 HTTPS 網址（目前故意留空，避免依賴被停用帳號）。同路徑應提供 `adaptive-confidence.json`，與冠軍模型 ID、存檔時間及權重一致。未配置前不會假造老鼠推論。
6. MCP：`mcp/worker.mjs` + 模組可使用原 Wrangler 部署；Cloudflare Dashboard 單檔版為 `mcp/worker-dashboard.mjs`。`mcp/wrangler.toml` 的 UPSTREAM_BASE_URL、service binding（SSTATE_MARKET）和 bucket 名稱依實際部署設定；原私有 watchlist 預設關閉。MCP 端點 `/mcp`；需更新舊外掛與自動化任務的工具欄位，已退役 S/CCI 與舊機率工具不再提供。請參考 `mcp/README.md`。
7. 驗證 `GET /api/health`、市場行情、CoinGlass、R2 繪圖/設定/書籤/工作區、老鼠冠軍讀取，以及 Telegram 自訂測試警報。注意：不要讓兩個 Worker 同時對同一 R2 bucket 執行價格警報 cron，以免重複通知。遷移確認後才停用舊 cron。沿用舊 API 的共用工作區權限模型；CORS 不是身分驗證，如需私有資料請於部署端設置存取控制，且驗證前端及 MCP 相容性。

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
本地瀏覽器測試採合成行情、模型和 R2 fixtures，不代表即時行情、正式大腦、真實 Telegram/R2 端到端驗收。正式 GitHub Pages URL、Worker 設定和新憑證尚未提供/部署。
