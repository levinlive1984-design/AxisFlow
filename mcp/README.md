# AxisFlow MCP v1.0.0-rc.6 — MA3 結構矩陣（同步網頁 rc.10）

本次為 MCP 獨立版本更新（原 MCP rc.5 → rc.6），網頁維持 v1.0.0-rc.10；主 Worker、R2 設定及原有九項工具不變。共用根目錄 `ma3-matrix.js`、`monitor-engine.js`、`daily-sync.js`，不另外重寫 MA3 公式，也不增加行情請求。

## Cloudflare Dashboard 部署

1. 將 ZIP 內的相對路徑覆蓋 AxisFlow GitHub 專案根目錄（勿把 `mcp` 子資料夾展開到根目錄）。
2. Cloudflare → Workers & Pages → `axisflow-mcp` → Edit code。以 `mcp/worker-dashboard.mjs` 整份內容替換原程式，按 Deploy。單檔已內嵌依賴，不需 npm 或 Wrangler。
3. 保留原有 `JSON_BUCKET`（`axisflow-data`）、`SSTATE_MARKET`（`axisflow` Production）、`UPSTREAM_BASE_URL`、`ENABLE_PRIVATE_WATCHLIST`、`MCP_READ_TOKEN` 等設定；不新增金鑰、Cron 或 R2 寫入。不要覆蓋主 Worker。
4. 開啟 https://axisflow-mcp.levinlive1984.workers.dev/health ，應顯示 `version: 1.0.0-rc.6`、`ma3_rule_version: web-rc.10`、`ma3_friction_default: 5`。
5. ChatGPT 既有 MCP URL 不變：https://axisflow-mcp.levinlive1984.workers.dev/mcp 。部署後在 Apps/Plugins 的既有自訂 MCP 重新整理工具（或重新連接），確認 `tools/list` 取得新參數。
6. Wrangler 方式：在專案根目錄執行 `npx wrangler deploy --config mcp/wrangler.toml`（自行確認目標帳號與既有綁定）。重新產生單檔：`python mcp/build-dashboard.py`。

## 新功能（原有工具名稱不變）

`get_market_states`、`get_symbol_detail`、`scan_market_states` 都回傳 MA3 結構。`ma3_friction_pct` 可省略（預設5），或指定 5–20 的整數，基準為各標的自身日布林半帶寬，不是固定價格乖離百分比。設定僅對該次呼叫生效；網站 LocalStorage 與 MCP 沒有同步通道，若網頁改為10%，查詢時也指定10。以當日投影及前兩日資料判斷，台灣08:00換日。日期不連續、缺少當日有效日K或訊號過期時 MA3 顯示 missing，不列入 MA3 掃描。

| ma3_state | 色碼 | 色塊位置 | 語意 |
|---|---|---|---|
| cross-up | #FFD400 | 下方 | 剛上穿 |
| cross-down | #B06CFF | 上方 | 剛下穿 |
| above-far | #00E676 | 下方 | 上方遠離 |
| below-far | #FF3030 | 上方 | 下方遠離 |
| above-near | #C8EFC8 | 下方 | 上方摩擦（含已辨認的回踩轉強） |
| below-near | #FFC8DE | 上方 | 下方摩擦 |
| contact | #A0ADB9 | 中性 | 接觸中軌 |
| missing | #526578 | 中性 | 無有效訊號 |

`ma3_direction`: up 左下圓點、down 左上圓點、flat 持平、none 缺資料。`ma3_pattern` 細分 cross-up/cross-down/above-up/above-down/below-up/below-down/floor-test/floor-rebound/floor-up/ceiling-test/ceiling-reject/ceiling-down/flat/contact/missing。`ma3_details` 直接包含網站同一分類器的輸出（名稱、說明、解讀、色碼、方向、side、候選、相對半帶寬與價格數值）；`ma3_long_candidate` 只標示三種向上結構候選：剛上穿、地板回踩轉強、天花板測試中，不表示已計算賺賠比或勝率。`ma3_signal_usable` 與 `ma3_status` 標示資料是否可用及盤中暫定性。

## MCP 呼叫範例

查詢個股：
```json
{"symbol":"PEPE","type":"PERP","use_live":true,"ma3_friction_pct":5}
```
（工具：get_symbol_detail）

批次查詢：
```json
{"symbols":["PEPE","ALGO","ASMLX","AAVE","ADA","WIF","ARB"],"type":"PERP","use_live":true}
```
（工具：get_market_states）

篩選中軌下降走平、平均K黃、MA3 高關注候選：
```json
{"symbols":["PEPE","ASMLX","WIF","AAVE","ADA","ARB","ALGO"],"type":"PERP","midline":"flattening","average_k":"yellow","ma3_long_candidate":true,"ma3_friction_pct":5}
```
（工具：scan_market_states）

也可用 `ma3_state`、`ma3_pattern`、`ma3_direction` 精確篩選，例如 `ma3_pattern:"floor-rebound"`。同次多個篩選參數是 AND 條件；如需平緩及下降走平兩類，可分兩次查詢。掃描仍限原有每批30個標的，不增加掃描上限；私有 watchlist 仍需原授權。不使用跨交易所行情。

## 測試與限制

- 模組和 Dashboard 單檔均通過 `mcp/test-ma3.mjs`（14種 OHLC 形態、5/20% 逐欄精確一致、篩選、資料缺口、8項無效參數拒絕）。
- 原 MCP 25 項、CMC 7 項、即時同步 7 項均於兩種產物通過；網站 MA3、配色、原指標16例、老鼠核心、主 Worker 模擬儲存及路由亦通過。
- 網頁沒有視覺變更；本次不進行 Chromium 截圖。測試使用受控 OHLC、WS、R2 和上游模擬，並非正式 Worker 線上驗收。
- 正式 Worker 尚未部署；既有連線於開發前可回傳 MA3 數值但沒有六色分類。部署及重新整理工具後再確認線上結果。
- 原有 CoinGlass 7D（禁用代理）、CMC 恐懼貪婪及 Pionex 專用資料來源政策均不變。
