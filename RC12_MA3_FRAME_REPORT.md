# AxisFlow v1.0.0-rc.12 — MA3 統一框內顯示

基準：使用者提供的 `AxisFlow-main(1).zip`（rc.11）。

## 修改範圍
- 主頁市場雷達、自由清單與日 MA3 全市場掃描器：將邊框及底色由 `.ma3-text` 移至 `.ma3-tile`，色帶內縮 1px，文字與圓點分區；上升／持平／下降圓點統一在左下／左中／左上。保留手機原欄寬與字級，使用較小圓點和間距。
- 保留六色、地板／天花板、接觸（無色帶、灰框）、缺資料（無圓點及色帶）、Tooltip、5–20%摩擦設定及原本全部判定。`ma3-matrix.js`、`ma3-matrix-ui.js`、`daily-ma3-engine.js`、週掃描器、Worker、MCP、行情來源未改。
- 兩頁的 MA3 CSS 使用相同規則；手機僅主頁縮小圖示。其餘欄位、清單與圖表布局不變。版本及 CSS 快取參數更新。

## 驗收證據（Chromium / Python Playwright）
- 新測試 `tests/ma3-frame-browser.py`：原版先因外框 0px、子元素不在框內而失敗；修改後 4 種尺寸 × 主頁兩清單與掃描器 × 14 狀態樣本，共 168 個元件全部通過。檢查實際 DOM 邊界、三方向、文字溢出、地板／天花板位置、接觸及缺資料。
- 主頁既有 `tests/ma3-palette-browser.py`：1366×768、1280×600、390×844 全部通過。原版與新版各面板、列高、圖表、欄位量測一致；六色、十種形態、兩清單鏡像、設定5/20%與重設、滑鼠提示、自由清單切換、警報與書籤通過。此完整主頁回歸在版本標記更新前進行；版面 CSS 相同。
- 日掃描器 `tests/daily-ma3-scanner-browser.py`：1366×768、1689×896、390×844 最終版通過。14 筆掃描結果、七欄文字與欄寬前後一致，列高差≤1px；六色、框內量測、排序／重設、提示、CSV、摩擦設定變更、篩選均通過。手機保留原表格內水平捲動。
- Node 測試：`tests/*.test.cjs`、`tests/*.test.mjs`、`mcp/test.mjs`、`mcp/test-cmc-sync.mjs`、`mcp/test-live-sync.mjs`、`mcp/test-shared-routes.mjs`、`mcp/test-ma3.mjs` 共11份全部成功（實際為 5 份 cjs + 1 份 mjs + 5 份 MCP）。`node --check app.js`、`node --check config.js` 通過。
- 未重跑所有與本次 CSS 無關的瀏覽器整合腳本；MCP stdin 輔助工具未單獨執行。使用既有受控行情、模型、Worker 及 storage fixture；未驗證正式 GitHub Pages、真實行情、手機實機、真實跨裝置同步。Remote Desktop Commander 已連線並確認 Chrome 存在，但 Downloads 沒有指定原始 ZIP，故使用對話上傳的原始 ZIP 及容器 Chromium，未直接在使用者電腦儲存檔案。

## 重現
```
python tests/ma3-frame-browser.py /path/to/component-output
python tests/ma3-palette-browser.py /path/to/rc11 /path/to/rc12 /path/to/main-output
python tests/daily-ma3-scanner-browser.py /path/to/scanner-output /path/to/rc11
```

覆蓋 ZIP 根目錄為專案根目錄，不需部署 Worker 或 MCP。原始專案與遠端 GitHub 未修改。
