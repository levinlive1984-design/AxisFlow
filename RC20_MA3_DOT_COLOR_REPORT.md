# AxisFlow v1.0.0-rc.20 — MA3 方向圓點同步平均K黃紫

- 基準：使用者上傳完整專案（rc.18）加上 rc.19 覆蓋包。
- 修改內容：將 MA3 六態矩陣的方向圓點顏色改為更直覺的平均K配色。
  - `左下角／上斜`：改為平均K黃 `#ffe448`
  - `左上角／下斜`：改為平均K紫 `#dcb9ff`
  - `左中／平緩`：維持中性白色 `#e1eaf2`
- 修改檔案：`style.css`、`PIONEX_DailyMA3_Scanner.html`。
- 保留不變：六態邏輯、綠底／紅頂、tooltip 文案、2px MA3 色帶、欄寬列高、OHLC 與繪圖修正。
- 驗收：以 Chromium headless 讀取實際 CSS，驗證 `up / down / flat` 三種方向的 `.ma3-dot` 計算顏色分別為 `rgb(255, 228, 72)`、`rgb(220, 185, 255)`、`rgb(225, 234, 242)`；另確認掃描器頁面內嵌 CSS 已同步同一規則。
