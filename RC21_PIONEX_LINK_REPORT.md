# AxisFlow v1.0.0-rc.21 — 日 MA3 掃描器派網交易頁連結

基準：rc.18 完整原始 ZIP + rc.19、rc.20、MCP rc.7 覆蓋包。本次只改日 MA3 掃描器幣種超連結及版本、測試、報告；未修改主頁、週掃描器的業務功能，未修改 Worker、MCP 或行情來源。

- `PIONEX_DailyMA3_Scanner.html`：原 TradingView 圖表連結改為 `https://www.pionex.com/zh-TW/futures/{base}.PERP_USDT/Manual`，由原有 Pionex API symbol 移除 `_USDT_PERP` 取得 base，保留新分頁及 noopener noreferrer。CL 沿用原有 API 別名 WTI，因此導向 WTI.PERP_USDT；外站該別名是否有效尚未驗證。代幣化美股保留 X 尾碼，數字前綴保留。TradingView Scanner 資料源保持不變。
- 版本更新 rc.20 → rc.21；未改 MA3 判定、黃紫圓點、2px 色帶、掃描、排序、篩選、CSV、摩擦區或樣式。

## 2026-12-10 驗收
- 同一測試先在 rc.20 失敗：YGG 仍導向 TradingView。rc.21 重新執行通過。
- Playwright Chromium，受控 14 檔日 K／Scanner 行情，1366×768、1689×896、390×844；42 個派網 href、新分頁及安全屬性檢查通過。原版與新版欄寬、列高、內容一致；掃描、六態、2px 色帶、排序、Tooltip、CSV、摩擦區設定與篩選均通過。實際截圖另附。
- Windows Chrome Headless（Remote Desktop Commander，原始 ZIP SHA-256 一致）：實際 scanner 14/14 href 通過，實際鼠標點擊 YGG、NVDAX、CL，3/3 新分頁目標網址正確。外站頁面內容尚未完成載入確認（讀取時仍 about:blank）；僅確認導航目標，不宣稱交易頁可用。未下單或操作帳戶。
- 13 份 Node 測試程式及 app.js、config.js 語法檢查通過。MCP 既有 browser-parity 輔助腳本需 stdin，不單獨執行。
- 容器外站新分頁導航受限；正式 GitHub Pages、真實即時行情、派網交易頁完整載入及手機實機未驗證。

覆蓋 rc.20 專案根目錄，不需重新部署 Worker 或 MCP。
