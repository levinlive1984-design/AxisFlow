# AxisFlow MCP v1.0.0-rc.7 — MA3 雙矩陣同步（網頁 rc.19）

MCP rc.6 → rc.7，網頁維持 v1.0.0-rc.19。原有九個工具、Pionex 行情、R2、主 Worker 與舊 MA3／布林中軌欄位不變。直接重用根目錄 `ma3-matrix.js` 的 `priceBasis()` / `classifyPrice()`，不另外撰寫公式或調整網頁。

## Cloudflare Dashboard 部署

1. 將 ZIP 內的相對路徑覆蓋 AxisFlow GitHub 專案根目錄（勿把 `mcp` 子資料夾展開到根目錄）。
2. Cloudflare → Workers & Pages → `axisflow-mcp` → Edit code。以 `mcp/worker-dashboard.mjs` 整份內容替換原程式，按 Deploy。單檔已內嵌依賴，不需 npm 或 Wrangler。
3. 保留原有 `JSON_BUCKET`（`axisflow-data`）、`SSTATE_MARKET`（`axisflow` Production）、`UPSTREAM_BASE_URL`、`ENABLE_PRIVATE_WATCHLIST`、`MCP_READ_TOKEN` 等設定；不新增金鑰、Cron 或 R2 寫入。不要覆蓋主 Worker。
4. 開啟 https://axisflow-mcp.levinlive1984.workers.dev/health ，應顯示 `version: 1.0.0-rc.7`、`ma3_price_rule_version: web-rc.19`、`ma3_rule_version: web-rc.10`、`ma3_friction_default: 5`。
5. ChatGPT 既有 MCP URL 不變：https://axisflow-mcp.levinlive1984.workers.dev/mcp 。部署後在 Apps/Plugins 的既有自訂 MCP 重新整理工具（或重新連接），確認 `tools/list` 取得新參數。
6. Wrangler 方式：在專案根目錄執行 `npx wrangler deploy --config mcp/wrangler.toml`（自行確認目標帳號與既有綁定）。重新產生單檔：`python mcp/build-dashboard.py`。

## 新版現價 MA3 六態（優先用於對照網頁）

`get_market_states`、`get_symbol_detail`、`scan_market_states` 新增 `ma3_price_*` 欄位；`ma3_price_details` 是網頁分類函式原始輸出，包含現價、今日 MA3、前一根 MA3、位置、斜率、顏色、名稱及解讀。

| ma3_price_state | ma3_price_position | ma3_price_direction | 網頁色帶／圓點 | 解讀 |
|---|---|---|---|---|
| above-up | above | up | 綠底／左下 | 上漲趨勢 |
| above-flat | above | flat | 綠底／左中 | 等待方向 |
| above-down | above | down | 綠底／左上 | 有跌破可能 |
| below-up | below | up | 紅頂／左下 | 有突破可能 |
| below-flat | below | flat | 紅頂／左中 | 等待方向 |
| below-down | below | down | 紅頂／左上 | 下跌趨勢 |
| contact | equal | up/flat/down | 無色帶，保留圓點 | 等待方向 |
| missing | unknown | none | 無色帶、無圓點 | 等待資料 |

綠 `#92d050`、紅 `#ff0000`。`ma3_price_signal_usable` 才是新六態有效性，與舊 `signal_usable` / `ma3_signal_usable` 分開。日 MA3 需至少四根實際日 K（含今天），股票休市間隔不補假 K 棒；今日與上一根日 MA3 相等才是平緩。短歷史仍可分類新矩陣，舊指標缺資料時維持不可用；既有長歷史更新路線保留。當日真實 OHLC + 90 秒內有效當日報價，或 15 分鐘內未標舊的當日歷史觀察可分類；後者以投影日收盤為參考，不冒充即時成交。`ma3_price_reference_source` 標示參考來源，`ma3_price_value` / `ma3_price_previous_value` / `ma3_price_reference` 提供數值，`ma3_price_status` 標示盤中、過期或缺資料。當日尚無真實日 K 基礎時不由報價憑空補 K。網頁與 MCP 各自取得行情，只有相同輸入才保證相同分類。台北 08:00 換日；摩擦設定不影響新矩陣。

用 `scan_market_states` 篩選新六態：

```json
{"symbols":["INTCX","BTC","ETH"],"type":"PERP","use_live":true,"ma3_price_position":"above","ma3_price_direction":"up"}
```

也可直接使用 `"ma3_price_state":"above-up"`。三個新參數均採 AND 條件，可與原中軌、平均 K 和舊 MA3 結構混合。僅使用新六態篩選時，無須具備 40 根日 K 的中軌資料；混合舊條件時仍要求舊指標有效。`skipped_ma3_price_unavailable` 提供新矩陣不可用名單，不把 missing 當成訊號。原有 20/30 筆查詢上限不變。

## 舊版 MA3／布林中軌結構（相容保留）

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

## 舊版測試與限制（rc.6 歷史紀錄）

- 模組和 Dashboard 單檔均通過 `mcp/test-ma3.mjs`（14種 OHLC 形態、5/20% 逐欄精確一致、篩選、資料缺口、8項無效參數拒絕）。
- 原 MCP 25 項、CMC 7 項、即時同步 7 項均於兩種產物通過；網站 MA3、配色、原指標16例、老鼠核心、主 Worker 模擬儲存及路由亦通過。
- 網頁沒有視覺變更；本次不進行 Chromium 截圖。測試使用受控 OHLC、WS、R2 和上游模擬，並非正式 Worker 線上驗收。
- 正式 Worker 尚未部署；既有連線於開發前可回傳 MA3 數值但沒有六色分類。部署及重新整理工具後再確認線上結果。
- 原有 CoinGlass 7D（禁用代理）、CMC 恐懼貪婪及 Pionex 專用資料來源政策均不變。

## rc.7 驗收

見 `TEST_REPORT_RC7.md`。正式 MCP 尚未部署；請先替換 Dashboard 單檔並部署，再刷新既有 ChatGPT MCP 工具。
