# AxisFlow MCP

本模組由原 SStateMarketTerminal MCP 精簡。保留 Pionex 原交易對、WS 報價、同交易所 OHLC / ticker fallback、日線中軌與 HA、CoinGlass 7D、恐懼貪婪以及原 watchlist 查詢。移除舊 snapshot／機率、S/CCI 欄位及相關掃描參數；日線詳細資料仍有 HA/BB `chart_30d`。不使用其他交易所行情替代。

- Worker `worker.mjs`（Wrangler）或 `worker-dashboard.mjs`（Dashboard 單檔）。修改模組後執行 `python mcp/build-dashboard.py`（在專案根目錄）重新產生單檔。
- 更新 `wrangler.toml` 的 `UPSTREAM_BASE_URL`、service `SSTATE_MARKET` 與 `JSON_BUCKET`，指向已部署的 AxisFlow Worker 及原 R2。原 R2 公開美股清單為備援。
- MCP HTTPS 端點 `/mcp`。如需私有 watchlist，原機制要求 `ENABLE_PRIVATE_WATCHLIST=true` 及 `MCP_READ_TOKEN`，預設不開放。
- `node mcp/test.mjs` 和 `node mcp/test-shared-routes.mjs` 是模擬上游測試，不是已部署服務測試。詳細見根目錄 `TEST_REPORT.md`。
