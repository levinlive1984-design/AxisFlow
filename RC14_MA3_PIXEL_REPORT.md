# AxisFlow v1.0.0-rc.14 — MA3 像素級等粗細線

基準：原始 rc.11 ZIP + rc.12 + rc.13 覆蓋 ZIP，101 個檔案逐檔核對完全相同。只修改 MA3 視覺渲染、版本標記與驗收測試。

## 修正
- CSS 2px 色帶遇到分數裝置像素比例、不同列位置時可能產生不同厚度。改用 SVG rect 與 crispEdges，線高依 devicePixelRatio 量化為最接近 1 CSS px 的整數實體像素（至少一像素）。標準 DPR 1 為 1 實體像素；高 DPI 為相應整數像素。縮放／螢幕切換時更新，色帶仍緊貼文字行框，不重排列。
- 主頁市場雷達、自選清單、日 MA3 全市場掃描器及手機版共享修正。保留六色、左上／左中／左下圓點、接觸與缺資料、提示、摩擦設定、欄寬與列高；不改指標、資料源、Worker、MCP 或週掃描器。
- 更新 HTML 對 CSS、共用 MA3 UI 腳本及版本檔的快取參數，避免部署後沿用舊樣式。

## 2026-12-09 實際驗收（Chromium / Playwright）
- rc.13 負向對照：48 組像素測試中 45 組不符合新標準（分數比例出現不同純色像素厚度），退出碼 1；rc.14 同一測試 48 組全數通過，退出碼 0。桌機 1366×768 與手機寬 390×844、主頁兩個清單及日掃描器，DPR 1、0.67、0.8、0.9、1.1、1.25、1.5、1.75、2、2.5、3，再切回 1；864 條色帶、每條三個水平取樣點，厚度一致且與文字行框間距符合公差。
- 168 個元件幾何檢查通過：1366×768、1280×600、390×844、320×568，框內、色帶位置、字框、三方向圓點、缺資料／接觸狀態。
- 主頁全頁回歸：1366×768、1280×600、390×844 通過；前後面板、列、欄、圖表量測一致；六色十形態、Tooltip、摩擦設定 5/20% 與重置、自選、警報、書籤均通過。此前手機測試被中斷，本輪完整重跑成功。
- 日掃描器全頁：1366×768、1689×896、390×844 通過；14 筆掃描、顏色、七欄尺寸、排序、篩選、提示、CSV、設定保存。
- 11 份獨立 Node 測試與三份 JS 語法檢查通過。MCP browser-parity 輔助工具需 stdin，單獨誤跑無輸入報錯；以其正式 live-sync-browser 配套測試重新執行，主頁桌機／手機布局及 BTC ETH PEPE 瀏覽器對兩版 MCP 的十項數值一致，全部通過。
- 本輪使用受控行情、CDP 模擬裝置像素比例及手機視窗；不等同正式 GitHub Pages、實際瀏覽器 UI 縮放操作、手機實機或真實即時行情驗證。未更動遠端 GitHub。

## 重現
在專案根目錄執行：
- python tests/ma3-pixel-browser.py /path/to/pixel-output [optional baseline root]
- python tests/ma3-frame-browser.py /path/to/frame-output
- python tests/ma3-palette-browser.py /path/to/rc13 . /path/to/main-output
- python tests/daily-ma3-scanner-browser.py /path/to/scanner-output /path/to/rc13
- python tests/live-sync-browser.py /path/to/rc13 . /path/to/live-output

覆蓋包以 rc.13 為基準，根目錄即專案根目錄，無須重新部署 Worker 或 MCP。
