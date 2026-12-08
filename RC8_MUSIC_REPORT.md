# AxisFlow v1.0.0-rc.8 — YouTube 音樂卡片

基準：使用者上傳 AxisFlow-main (3).zip + 先前交付 rc.6、rc.7 覆蓋包，對應使用者截圖 v1.0.0-rc.7。音樂來源：MusicPlayer_YouTubePlaylist-main.zip v1.2.1 RESTORED 的完整 index.html 與 MIT LICENSE。原版兩段 inline JavaScript 與原始附件逐字相同；只更換可見卡片標頭 AXISFLOW AUDIO SYSTEM。使用原 truckEmbed=1 協定，不重寫播放引擎。

## 部署
解壓後將所有檔案依原路徑覆蓋至 AxisFlow GitHub repo 根層；youtube-player/index.html 必須保留資料夾。原 Cloudflare Workers、R2、MCP、排程與 Secrets 完全不用更新。部署後重新整理頁面，確認 v1.0.0-rc.8。點底部紅色 YouTube LOGO 開啟原音樂卡片，依原操作匯入 YouTube 歌單。不預設或自動播放私人歌單。

## 變更
- 在恐懼與貪婪之後新增固定 34px YouTube 按鈕；恐懼與貪婪向左移一格。原時間及診斷順序不變。
- 原播放器按需載入同源 iframe，關閉保留 DOM 與播放狀態、不傳送 stop/pause；重新開啟復用同一 iframe。只接受來自該 iframe 的同源關閉訊息。
- 窄手機 <=630px 修正原本會蓋住 footer 按鈕的固定行情進度列，限制其可用寬度並省略過長文字。其餘交易版面與欄寬不變。
- 歌單依原 MusicPlayerDB IndexedDB 模式儲存；沒有新增跨裝置同步。相同 origin 的既有 MusicPlayerDB 可能共用資料。

## 實測
- Chromium / Playwright：1280x600、1366x768、390x844、760x420，底部順序、水平移位約 38–42px、按鈕中心命中、行情進度列與圖表工作列不遮擋、兩側清單及主圖尺寸相同（容許 1px）、播放器卡片邊界、無頁面橫向溢出。
- 四種尺寸皆以附件 README 的同一歌單網址測試，使用 199 首模擬曲目（非真實歌單內容）；下一首、暫停、繼續、卡片 X 關閉、LOGO 重開、同一曲目與模擬播放狀態保留、拒絕非該 iframe 的關閉訊息、恐懼與貪婪卡片開關、自由清單切換 ETH，均通過，無 pageerror。首次點擊才載入播放器，重開不重新建立 iframe。
- 原播放器單元測試 21/21（包含 3 個真正原版引擎測試；其餘為附件 core parser 測試）；原 AxisFlow 16 個指標 parity、MouseTrader A/B/C 與 golden vectors、Worker R2/Cron，均通過。MCP 模組與 dashboard 各 25 + 7 + 7 項，shared routes 另通過。
- 測試環境禁止正常 HTTP 導覽（localhost ERR_BLOCKED_BY_ADMINISTRATOR），YouTube DNS 解析失敗。因此測試採 set_content、srcdoc 與模擬 YouTube API / DB / 行情；測試才把 opaque origin postMessage target 換成 *，部署程式仍使用實際同源驗證。未測真實音訊、真實 IndexedDB 持久化、GitHub Pages 部署、手機實機或實際串流在卡片關閉後的持續性。YouTube 或瀏覽器可能限制嵌入、自動播放或背景播放。不可聲稱線上播放已驗收。
- 原 MCP test-browser-parity.mjs 需由既有 browser fixture 餵 stdin；未獨立執行該整合測試，本次未改任何 MCP 或行情公式。
- 本次無遠端修改。程式自查與實測，非獨立審查。
