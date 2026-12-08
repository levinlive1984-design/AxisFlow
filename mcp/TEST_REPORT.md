# AxisFlow MCP rc.2 回歸測試（模擬上游）

Node v22.16.0。以下為同一套測試執行於模組與 Cloudflare Dashboard 單檔的結果；並非 50 種不同測試。正式服務 DNS 在此環境無法解析，未驗證線上服務。沒有修改使用者雲端設定。

## Module
```text
PASS MCP AxisFlow healthy
PASS MCP tool list contains Pionex WS quotes
PASS R2 original Pionex universe when official rate limits
PASS retired stock-only R2 is never used
PASS unified symbol lookup includes Pionex stock token
PASS bare NVDA lookup -> NVDAX real pair
PASS new CMC route and no retired endpoints
PASS MCP initializes with new brand and no separate market selector
PASS real websocket uses same relay and trade topic
PASS Pionex quote alias NVDA resolves to NVDAX
PASS market states source Pionex-only even when main Worker OHLC 404
PASS live quote updates same-day K line but not prior historical days
PASS original engine daily indicator identical to same OHLC with newest trade
PASS WS no trade uses SAME Pionex REST tickers and labels them non-live
PASS WS and ticker both unavailable never fabricate live quotes
PASS yesterday R2 OHLC is marked stale and not accepted into scan
PASS no OHLC / R2 / API => unavailable not Gate proxy
PASS CL uses exact Pionex WTI pair only
PASS unknown symbol NOT guessed to other exchange
PASS scan rejects stale results and still returns original indicators on valid row
PASS CoinGlass estimated price proxy OFF by default
PASS Pionex WS failure has typed warning
PASS never call third-party scan or spot proxies during scan
PASS service binding routes same-account WS and OHLC without public 404
PASS service binding ticker fallback stays on Pionex
TOTAL 25 PASS
```

## Dashboard bundle
```text
PASS MCP AxisFlow healthy
PASS MCP tool list contains Pionex WS quotes
PASS R2 original Pionex universe when official rate limits
PASS retired stock-only R2 is never used
PASS unified symbol lookup includes Pionex stock token
PASS bare NVDA lookup -> NVDAX real pair
PASS new CMC route and no retired endpoints
PASS MCP initializes with new brand and no separate market selector
PASS real websocket uses same relay and trade topic
PASS Pionex quote alias NVDA resolves to NVDAX
PASS market states source Pionex-only even when main Worker OHLC 404
PASS live quote updates same-day K line but not prior historical days
PASS original engine daily indicator identical to same OHLC with newest trade
PASS WS no trade uses SAME Pionex REST tickers and labels them non-live
PASS WS and ticker both unavailable never fabricate live quotes
PASS yesterday R2 OHLC is marked stale and not accepted into scan
PASS no OHLC / R2 / API => unavailable not Gate proxy
PASS CL uses exact Pionex WTI pair only
PASS unknown symbol NOT guessed to other exchange
PASS scan rejects stale results and still returns original indicators on valid row
PASS CoinGlass estimated price proxy OFF by default
PASS Pionex WS failure has typed warning
PASS never call third-party scan or spot proxies during scan
PASS service binding routes same-account WS and OHLC without public 404
PASS service binding ticker fallback stays on Pionex
TOTAL 25 PASS
```

## Shared routes
```text
PASS: original shared Worker health, WS route 426 / upstream error 502, ticker, 4H, 1D and unknown route 404 (mock upstream)
```
