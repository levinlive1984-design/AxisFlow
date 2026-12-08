# AxisFlow MCP v1.0.0-rc.5（CMC 同步修正）

此版以 AxisFlow v1.0.0-rc.3 網站及既有 MCP 為基礎，共用 R2 日線、即時價格與根目錄 daily-sync.js，優先採用含今日真實開盤的 R2 OHLC，不因快取年齡重抓日線。保留原有九項工具、原始日線中軌與平均 K 計算、Pionex TRADE WS／同交易所 ticker 與 OHLC、CoinGlass 7D、CMC 恐懼貪婪、受保護的 watchlist 查詢。無新增 Cron。

## Cloudflare Dashboard 部署

1. Worker 名稱：`axisflow-mcp`。
2. Edit code → 用 `mcp/worker-dashboard.mjs` 全部覆蓋原本程式 → Deploy。此檔為獨立單檔，無外部 import，不需 npm 或 Wrangler。
3. Settings → Bindings：R2 bucket `JSON_BUCKET` → `axisflow-data`；Service binding `SSTATE_MARKET` → `axisflow`（Production）。沿用原變數名稱。
4. Settings → Variables：`UPSTREAM_BASE_URL` = `https://axisflow.levinlive1984.workers.dev`；既有 `ENABLE_PRIVATE_WATCHLIST`、`MCP_READ_TOKEN` 設定照舊，不需新增或修改。
5. 健康檢查 `https://axisflow-mcp.levinlive1984.workers.dev/health`；MCP URL `https://axisflow-mcp.levinlive1984.workers.dev/mcp`。
6. 不需設定 Telegram、GitHub、Callback Token 或 CoinGlass API Key 於 MCP Worker。主 Worker 原設定獨立保留。CMC 優先透過既有 SSTATE_MARKET Service binding 讀取與主網頁相同的 `/api/monitor/cmc-fear-greed/latest` 及 `/historical` 路由；若主 Worker 失敗，才嘗試 CMC 官方公開 API。不再存取獨立 CMC Worker。兩條路徑都失敗時不捏造資料。

## GitHub 原始碼同步

先前 rc.4 主網站及主 Worker 維持不變，將本次 rc.5 MCP 覆蓋包中的相對路徑覆蓋 GitHub，並將 `mcp/worker-dashboard.mjs` 貼入原有 `axisflow-mcp` Worker 部署。根目錄 `monitor-engine.js` 保持原版。需要重新生成 dashboard 檔時，從專案根目錄執行 `python mcp/build-dashboard.py`。Wrangler 使用 `mcp/wrangler.toml`。

`find_symbols` 現在直接搜尋統一的 Pionex PERP 清單（包含美股代幣），不再接受 `market` 參數。裸代碼別名仍可依完整派網清單解析，如 NVDA→NVDAX；已存在的精確代碼優先。R2 仍需要完整合約同步流程產生 `pionex/cache/monitor_universe.json`。

## 驗收

- `node mcp/test.mjs`：25 項通過。
- `TEST_DASHBOARD=1 node mcp/test.mjs`：同一組 25 項通過，直接測試單檔部署產物。
- `node mcp/test-shared-routes.mjs`：主 Worker 模擬上游路由測試通過。
- 正式網址：本地環境無法解析兩個 workers.dev 網域，未完成線上驗收。部署後須檢查實際 /health、MCP initialize / tools/list、真實 Pionex 行情與 CMC / CoinGlass 資料。
- MCP rc.5 專項測試：模組與 Dashboard 單檔各 7/7 PASS；原 25 項與 rc.4 即時同步 7 項各重跑兩種版本均通過。
- 本次只更新 MCP 至 rc.5，主網站與主 Worker 保持 rc.4，網頁版面不變。另參閱根目錄 `RC4_SYNC_REPORT.md`，包含共用資料測試、部署順序及限制。
