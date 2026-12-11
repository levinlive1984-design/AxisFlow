# AxisFlow v1.0.0-rc.24 — Pionex contract.symbol 顯示名稱一致化

**基準**：使用者最後上傳的 AxisFlow v1.0.0-rc.22，加上已驗收的 v1.0.0-rc.23 圖表置後移除覆蓋包。**僅交付相對專案根目錄的覆蓋檔**。

## 需求與實作

- 所有可見的幣種／標的簡稱，以官方派網合約欄位 `contract.symbol` 為準，去掉 `_USDT_PERP`；不以 `base`、`baseCurrency` 或 TradingView 別名作為**顯示名稱**。
- 經 2026-12-10 的 R2 派網合約清單核對，`LIT_USDT_PERP` 的來源別名為 `LIGHTER`，顯示須為 **LIT**；`WTI_USDT_PERP` 的別名為 `CL`，顯示須為 **WTI**。該合約清單讀取時已標示 stale；它是已驗證的對照資料，不是宣稱當下即時上市資料。
- `symbol-identity.js` 負責共用 canonical 名稱與原始別名對照。主頁市場雷達、自由清單、圖表標題／頁籤／無障礙標籤、Telegram 提醒、老鼠資訊、繪圖管理、日 MA3 Scanner、週 MA3 Scanner 均使用 canonical 顯示。
- 派網歷史資料／行情查詢使用原本合約 `LIT_USDT_PERP`，並保留原 TradingView 圖表代碼 `PIONEX:LIGHTERUSDT.P`。**舊存檔使用的內部工作區 id `LIGHTER` 不變**，確保原本的工作區、繪圖及自選記憶仍可載入。
- `cloudflare/worker.js` 與現有合約同步器更新合約清單欄位：`base` 代表從 `symbol` 派生的顯示簡稱，原始 `baseCurrency` 如與其不同則保留在 `source_base`，僅用來對照舊資料／TradingView 名稱；不新增資料源或排程。
- `mcp/pionex-contracts.mjs`、`mcp/worker.mjs` 與 Dashboard 版本同步支援舊名稱相容查詢，MCP 獨立版升級至 **v1.0.0-rc.10**。例：查 `LIGHTER` 應解析到 `LIT_USDT_PERP`。

## 功能與視覺測試（在本機受控行情下完成）

- `node --test tests/*.test.cjs`：7 個測試腳本全數通過（每日掃描器、指標、MA3、老鼠與新名稱解析）。
- `node tests/worker-storage.test.mjs`：通過，含舊 R2 `base` 正規化、Worker 原有儲存路由。
- `node mcp/test.mjs` 及 `TEST_DASHBOARD=1 node mcp/test.mjs`：各 **26/26 通過**。
- Chromium 主頁：**1366×768、390×844**，`LIGHTER → LIT`，圖表內部 ID 不變；繪圖管理的舊資料可開啟正確圖表。
- Chromium 主頁版面比較：**1366×768、1280×600、390×844**，圖表、清單及標題欄與 rc.23 基準的外框座標／尺寸差距均 ≤1px。
- Chromium 日線 MA3 Scanner：**1366×768、1689×896、390×844**，六色矩陣、資料排序、Hover、CSV、記憶設定及新合約連結均通過。
- Chromium 週線 MA3 Scanner：**1366×768、390×844**，`LIGHTER → LIT`、`CL → WTI`，原 TV 連結保留、派網日K合約代碼及 CSV 顯示一致。
- JavaScript 語法、Python 編譯、ZIP CRC、根路徑覆蓋及解壓後的核心測試通過。

## 部署與驗證限制

- Github Pages：將此覆蓋包解壓在 AxisFlow 專案根目錄，保留未改檔案。
- Cloudflare 原主 Worker：若要現有 R2 合約清單回傳 canonical `base`，需更新 `cloudflare/worker.js`；已存在的舊 `base` 資料在讀取時可正規化，不必清除 R2。
- MCP：若使用最新版名稱解析與別名相容查詢，需部署更新的 `mcp/worker-dashboard.mjs`，保留既有環境變數／Binding。不改其他 API 或策略。
- 瀏覽器驗收使用受控行情與模擬 R2／外部服務，**不代表正式 GitHub Pages、手機實機或全部 Pionex 交易對已完成實盤端到端驗證**。完整 live 列表及資料是否即時須以實際部署後的來源狀態為準。
