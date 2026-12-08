# MCP rc.6 驗收紀錄

基準：使用者上傳 AxisFlow-main (1).zip，網頁 rc.10、MCP rc.5，commit 70f445511eb8044205521026b1359f614baba9a9。

## 新增測試
- `node mcp/test-ma3.mjs` / `TEST_DASHBOARD=1 node mcp/test-ma3.mjs`：先在舊版驗證缺少 MA3 filter 時失敗，加入功能後通過。14種合成 OHLC 結構（由固定亂數種子及確定性樣本產生）、網站共用分類器精確比對、5%/20%、預設與每次呼叫隔離、四種篩選、個股詳細資料、日線缺口／過期、8種無效參數拒絕。
- `mcp/test-live-sync.mjs`：增加即時 WS 報價及同交易所 ticker 對共用 MA3 分類器的逐欄比對，以及換日缺資料拒絕。

## 回歸（Node.js v22.16.0）
- `mcp/test.mjs`（模組、Dashboard）：各25 PASS
- `mcp/test-live-sync.mjs`（模組、Dashboard）：各7 PASS
- `mcp/test-cmc-sync.mjs`（模組、Dashboard）：各7 PASS
- `tests/ma3-matrix.test.cjs`：19種結構與邊界、設定記憶 PASS
- `tests/ma3-palette.test.cjs`：六色、十形態、中性狀態 PASS
- `tests/indicator-parity.test.cjs`：16 OHLC 原指標一致 PASS
- `tests/mouse-core.test.cjs`：老鼠核心與上游 golden vectors PASS
- `tests/worker-storage.test.mjs`：主 Worker 模擬 R2 PASS
- `mcp/test-shared-routes.mjs`：主 Worker 模擬路由 PASS

所有上述腳本 exit 0。未更動網頁 CSS、HTML、UI 或主 Worker。網頁共用 MA3 模組僅使 CommonJS 與瀏覽器都可取得同一 global，分類內容原封不動。使用受控資料，未部署正式 Worker，也未進行策略勝率驗證。網站設定保留 LocalStorage；MCP 使用每次請求參數。
