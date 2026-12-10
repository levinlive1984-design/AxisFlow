# AxisFlow v1.0.0-rc.17 — 原生十字線 OHLC 同步

基準：使用者上傳的 AxisFlow-main(2).zip（rc.15）加上已交付的 rc.16 覆蓋包。只修正左上 OHLC 同步；不變更原生引擎、行情、指標、繪圖價格格式器、RR 計算、樣式、Worker 或 MCP。

## 根因與修正
- rc.16 使用 crosshairMove 事件保存時間；原生引擎的 setCrosshairPosition/clearCrosshairPosition 可在不發出該事件時改變畫面上的十字線。完整主頁使用繪圖插件的原生接口重現：底部顯示 2026/11/21 08:00，左上卻仍顯示最新 K 棒。
- 使用既有引擎的實際可見十字線索引與時間軸 originalTime 讀取同一根 K 棒；每次圖表既有動畫迴圈同步，OHLC 資料沒有變化時不重建 DOM。保留事件監聽作相容備援。十字線消失顯示最新 K 棒，空白未來區顯示破折號。讀取現有內部接口，不修改 vendor/engine.js。
- HTML、設定、版本及 README 更新至 rc.17；圖表轉接器 cache-busting 同步更新。

## 2026-12-10 驗收
- Chromium / Playwright 完整主頁（原 HTML/CSS/JS 載入內容，受控行情）：1074×610、1366×768、390×844，63 項全部通過。同條件 rc.16 有 14 項失敗。最終版本標記更新後再跑 63 項通過。測試涵蓋原生無事件移動／清除、實際滑鼠、CTRL 吸附、行情更新、滾輪縮放、未來空白、離開圖表、4H/1D/1W K 棒及日線折線。手機取樣點選在未被清單遮擋的區域，沒有改動原排版。
- 11/21 08:00 的獨立測試 OHLC 為 58,500 / 60,120 / 57,000 / 59,650；以實際 Canvas 日期與左上數字核對。此為受控測資，非該日派網真實歷史價格。
- rc.16 既有 chart-price-browser.py 168 項全部通過（OHLC、水平線、矩形、多空 RR、Fib 價軸與縮放）。Windows Chrome Headless 用相同修正檔（SHA-256 c638999014407b0f82a7fd47e3c7d8a0dc673f309b0a052bfe3ffd3ed7a6ebef）實測 24 組（8 組既有 OHLC、8 組無事件十字線移動／清除、8 組繪圖價軸），全部通過。
- MA3 168 元件、日 MA3 掃描器 3 種視窗、主頁 live-sync-browser 布局與 BTC/ETH/PEPE 指標及 MCP 比對、11 份獨立 Node 測試通過。27 個 HTML defer 腳本路徑及新版轉接器快取參數核對通過。
- 限制：本環境禁止 HTTP 導航（ERR_BLOCKED_BY_ADMINISTRATOR），主頁測試使用實際原檔 HTML/JS/CSS 內嵌載入；未確認正式 GitHub Pages 快取、真實即時行情、R2 或手機實機。無法確認使用者原操作當時的實際事件序列，已重現同類錯誤並驗證根因路徑。沒有修改使用者的原專案或遠端 GitHub。

覆蓋 rc.16 專案根目錄即可，不需要部署 Worker 或 MCP。測試程式、記錄與截圖另附。
