# AxisFlow v1.0.0-rc.9 — MA3 結構矩陣與系統設定

基準：使用者此次上傳的 `AxisFlow-main.zip`（v1.0.0-rc.8）。只覆蓋本包檔案；不需要重新部署 Worker / MCP，不變更 R2 keys、現有風險金額、繪圖或清單記憶。

## 規格
- 市場雷達及自由清單：原本的書籤、鈴鐺、報價、老鼠欄位保留；指標順序為中軌斜率 → MA3 → 平均K。
- 日 MA3 使用最近三根真實日 K 收盤價，與原本的日線投影共用資料；日布林帶沿用原 BB(20,2) 引擎，台灣 08:00 換日。盤中為動態預警，不是收盤確認。
- 六色：剛上穿 #92d050、上方遠離 #00b050、上方摩擦 #e2efda、剛下穿 #ff3333、下方遠離 #c00000、下方摩擦 #fce4d6。上方色帶在下，下方色帶在上。方向點左下＝今日 MA3 大於昨日，左上＝小於昨日，正中＝持平；深色底使用淺色圓點。
- 十種主形態：剛上穿、站上延續、高位轉弱、地板測試中、地板回踩轉強、剛跌破、下方深處、下方回升中、天花板測試中、天花板突破受阻。缺資料或完全接觸使用中性顯示；沒有足夠轉向證據時僅顯示附近上升／下降，不誤標成功回踩或受阻。
- 摩擦寬度 = (日布林上軌 − 日中軌) × 使用者設定值 / 100；不是固定價格乖離率。剛穿越優先；前一日碰觸摩擦區、先前下降且今日重新上升的地板回踩轉強，可保留至當日結束（即使當天已離開摩擦區）。接觸等於中軌時不硬判為交叉，依前一個非零方向辨別下一日交叉。
- 高 RR 三類（剛上穿、地板回踩轉強、天花板測試中）是觀察候選，不代表已計算出實際 RR 或歷史勝率；需搭配原有中軌及平均K、進場/止損/目標確認。
- 滑鼠移入 MA3 顯示固定定位的 SVG 結構示意與解說；亦可鍵盤聚焦或點擊。Esc 關閉。
- 原底部「繪圖」改成「設定」，沿用同一彈窗；新增 MA3 摩擦區滑桿，5～20%、步進 1%、預設 5%、恢復 5%，即時重新計算雙清單。僅新增專用 LocalStorage key `AxisFlow.ma3.friction.v1`，不寫 R2。

## 測試與量測
- `node tests/ma3-matrix.test.cjs`：19 種結構／邊界案例、跨價格尺度、BB 計算一致性、日線缺口、設定讀寫及重載，通過。
- `node tests/indicator-parity.test.cjs`：16 組原中軌及 HA/BB 指標對照，通過。
- `node tests/mouse-core.test.cjs`：老鼠模型／特徵／舊資料保護，通過。
- `node tests/worker-storage.test.mjs`：模擬 R2 設定、繪圖、警報、workspace 等，通過。
- `node mcp/test.mjs`：25 項通過；`mcp/test-cmc-sync.mjs`、`mcp/test-live-sync.mjs`、`mcp/test-shared-routes.mjs` 全數通過。
- `python tests/deployment-browser.py`：Daily / Weekly Scanner Worker 與 Pionex fallback 共 4 項通過（fixture）。
- `python tests/ma3-browser.py /path/to/rc8 /path/to/rc9 /path/to/screenshots`：Chromium/Playwright 1366×768、1280×600、390×844 皆通過。實際兩清單欄位順序、原報價寬度與列高、元素無重疊、hover 位置及文字、即時切換、恢復預設、LocalStorage、清單切換圖表、書籤、警報操作均有驗證；十種形態在桌面畫面上以固定測試資料驗證。桌面清單增寬 36px、手機增寬 21px，主圖相應縮窄，其他欄寬/列高不變。
- 測試截圖與外部資料以本機受控 fixtures 驗證，不是實際行情或真實 R2/Telegram/YouTube 線上操作。未執行正式網站發布、未回測策略勝率。

## 覆蓋方式
將 ZIP 內的檔案直接覆蓋 AxisFlow 專案根目錄（含新增 JS 與測試文件），無需重新設定現有 R2 / MCP。部署完成後重新整理頁面，確認底部顯示 v1.0.0-rc.9。
