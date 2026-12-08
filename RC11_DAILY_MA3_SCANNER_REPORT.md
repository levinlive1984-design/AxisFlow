# AxisFlow v1.0.0-rc.11 — 日 MA3 全市場掃描器結構矩陣

基準：AxisFlow-main (2).zip（主頁 rc.10，MCP rc.6）。

- 僅修改日線 Scanner、其計算接線與前端版本資訊；不改週線 Scanner、Worker、MCP、共用 MA3 判定或交易資料來源。
- 原第六欄「MA3與中軌差%」替換為 MA3 色塊、方向圓點及形態名稱；使用 AxisFlowMA3.points/classify 和 AxisFlowMA3UI.create/paint，色碼與 rc.10 一致。
- 原有七欄、預設平緩篩選、策略排序、現價與MA3差%、布林壓縮、日期與行情流程保留。新欄排序依結構色組及形態次序（剛上穿、上方摩擦、下方摩擦、上方遠離、剛下穿、下方遠離、接觸、缺資料），不是勝率排名。再次點擊反向排序；恢復策略排序不變。
- 沿用主頁同 origin LocalStorage 摩擦設定（5–20%，預設5%），監聽 storage 事件後就現有日線重新分類，不重新請求。最近22日日線有缺日或資料不足時，共用規則返回等待日線；其他掃描欄位仍顯示。
- CSV 移除 MA3與中軌差%，加入結構名稱、狀態代碼、形態代碼、方向、色碼、摩擦區設定。保留日中軌、日MA3、現價與MA3差%等原欄。
- 使用專案既有 axisflow-logo.webp；不需額外上傳資產。

## 驗收
- `node tests/daily-ma3-scanner.test.cjs`: 14 OHLC fixtures × 2摩擦門檻 × 今日替換／新增；共用引擎完整結果一致，含缺日與接觸。
- `python tests/daily-ma3-scanner-browser.py`: Chromium 1366×768、1689×896、390×844 通過：掃描14筆、六色實際CSS值、形態、標題、排序、Hover SVG及邊界、CSV實際下載解析、模擬storage事件5/20%重分類、原篩選、頁面不溢出。桌面與原始頁前後比較：六個保留欄位逐行文字一致、表頭37.5px及列高差≤1px，欄寬依新內容自動分配；新增圖例約增加48px垂直空間。手機保留原表格內水平捲動。
- 既有 indicator-parity 16組、ma3-matrix 19組、ma3-palette、mouse-core、worker-storage、MCP test.mjs 25項、test-cmc-sync、test-live-sync、test-shared-routes、test-ma3 模組版及 dashboard 版皆通過。
- MCP test-browser-parity.mjs 是需 stdin fixture 的獨立輔助工具，未單獨執行（未提供其配套輸入）。
- 瀏覽器用受控 OHLC/TradingView/Worker 資料及 inline 本地資產（測試環境限制直接導航）；storage 使用測試替身及事件，不宣稱真實跨分頁或正式全市場連線驗收。未部署線上網站；未驗證497檔實盤行情或策略勝率。

部署：覆蓋 ZIP 至 GitHub 專案根目錄，Pages 完成後重新整理。主 Worker、MCP 不需要重新部署。覆蓋包包含新版原始檔與可重現測試，不含測試行情資料或截圖。
