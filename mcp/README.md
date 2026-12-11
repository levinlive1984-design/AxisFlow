# AxisFlow MCP v1.0.0-rc.11 — MA3 規則自述

網頁維持 v1.0.0-rc.21；MCP 使用同一根目錄 `ma3-matrix.js` 的 `priceBasis()` / `classifyPrice()`。現價 MA3 六態是唯一公開 MA3 規則。原有九個工具，加上 `get_ma3_rules`；布林中軌斜率、平均K、行情來源、R2、CoinGlass 7D、CMC 及權限不變。

## Cloudflare 部署

1. 將覆蓋 ZIP 解壓到原專案根目錄，保留 `mcp/` 子資料夾。
2. Cloudflare → Workers & Pages → `axisflow-mcp` → Edit code。以 `mcp/worker-dashboard.mjs` 整份替換並 Deploy。單檔已內嵌依賴，不需要 npm 或 Wrangler。
3. 保留既有 `JSON_BUCKET`、`SSTATE_MARKET`、`UPSTREAM_BASE_URL`、`ENABLE_PRIVATE_WATCHLIST`、`MCP_READ_TOKEN` 等綁定及設定。不要替換主 Worker。
4. https://axisflow-mcp.levinlive1984.workers.dev/health 應顯示 `version: 1.0.0-rc.11`、`ma3_rule_version: web-rc.21`。不再回傳第二套規則版本。
5. MCP URL 維持 https://axisflow-mcp.levinlive1984.workers.dev/mcp 。在 ChatGPT 既有 MCP 設定刷新工具定義，確保取得新 `initialize` / `tools/list`。
6. 模組版使用原 Wrangler 專案及現有正式綁定；重新產生 Dashboard 單檔：`python mcp/build-dashboard.py`。

## 唯一 MA3 規則

| ma3_price_state | 現價位置 | MA3 斜率 | 色帶／圓點 | 解讀 |
|---|---|---|---|---|
| above-up | above | up | 綠底／左下黃點 | 上漲趨勢 |
| above-flat | above | flat | 綠底／左中白點 | 等待方向 |
| above-down | above | down | 綠底／左上紫點 | 有跌破可能 |
| below-up | below | up | 紅頂／左下黃點 | 有突破可能 |
| below-flat | below | flat | 紅頂／左中白點 | 等待方向 |
| below-down | below | down | 紅頂／左上紫點 | 下跌趨勢 |
| contact | equal | up/flat/down | 無色帶，保留斜率圓點 | 等待方向 |
| missing | unknown | none | 無色帶／無圓點 | 等待資料 |

色帶：綠 `#92d050`、紅 `#ff0000`。圓點：黃 `#ffe448`、白 `#e1eaf2`、紫 `#dcb9ff`，與網頁 rc.21 的 CSS 一致。`ma3_price_band_position`、`ma3_price_dot_color`、`ma3_price_dot_position` 直接提供顯示資訊；`ma3_price_color` 是色帶色碼（接觸、缺資料時為中性狀態色，不繪製色帶）。`ma3_price_details` 為共用分類器原始結果。`ma3` 為唯一有效當日 MA3 數值（與 `ma3_price_value` 同值）；不可用時為 null，不將舊日數值當成今日 MA3。

MA3 由最近三根實際日 K 收盤價（含今日有效現價）計算，與前一根日 MA3 比較；至少四根實際日 K，股票休市間隔不補假 K。台北 08:00 換日。`ma3_price_signal_usable` 是 MA3 有效性標記；`signal_usable` 是中軌及平均K等其他日線指標的獨立有效性標記。若當日有效 OHLC 不足或過期、報價不可用等造成 MA3 資料不足，回傳 missing。既有資料新鮮度檢查、真實日K基礎要求及 429 冷卻策略維持原樣，沒有為了消除 missing 而使用其他交易所或捏造 OHLC。相同資料輸入才保證與網頁相同結果。

## 規則查詢（不需要行情）

- `get_ma3_rules`：參數 `{}`，不連線至任何行情 API，完整回傳當前 MA3 公式、色帶、圓點、六態、接觸與缺資料、篩選參數。
- `GET /ma3-rules`：公開唯讀規則，與工具回傳一致。
- `get_market_states`、`get_symbol_detail`、`scan_market_states` 的成功回傳均附 `ma3_rules`，即使所有標的都缺行情或遭限流也能了解判定規則。若舊 ChatGPT 工具描述與規則衝突，以伺服器回傳為準。
- 部署後刷新既有 ChatGPT MCP 的工具清單。新的伺服器無法主動清除客戶端已快取的舊工具定義；刷新前可利用舊有 market states 工具取得完整規則，但新篩選參數仍需刷新才能正常選用。

## 呼叫

- `get_market_states`: `{"symbols":["BTC","ETH","INTCX"],"type":"PERP","use_live":true}`
- `get_symbol_detail`: `{"symbol":"INTCX","type":"PERP","use_live":true}`
- `scan_market_states`: `{"symbols":["BTC","ETH","INTCX"],"ma3_price_position":"above","ma3_price_direction":"up"}`，或 `"ma3_price_state":"above-up"`。

三個 MA3 篩選欄位採 AND，可與 `midline`、`average_k` 混合；僅使用 MA3 篩選時不要求完整布林中軌歷史。MA3 缺資料不符合任何 MA3 篩選。`skipped_ma3_price_unavailable` 提供不可用名單。原有 20/30 筆查詢上限不變。

rc.7 的舊六色公開欄位及參數已退役。任何曾呼叫舊參數的自動化需改用上述三個新參數；舊參數會明確拒絕。網頁內部歷史策略程式保留，並未改動任何網頁檔案。

## 驗收

見 `TEST_REPORT_RC9.md`。本地測試通過；尚未部署正式 Cloudflare Worker，也未刷新 ChatGPT 工具。上游真實行情限流問題未在本次改動範圍內。

## rc.10：合約代碼顯示一致性

所有對外回傳幣種短代碼以 `contract.symbol.replace(/_USDT_PERP$/, "")` 產生，不使用 `baseCurrency` 或舊 `base` 作為顯示名稱。舊 R2 的 `base` 僅作 `source_base` 別名查詢，允許 LIGHTER → `LIT_USDT_PERP`，不破壞舊查詢；正式回傳 `symbol` 一律為派網原生合約碼。部署本次 MCP 請重新上傳 `mcp/worker-dashboard.mjs`。
