# AxisFlow v1.0.0-rc.13 — MA3 細線貼齊文字

基準：rc.11 原始 ZIP + rc.12 覆蓋 ZIP；僅修改指定 MA3 樣式與版本、測試、報告。
- 色帶由 4px 統一為 2px，取消圓角；天花板緊貼 MA3 文字行框上緣、地板緊貼下緣。文字垂直置中，保留字型自然留白，避免覆蓋字形。
- 市場雷達、自選清單、日 MA3 全市場掃描器、手機版同步。三種圓點位置、六色、接觸／缺資料、原演算法、資料源、欄寬、列高、Tooltip 與摩擦設定保留。週 MA3、Worker、MCP 不改。

## 實測
- Chromium / Playwright：rc.12 先因色帶 4px、文字不置中而失敗；rc.13 於 1366×768、1280×600、390×844、320×568 共 168 個元件通過框內、三方向、色帶 2px、與文字行框零間距等量測。實際截圖 144 條可見色帶在 DPR 1 全數為 2 個像素高；字形自然留白 1–2 像素。
- 主頁回歸：1366×768、1280×600、390×844 全數通過，面板、圖表與各欄位量測前後相同；六色、提示、摩擦設定、自選、警報、書籤通過。
- 日掃描器：1366×768、1689×896、390×844 全數通過；14 筆掃描、七欄欄寬、排序、篩選、提示、CSV、摩擦設定回歸通過。
- Node 測試 11 份全部成功，app.js/config.js 語法檢查通過。
- Remote Desktop Commander：使用使用者電腦 Downloads 中與對話附件 SHA-256 完全相同的兩份 ZIP，在獨立暫存目錄重建並以 Windows Chrome Headless 驗證 1366×768、390×844，主頁與掃描器共 84 個元件量測通過並截圖。9 個修改檔 SHA-256 與容器版本一致。
- 主頁及掃描器採受控行情測資；未驗證正式 GitHub Pages、真實行情、手機實機與本次無關的完整瀏覽器整合。未修改原始 ZIP 或遠端 GitHub。

## 重現
- python tests/ma3-frame-browser.py /path/to/output
- python tests/ma3-palette-browser.py /path/to/rc12 /path/to/rc13 /path/to/output
- python tests/daily-ma3-scanner-browser.py /path/to/output /path/to/rc12

覆蓋 ZIP 根目錄即專案根目錄，基準 rc.12，不需部署 Worker 或 MCP。
