# AxisFlow v1.0.0-rc.22 — Anchored Text 錨定文字

基準：本次上傳 AxisFlow-main (3)(1).zip，網頁 rc.21、MCP rc.9。

## 操作
1. 使用現有 T 文字工具，在圖表點選位置，選取該文字後開啟「文字設定」（也可雙擊文字）。
2. 在「文字定位方式」選擇一般文字（跟隨圖表）或錨定文字（固定視窗座標），設定文字、字體大小、色彩及對齊，按儲存。
3. 錨定文字儲存相對於圖表繪圖區左上角的 CSS 像素座標；圖表時間、價軸、K 線、週期及行情更新不再決定其位置。拖曳文字本身才會修改已儲存座標。若視窗縮小至容不下文字，顯示位置暫時限制在可見範圍內，並不覆寫原儲存座標。文字仍依原專案標的分開儲存。
4. 文字可切回一般模式；可用 Delete 刪除、Ctrl+Z 復原。既有一般文字維持時間／價格錨點。沿用原有 native Text 格式和本機/R2 繪圖儲存 API，無需新增或修改 Worker。

## 驗收
- Chromium / Playwright：1074×610、1366×768、390×844，實際 T 工具新增、文字設定、模式切換、滑鼠滾輪、拖曳圖表、價軸範圍、4H/1D/1W、行情重繪、拖曳文字、儲存記憶體資料及圖表卸載重建、切換標的、雙擊編輯、轉回一般文字、刪除及復原均通過。固定座標與尺寸變化小於 1 CSS px，移動文字測得 X -20 / Y +30 CSS px（公差 1px）。
- 原始完整主頁（HTML、CSS、JS，受控行情）：上述三種尺寸，新增文字與雙擊編輯實際點擊、原週期按鈕處理函式切換及重新掛載、價軸和時間軸變更後座標一致，無 JS 例外。手機測試使用原有按鈕收合遮住工具列的自由清單。設定卡原先窄窗有橫向裁切，修正後重新量測，對齊按鈕和色盤可完整顯示。
- 原版回歸：OHLC / 水平線 / 矩形 / RR / Fib 168 項，0 失敗；14 份 Node 測試腳本通過（含既有 MA3、掃描器、MCP、Worker 等）；另新增錨定文字 mock R2 往返測試通過。JS 語法檢查通過。
- 本次未修改 Worker、MCP、行情來源或交易判定。主頁、日掃描器版本及快取標記更新為 rc.22；MCP 保持 rc.9，MA3 規則未改。
- 測試為受控行情、模擬 R2、記憶體 localStorage 替身與圖表重新掛載，未驗證正式 GitHub Pages、正式 R2 寫入、真實行情、手機實機或整頁重開。獨立圖表測試的截圖為實際 Chromium 渲染，不代表正式行情。

## 覆蓋及測試
ZIP 根目錄直接覆蓋 rc.21 專案根目錄；不必重新部署 Worker 或 MCP。
- python tests/anchored-text-browser.py OUTPUT_DIR
- python tests/anchored-text-workspace.py BASE_PROJECT_ROOT NEW_PROJECT_ROOT OUTPUT_DIR
- node tests/worker-storage.test.mjs
