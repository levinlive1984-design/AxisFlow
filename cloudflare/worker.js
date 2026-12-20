// AxisFlow Worker — extracted from original backup, original R2 keys preserved.
const PIONEX_RWA_CACHE_KEY = "pionex/cache/rwa_trade_rules.json";
const PIONEX_RWA_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const SECTOR_FLOW_KEY = "market/us-stock/sector_flow.json";
const MONITOR_WATCHLIST_KEY = "terminal/monitor_watchlist.json";
const RADAR_COLOR_MARKS_KEY = "terminal/radar_color_marks.json";
const RADAR_WORKSPACE_KEY = "terminal/radar_workspace_v1.json";
const MONITOR_UNIVERSE_KEY = "pionex/cache/monitor_universe.json";
const MONITOR_KLINE_TTL_MS = 12 * 60 * 60 * 1000;
const MONITOR_MAX_ITEMS = 500;
const MONITOR_PRICE_ALERTS_KEY = "terminal/monitor_price_alerts.json";
const MONITOR_PRICE_ALERT_MAX = 200;
const MONITOR_PRICE_ALERT_STATUS_KEY = "terminal/monitor_price_alert_status.json";
const MONITOR_FALLBACK_CRYPTO = [
  "BTC","ETH","SOL","BNB","XRP","DOGE","ADA","AVAX","LINK","SUI","TRX","TON","DOT","LTC","BCH","ETC","ATOM","NEAR","ICP","HBAR",
  "AAVE","UNI","INJ","FET","RENDER","TIA","EIGEN","JTO","PYTH","ONDO","WLD","FIL","ARB","OP","STRK","LDO","MKR","ENA","PENDLE","RUNE",
  "KAS","TAO","SEI","APT","IMX","GRT","SAND","MANA","STX","SHIB","PEPE","FLOKI","BONK","WIF","JUP","RAY","MANTA","DYDX","SAGA","REZ",
  "ETHFI","BLUR","TRB","SYRUP","MORPHO","BERA","GRASS","ZRO","IOTA","ALGO","VET","XLM","XMR","ZEC","YFI","SUSHI","YGG","CHZ"
];

// Pionex web endpoints discovered from the live RWA page.
// Device/fingerprint identifiers are intentionally NOT stored in this public Worker.
const PIONEX_WEB_VERSION = "20260819.1657.89e6310";
const PIONEX_WEB_COMMON_QUERY =
  `client_id=pionex_web_${PIONEX_WEB_VERSION}&app_ver=${PIONEX_WEB_VERSION}&os=web&tz_name=Asia%2FTaipei&tz_offset=28800&sys_lang=zh-TW&app_lang=zh-TW`;
const PIONEX_FUTURE_MARKETS_URL =
  `https://www.pionex.com/apis/papi/v1/future_markets/?${PIONEX_WEB_COMMON_QUERY}`;
const PIONEX_MARKET_CUSTOMIZED_URL =
  `https://www.pionex.com/apis/menu-api/v1/market_customized?${PIONEX_WEB_COMMON_QUERY}`;

// Embedded fallback captured from Pionex. It is used only if the live Pionex
// internal endpoints are temporarily unavailable and no R2 cache exists.
const PIONEX_RWA_SEED_SYMBOLS = {"AAOIX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"AAPLX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"AAX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"ALABX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"AMATX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"AMDX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"AMZNX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"ANTHROPIC_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"APPX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"ARMX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"ASMLX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"ASTSX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"AVGOX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"AXTIX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"BEX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"BMNRX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"BNOX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"BRENTOIL_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"CBRS_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"CEGX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"CF_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"CIFRX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"WTI_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"COHRX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"COINX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"COPPER_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"CPERX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"CRCLX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"CRDOX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"CRWVX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"CSCOX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"CVXX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"DELLX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"DRAMX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"EWJX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"EWYX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"FLNCX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"GEVX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"GLWX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"GMEX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"GOOGLX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"GSGX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"HIMSX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"HOODX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"HPEX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"HYUNDAI_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"IBMX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"INFQX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"INTCX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"IRENX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"KIOXIA_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"KLACX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"LITEX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"LLYX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"LMTX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"LNGX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"LRCXX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"METAX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"MOSX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"MPX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"MRVLX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"MSFTX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"MSTRX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"MUX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"NATGAS_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"NBISX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"NFLXX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"NKEX_USDT_PERP":{"trade_tag":"trade_time_5_24","contract_status":"TRADING"},"NOKX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"NOWX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"NTRX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"NVDAX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"OKLOX_USDT_PERP":{"trade_tag":"delayed_open_early_close","contract_status":"TRADING"},"ONDSX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"ONX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"OPENAI_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"ORCLX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"PANWX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"PAYPX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"PLTRX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"QCOMX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"QNTX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"QQQX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"RGTIX_USDT_PERP":{"trade_tag":"delayed_open_early_close","contract_status":"TRADING"},"RKLBX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"RTXX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"SHAZX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SITMX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"SKHX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SKHY_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SLVX_USDT_PERP":{"trade_tag":"delayed_open_early_close","contract_status":"TRADING"},"SMCIX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SMHX_USDT_PERP":{"trade_tag":"trade_time_5_24","contract_status":"TRADING"},"SMSN_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SNDKX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SNXXX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SOXLX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SOXSX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SOXXX_USDT_PERP":{"trade_tag":"delayed_open_early_close","contract_status":"TRADING"},"SPCX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"SPYX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"STXX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"TQQQX_USDT_PERP":{"trade_tag":"trade_time_5_24","contract_status":"TRADING"},"TSLAX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"TSMX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"TTEX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"TXNX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"UNGX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"UNHX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"URAX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"URNMX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"USARX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"USDT_QQQX_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"USDT_SPYX_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"USOX_USDT_PERP":{"trade_tag":"trade_time_5_24","contract_status":"TRADING"},"VGKX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"VSHX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"WDCX_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"XAG_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"XAU_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"XLPX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"XLVX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"},"XPD_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"XPT_USDT_PERP":{"trade_tag":"trade_time_7_24","contract_status":"TRADING"},"XYZX_USDT_PERP":{"trade_tag":"trade_time_5_7","contract_status":"TRADING"}};
const PIONEX_RWA_SEED_RULES = {"trade_time_7_24":{"symbol_tag_i18n_key":"7x24"},"trade_time_5_24":{"closed_i18n_key":"trade_time_5_24_close_market","opening_soon_i18n_key":"trade_time_5_24_open_market_soon","trade_time_config":{"tz":"UTC-4","weeks":{"Fri":{"quotation":[{"end":"20:00","start":"00:00"}],"trade":[{"end":"20:00","start":"00:00"}]},"Mon":{"quotation":[{"end":"24:00","start":"00:00"}],"trade":[{"end":"24:00","start":"00:00"}]},"Sat":{"quotation":[],"trade":[]},"Sun":{"quotation":[{"end":"24:00","start":"20:00"}],"trade":[{"end":"24:00","start":"20:00"}]},"Thu":{"quotation":[{"end":"24:00","start":"00:00"}],"trade":[{"end":"24:00","start":"00:00"}]},"Tue":{"quotation":[{"end":"24:00","start":"00:00"}],"trade":[{"end":"24:00","start":"00:00"}]},"Wed":{"quotation":[{"end":"24:00","start":"00:00"}],"trade":[{"end":"24:00","start":"00:00"}]}}}},"trade_time_5_7":{"closed_i18n_key":"trade_time_5_7_close_market","opening_soon_i18n_key":"trade_time_5_7_open_market_soon","trade_time_config":{"tz":"UTC-4","weeks":{"Fri":{"quotation":[{"end":"16:00","start":"09:30"}],"trade":[{"end":"16:00","start":"09:30"}]},"Mon":{"quotation":[{"end":"16:00","start":"09:30"}],"trade":[{"end":"16:00","start":"09:30"}]},"Sat":{"quotation":[],"trade":[]},"Sun":{"quotation":[],"trade":[]},"Thu":{"quotation":[{"end":"16:00","start":"09:30"}],"trade":[{"end":"16:00","start":"09:30"}]},"Tue":{"quotation":[{"end":"16:00","start":"09:30"}],"trade":[{"end":"16:00","start":"09:30"}]},"Wed":{"quotation":[{"end":"16:00","start":"09:30"}],"trade":[{"end":"16:00","start":"09:30"}]}}}},"delayed_open_early_close":{"closed_i18n_key":"delayed_open_early_close_close_market","opening_soon_i18n_key":"delayed_open_early_close_open_market_soon","trade_time_config":{"tz":"UTC-4","weeks":{"Fri":{"quotation":[{"end":"16:00","start":"00:00"}],"trade":[{"end":"16:00","start":"00:00"}]},"Mon":{"quotation":[{"end":"24:00","start":"00:00"}],"trade":[{"end":"24:00","start":"00:00"}]},"Sat":{"quotation":[],"trade":[]},"Sun":{"quotation":[{"end":"24:00","start":"20:30"}],"trade":[{"end":"24:00","start":"20:30"}]},"Thu":{"quotation":[{"end":"24:00","start":"00:00"}],"trade":[{"end":"24:00","start":"00:00"}]},"Tue":{"quotation":[{"end":"24:00","start":"00:00"}],"trade":[{"end":"24:00","start":"00:00"}]},"Wed":{"quotation":[{"end":"24:00","start":"00:00"}],"trade":[{"end":"24:00","start":"00:00"}]}}}},"korea_trade_time_5_7":{"closed_i18n_key":"trade_time_5_7_close_market","opening_soon_i18n_key":"trade_time_5_7_open_market_soon","trade_time_config":{"tz":"UTC-4","weeks":{"Fri":{"quotation":[{"end":"02:20","start":"00:00"}],"trade":[{"end":"02:20","start":"00:00"}]},"Mon":{"quotation":[{"end":"02:20","start":"00:00"},{"end":"24:00","start":"20:00"}],"trade":[{"end":"02:20","start":"00:00"},{"end":"24:00","start":"20:00"}]},"Sat":{"quotation":[],"trade":[]},"Sun":{"quotation":[{"end":"24:00","start":"20:00"}],"trade":[{"end":"24:00","start":"20:00"}]},"Thu":{"quotation":[{"end":"02:20","start":"00:00"},{"end":"24:00","start":"20:00"}],"trade":[{"end":"02:20","start":"00:00"},{"end":"24:00","start":"20:00"}]},"Tue":{"quotation":[{"end":"02:20","start":"00:00"},{"end":"24:00","start":"20:00"}],"trade":[{"end":"02:20","start":"00:00"},{"end":"24:00","start":"20:00"}]},"Wed":{"quotation":[{"end":"02:20","start":"00:00"},{"end":"24:00","start":"20:00"}],"trade":[{"end":"02:20","start":"00:00"},{"end":"24:00","start":"20:00"}]}}}}};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = env.ALLOWED_ORIGIN || "*";
    if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }), origin);

    try {
      if (request.method === "GET" && url.pathname === "/api/health") {
        return json({ ok: true, service: "AxisFlow", version:"1.0.0-rc.73", r2: true}, 200, origin);
      }
      // Radar CMC Fear & Greed: official keyless API, direct server-side request.
      // The independent legacy CMC Worker can be stale even after frontend refresh.
      if (request.method === "GET" && url.pathname.startsWith("/api/monitor/cmc-fear-greed/")) {
        return await serveOfficialCmcFearGreed(url, origin);
      }
      if (request.method === "GET" && url.pathname === "/api/sector-flow") {
        return await objectResponse(env, SECTOR_FLOW_KEY, origin, false, "sector_flow.json");
      }
      if (request.method === "GET" && url.pathname === "/api/market/status") {
        const market = normalizeMarket(url.searchParams.get("market"));
        if (market !== "us-stock") {
          return json({ ok: true, market, source: "not-applicable", statuses: {}, checked_at: new Date().toISOString() }, 200, origin);
        }
        return await pionexRwaMarketStatus(env, origin);
      }
      if (request.method === "GET" && url.pathname === "/api/monitor/watchlist") {
        const payload = await readMonitorWatchlist(env);
        return json({ ok: true, ...payload }, 200, origin);
      }
      if (request.method === "PUT" && url.pathname === "/api/monitor/watchlist") {
        const body = await request.json().catch(() => ({}));
        const payload = await writeMonitorWatchlist(env, body);
        return json({ ok: true, ...payload }, 200, origin);
      }
      if (url.pathname === "/api/monitor/radar/drawings") {
        if (request.method === "GET" && url.searchParams.get("list") === "1")
          return json({ok:true,items:await listRadarDrawings(env)},200,origin);
        const symbol = cleanRadarDrawingSymbol(url.searchParams.get("symbol"));
        if (request.method === "GET") return json({ok:true,...await readRadarDrawings(env,symbol)},200,origin);
        if (request.method === "PUT") {
          const body = await request.json().catch(() => ({}));
          return json({ok:true,...await writeRadarDrawings(env,symbol,body)},200,origin);
        }
      }
      if (url.pathname === "/api/monitor/radar/settings") {
        if (request.method === "GET") return json({ok:true,...await readRadarSettings(env)},200,origin);
        if (request.method === "PUT") {
          const body = await request.json().catch(() => ({}));
          return json({ok:true,...await writeRadarSettings(env,body)},200,origin);
        }
      }
      if (url.pathname === "/api/monitor/radar/workspace") {
        if (request.method === "GET") return json({ok:true,...await readRadarWorkspace(env)},200,origin);
        if (request.method === "PUT") {
          const body=await request.json().catch(()=>({}));
          return json({ok:true,...await writeRadarWorkspace(env,body)},200,origin);
        }
      }
      if (url.pathname === "/api/monitor/radar/marks") {
        if (request.method === "GET") return json({ ok:true,...await readRadarColorMarks(env) },200,origin);
        if (request.method === "POST") {
          const body = await request.json().catch(() => ({}));
          return json({ ok:true,...await setRadarColorMark(env,body) },200,origin);
        }
      }
      if (request.method === "GET" && url.pathname === "/api/monitor/alerts") {
        const [payload, lastCheck] = await Promise.all([
          readMonitorPriceAlerts(env),
          readMonitorPriceAlertStatus(env),
        ]);
        return json({ ok: true, ...payload, telegram_configured: hasTelegramConfig(env), last_check: lastCheck }, 200, origin);
      }
      if (request.method === "GET" && url.pathname === "/api/monitor/alerts/status") {
        const lastCheck = await readMonitorPriceAlertStatus(env);
        return json({ ok: true, last_check: lastCheck }, 200, origin);
      }
      if (request.method === "POST" && url.pathname === "/api/monitor/alerts") {
        const body = await request.json().catch(() => ({}));
        const payload = await upsertMonitorPriceAlert(env, body);
        return json({ ok: true, ...payload, telegram_configured: hasTelegramConfig(env) }, 200, origin);
      }
      if (request.method === "DELETE" && url.pathname === "/api/monitor/alerts") {
        const body = await request.json().catch(() => ({}));
        const payload = await deleteMonitorPriceAlert(env, body);
        return json({ ok: true, ...payload }, 200, origin);
      }
      if (request.method === "POST" && url.pathname === "/api/monitor/alerts/check") {
        const payload = await checkMonitorPriceAlerts(env, "monitor-page");
        return json({ ok: true, ...payload }, 200, origin);
      }
      if (request.method === "GET" && url.pathname === "/api/monitor/symbols") {
        // IMPORTANT: UI requests never call Pionex common/symbols directly.
        // The full universe is synced to R2 by GitHub Actions; this avoids Cloudflare egress 403/429.
        const payload = await loadMonitorUniverse(env);
        return json({ ok: true, ...payload }, 200, origin);
      }
      // Verified CoinGlass 7D only; never synthesize a 15m proxy or leak the API key.
      if (request.method === "GET" && url.pathname === "/api/monitor/coinglass-7d") {
        if ((url.searchParams.get("range") || "7d") !== "7d")
          return json({ok:false,error:"Only CoinGlass 7d is supported"},400,origin);
        return await serveCoinGlass7d(request, env, origin);
      }
      if (request.method === "GET" && url.pathname === "/api/monitor/tickers") {
        const type = String(url.searchParams.get("type") || "PERP").toUpperCase();
        if (!['PERP','SPOT'].includes(type)) throw httpError(400,"monitor ticker type must be PERP or SPOT");
        const payload = await loadMonitorTickers(type);
        return json({ ok: true, ...payload }, 200, origin);
      }
      if (request.method === "GET" && url.pathname === "/api/monitor/ws") {
        return await proxyPionexPublicWebSocket(request);
      }
      if (request.method === "GET" && url.pathname === "/api/monitor/tv-chart-ws") {
        return await proxyTradingViewChartWebSocket(request);
      }
      if (request.method === "GET" && url.pathname === "/api/monitor/klines") {
        const symbol = safeMonitorSymbol(url.searchParams.get("symbol"));
        const interval = safeMonitorInterval(url.searchParams.get("interval") || "1D");
        const limit = safeMonitorLimit(url.searchParams.get("limit") || 180);
        const force = url.searchParams.get("refresh") === "1";
        // Historical pages are explicit user-driven requests. Never return the
        // latest-only R2 cache for an endTime page, or advance an invented cursor.
        const rawEnd = url.searchParams.get("endTime");
        if (rawEnd !== null) {
          if(url.searchParams.get("cache_only")==="1")throw httpError(400,"cache_only cannot be combined with endTime");
          const endTime=Number(rawEnd);
          if(!/^\d{13}$/.test(rawEnd)||!Number.isSafeInteger(endTime)||endTime<1262304000000||endTime>Date.now()+86400000)
            throw httpError(400,"invalid historical endTime");
          // Fetch historical pages through the SAME shared Pionex throttle and
          // immutable R2 page cache. Historical and normal klines share cooldown.
          const history=await loadMonitorHistoryPage(env,symbol,interval,limit,endTime);
          return json({ok:true,symbol,interval,endTime,klines:history.klines,
            source:"PIONEX_HISTORY",history_cache:history.cached,
            history_api_version:"2.1.29",fetched_at:history.fetched_at},200,origin);
        }
        if(url.searchParams.get("cache_only")==="1"){
          const cached=await env.JSON_BUCKET.get(monitorKlineCacheKey(symbol,interval));
          if(!cached)throw httpError(404,"shared Pionex history not cached");
          const saved=JSON.parse(await cached.text());
          if(!Array.isArray(saved.klines)||!saved.klines.length)throw httpError(404,"shared Pionex history empty");
          return json({ok:true,...saved,klines:saved.klines.slice(-limit),source:interval==='1D'?"R2_SHARED_DAILY":"R2_SHARED_HISTORY"},200,origin);
        }
        const payload = await loadMonitorKlines(env, symbol, interval, limit, force);
        return json({ ok: true, ...payload }, 200, origin);
      }
      if (request.method === "POST" && url.pathname === "/api/internal/monitor/klines/status") {
        requireInternal(request, env);
        const body = await request.json().catch(() => ({}));
        const rows = Array.isArray(body?.rows) ? body.rows : [];
        if (!rows.length || rows.length > 100) throw httpError(400, "monitor kline status requires 1-100 rows");
        const maxAgeMsRaw = Number(body?.max_age_ms);
        const maxAgeMs = Number.isFinite(maxAgeMsRaw) && maxAgeMsRaw > 0 ? Math.min(maxAgeMsRaw, 7 * 24 * 60 * 60 * 1000) : MONITOR_KLINE_TTL_MS;
        const now = Date.now();
        const fresh = [];
        const stale = [];
        const missing = [];
        for (const row of rows) {
          try {
            const symbol = safeMonitorSymbol(row?.symbol);
            const interval = safeMonitorInterval(row?.interval || "1D");
            const key = monitorKlineCacheKey(symbol, interval);
            const obj = await env.JSON_BUCKET.get(key);
            if (!obj) { missing.push(symbol); continue; }
            const cached = JSON.parse(await obj.text());
            const count = Array.isArray(cached?.klines) ? cached.klines.length : 0;
            const t = Date.parse(cached?.fetched_at || cached?.stored_at || "");
            const age = Number.isFinite(t) ? now - t : Infinity;
            if (count >= 30 && age >= 0 && age < maxAgeMs) fresh.push(symbol);
            else stale.push(symbol);
          } catch (_) {
            missing.push(String(row?.symbol || ""));
          }
        }
        return json({ok:true,fresh,stale,missing,max_age_ms:maxAgeMs},200,origin);
      }
      if (request.method === "PUT" && url.pathname === "/api/internal/monitor/klines/batch") {
        requireInternal(request, env);
        const body = await request.json().catch(() => ({}));
        const rows = Array.isArray(body?.rows) ? body.rows : [];
        if (!rows.length || rows.length > 50) throw httpError(400, "monitor kline batch must contain 1-50 rows");
        let stored = 0;
        const errors = [];
        for (const row of rows) {
          try {
            const symbol = safeMonitorSymbol(row?.symbol);
            const interval = safeMonitorInterval(row?.interval || "1D");
            const klines = normalizeMonitorKlines(row?.klines);
            if (klines.length < 30) throw new Error(`not enough klines: ${klines.length}`);
            const payload = {
              symbol,
              interval,
              fetched_at: row?.fetched_at || body?.fetched_at || new Date().toISOString(),
              stored_at: new Date().toISOString(),
              source: safeMemoText(row?.source || body?.source || "GitHub Actions → Pionex kline prewarm", 120),
              klines
            };
            await env.JSON_BUCKET.put(monitorKlineCacheKey(symbol, interval), JSON.stringify(payload), {httpMetadata:{contentType:"application/json; charset=utf-8"}});
            stored++;
          } catch (e) {
            errors.push(String(e?.message || e));
          }
        }
        return json({ok:true,stored,failed:errors.length,errors:errors.slice(0,10)},200,origin);
      }
      if (request.method === "PUT" && url.pathname === "/api/internal/monitor/symbols") {
        requireInternal(request, env);
        const body = await request.json().catch(() => ({}));
        const rows = Array.isArray(body?.symbols) ? body.symbols : [];
        const map = new Map();
        for (const row of rows) {
          const type = String(row?.type || "").toUpperCase() === "SPOT" ? "SPOT" : "PERP";
          const clean = monitorUniverseRow(row, type);
          if (!clean) continue;
          map.set(`${clean.type}:${clean.symbol}`, clean);
        }
        const symbols = [...map.values()].sort((a,b)=>a.base.localeCompare(b.base)||a.type.localeCompare(b.type));
        if (!symbols.length) throw httpError(400, "monitor symbols missing");
        const payload = {
          schema_version: "pionex-monitor-universe-v2",
          fetched_at: body?.fetched_at || new Date().toISOString(),
          stored_at: new Date().toISOString(),
          source: safeMemoText(body?.source || "GitHub Actions → Pionex public API", 120),
          symbols,
          errors: Array.isArray(body?.errors) ? body.errors.slice(0,20) : []
        };
        await env.JSON_BUCKET.put(MONITOR_UNIVERSE_KEY, JSON.stringify(payload), {httpMetadata:{contentType:"application/json; charset=utf-8"}});
        return json({ok:true,key:MONITOR_UNIVERSE_KEY,symbols:symbols.length,fetched_at:payload.fetched_at},200,origin);
      }
      if (request.method === "PUT" && url.pathname === "/api/internal/sector-flow") {
        requireInternal(request, env);
        const text = await request.text();
        const parsed = JSON.parse(text);
        if (!parsed || !Array.isArray(parsed.sectors) || parsed.sectors.length !== 11) {
          throw httpError(400, "sector-flow requires exactly 11 sectors");
        }
        const ids = new Set(parsed.sectors.map(x => String(x?.id || "")));
        if (ids.size !== 11 || !parsed.leader || !ids.has(String(parsed.leader))) {
          throw httpError(400, "sector-flow leader/sector ids invalid");
        }
        await env.JSON_BUCKET.put(SECTOR_FLOW_KEY, text, {
          httpMetadata: { contentType: "application/json; charset=utf-8" },
        });
        return json({ ok: true, key: SECTOR_FLOW_KEY, leader: parsed.leader, generated_at_taiwan: parsed.generated_at_taiwan || null }, 200, origin);
      }
      return json({ error: "not_found" }, 404, origin);
    } catch (error) {
      const status = error?.status || 500;
      const wait = status===429 ? Math.max(1,Math.ceil(Number(error?.retryAfter)||65)) : null;
      const response=json({error:error?.message||String(error),
        ...(wait?{retry_after_seconds:wait}:{} )},status,origin);
      if(wait){response.headers.set('Retry-After',String(wait));response.headers.set('Access-Control-Expose-Headers','Retry-After');}
      return response;
    }
  },

  async scheduled(controller, env, ctx) {
    if (controller.cron !== "* * * * *") return;
    const source = `cron:${controller.cron}`;

    // The only scheduled task is the one-minute Telegram price-alert heartbeat.
    ctx.waitUntil(
      checkMonitorPriceAlerts(env, source).catch(async (err) => {
        console.error("Scheduled price-alert check failed:", err?.message || String(err));
        try {
          await writeMonitorPriceAlertStatus(env, {
            source,
            checked_at: new Date().toISOString(),
            checked: null,
            triggered_count: 0,
            remaining: null,
            ok: false,
            errors: [err?.message || String(err)],
          });
        } catch (_) {}
      })
    );


  }
};



function pionexEffectiveTradeTag(tags, rules) {
  const set = new Set(Array.isArray(tags) ? tags : []);
  const priority = [
    "trade_time_7_24",
    "trade_time_5_24",
    "trade_time_5_7",
    "delayed_open_early_close",
    "korea_trade_time_5_7",
  ];
  for (const tag of priority) {
    if (set.has(tag) && (tag === "trade_time_7_24" || rules?.[tag])) return tag;
  }
  return null;
}

function compactPionexRwaRules(futurePayload, menuPayload) {
  const rows = Array.isArray(futurePayload?.data) ? futurePayload.data : [];
  const rules = menuPayload?.data?.tag_rules || {};
  const symbols = {};

  for (const row of rows) {
    const tags = Array.isArray(row?.tags) ? row.tags : [];
    if (!tags.includes("us_token_contract")) continue;
    const displaySymbol = String(row?.display_symbol || "").trim();
    if (!displaySymbol) continue;

    symbols[displaySymbol] = {
      trade_tag: pionexEffectiveTradeTag(tags, rules),
      contract_status: String(row?.status || "").toUpperCase() || "UNKNOWN",
    };
  }

  const compactRules = {};
  for (const tag of [
    "trade_time_7_24",
    "trade_time_5_24",
    "trade_time_5_7",
    "delayed_open_early_close",
    "korea_trade_time_5_7",
  ]) {
    if (!rules?.[tag]) continue;
    const src = rules[tag];
    if (tag === "trade_time_7_24") {
      compactRules[tag] = { symbol_tag_i18n_key: src?.symbol_tag_i18n_key || "7x24" };
    } else if (src?.trade_time_config) {
      compactRules[tag] = {
        closed_i18n_key: src?.closed_i18n_key || "",
        opening_soon_i18n_key: src?.opening_soon_i18n_key || "",
        trade_time_config: src.trade_time_config,
      };
    }
  }

  if (!Object.keys(symbols).length) throw httpError(502, "Pionex future_markets returned no us_token_contract symbols");
  return { symbols, rules: compactRules };
}

async function fetchPionexWebJson(url) {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "Accept": "application/json",
      "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.7",
    },
  });
  if (!response.ok) throw httpError(502, `Pionex web API failed: ${response.status}`);
  const payload = await response.json();
  if (Number(payload?.code) !== 0) {
    throw httpError(502, `Pionex web API error: ${payload?.reason || payload?.message || payload?.code}`);
  }
  return payload;
}

async function refreshPionexRwaRules(env) {
  // Deliberately sequential: this data changes slowly and there is no reason
  // to burst two requests at Pionex at the same instant.
  const futurePayload = await fetchPionexWebJson(PIONEX_FUTURE_MARKETS_URL);
  const menuPayload = await fetchPionexWebJson(PIONEX_MARKET_CUSTOMIZED_URL);
  const compact = compactPionexRwaRules(futurePayload, menuPayload);

  const cache = {
    fetched_at: new Date().toISOString(),
    source: "Pionex future_markets + market_customized",
    ...compact,
  };

  await env.JSON_BUCKET.put(
    PIONEX_RWA_CACHE_KEY,
    JSON.stringify(cache),
    { httpMetadata: { contentType: "application/json; charset=utf-8" } }
  );
  return { ...cache, cache_state: "REFRESHED" };
}

async function loadPionexRwaRules(env) {
  let cached = null;
  try {
    const obj = await env.JSON_BUCKET.get(PIONEX_RWA_CACHE_KEY);
    if (obj) cached = JSON.parse(await obj.text());
  } catch (_) {}

  if (cached?.fetched_at) {
    const age = Date.now() - new Date(cached.fetched_at).getTime();
    if (Number.isFinite(age) && age >= 0 && age < PIONEX_RWA_CACHE_TTL_MS) {
      return { ...cached, cache_state: "R2_FRESH" };
    }
  }

  try {
    return await refreshPionexRwaRules(env);
  } catch (error) {
    if (cached?.symbols && cached?.rules) {
      return {
        ...cached,
        cache_state: "R2_STALE",
        refresh_error: error?.message || String(error),
      };
    }

    return {
      fetched_at: null,
      source: "embedded Pionex fallback",
      cache_state: "EMBEDDED_FALLBACK",
      refresh_error: error?.message || String(error),
      symbols: PIONEX_RWA_SEED_SYMBOLS,
      rules: PIONEX_RWA_SEED_RULES,
    };
  }
}

function parseUtcOffsetMinutes(tz) {
  const match = /^UTC([+-])(\d{1,2})(?::(\d{2}))?$/.exec(String(tz || "").trim());
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number(match[2] || 0);
  const minutes = Number(match[3] || 0);
  return sign * (hours * 60 + minutes);
}

function hhmmToMinute(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || ""));
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h === 24 && m === 0) return 1440;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function evaluatePionexTradeRule(rule, now = new Date()) {
  const config = rule?.trade_time_config;
  if (!config?.weeks) return false;

  const offsetMinutes = parseUtcOffsetMinutes(config.tz);
  const shifted = new Date(now.getTime() + offsetMinutes * 60_000);
  const weekday = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][shifted.getUTCDay()];
  const minute = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();

  const day = config.weeks?.[weekday];
  const intervals = Array.isArray(day?.trade) ? day.trade : [];

  for (const interval of intervals) {
    const start = hhmmToMinute(interval?.start);
    const end = hhmmToMinute(interval?.end);
    if (start == null || end == null) continue;
    if (minute >= start && minute < end) return true;
  }
  return false;
}

function evaluatePionexSymbol(symbolInfo, rules, now = new Date()) {
  const contractStatus = String(symbolInfo?.contract_status || "").toUpperCase();
  const tradeTag = String(symbolInfo?.trade_tag || "");

  if (contractStatus && contractStatus !== "TRADING") {
    return { status: "OFFLINE", label: "停用", trade_tag: tradeTag, contract_status: contractStatus };
  }

  if (tradeTag === "trade_time_7_24") {
    return { status: "ALWAYS_OPEN", label: "7×24", trade_tag: tradeTag, contract_status: contractStatus || "TRADING" };
  }

  const rule = rules?.[tradeTag];
  if (rule?.trade_time_config) {
    const open = evaluatePionexTradeRule(rule, now);
    return {
      status: open ? "OPEN" : "CLOSED",
      label: open ? "交易中" : "休市",
      trade_tag: tradeTag,
      contract_status: contractStatus || "TRADING",
      rule_tz: rule.trade_time_config.tz || null,
    };
  }

  return {
    status: "UNKNOWN",
    label: "狀態未知",
    trade_tag: tradeTag || null,
    contract_status: contractStatus || "UNKNOWN",
  };
}

async function pionexRwaMarketStatus(env, origin) {
  const data = await loadPionexRwaRules(env);
  const now = new Date();
  const statuses = {};
  const counts = { always_open: 0, open: 0, closed: 0, offline: 0, unknown: 0 };

  for (const [displaySymbol, info] of Object.entries(data.symbols || {})) {
    const result = evaluatePionexSymbol(info, data.rules || {}, now);
    statuses[displaySymbol] = result;

    if (result.status === "ALWAYS_OPEN") counts.always_open += 1;
    else if (result.status === "OPEN") counts.open += 1;
    else if (result.status === "CLOSED") counts.closed += 1;
    else if (result.status === "OFFLINE") counts.offline += 1;
    else counts.unknown += 1;
  }

  return json({
    ok: true,
    market: "us-stock",
    source: data.source,
    cache_state: data.cache_state,
    upstream_fetched_at: data.fetched_at || null,
    refresh_error: data.refresh_error || null,
    checked_at: now.toISOString(),
    counts,
    statuses,
  }, 200, origin);
}

async function objectResponse(env, key, origin, download, filename) {
  const obj = await env.JSON_BUCKET.get(key);
  if (!obj) return json({ error: "object_not_found", key }, 404, origin);
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("ETag", obj.httpEtag);
  if (download) headers.set("Content-Disposition", `attachment; filename="${filename}"`);
  applyCors(headers, origin);
  return new Response(obj.body, { status: 200, headers });
}
function normalizeMarket(v){ const x=String(v||"crypto"); if(!["crypto","us-stock"].includes(x)) throw httpError(400,"market 必須是 crypto 或 us-stock"); return x; }
const RADAR_SETTINGS_KEY = "terminal/radar_settings_v1.json";
const RADAR_SETTINGS_RISK_DEFAULTS = Object.freeze({riskAmount1:1000,riskAmount2:100});
const RADAR_SETTINGS_RR_DEFAULTS = Object.freeze({continuation:1.5,reversal:1.7});
const RADAR_HOTKEY_DEFAULTS = Object.freeze({customToggle:'KeyZ',customPage1:'Digit1',customPage2:'Digit2',focusCustom:'KeyQ',focusMarket:'KeyE',navUp:'ArrowUp',navDown:'ArrowDown',navLeft:'ArrowLeft',navRight:'ArrowRight',cycleHold:'KeyW',drawHorizontal:'KeyH',priceAlert:'KeyP'});
const RADAR_LEGACY_HOTKEY_IDS=['customToggle','customPage1','customPage2','drawHorizontal','periodPrevious','periodNext','priceAlert','navUp','navDown','navLeft','navRight'];
function radarHotkeyAllowed(v){return typeof v==='string'&&v.length<=32&&/^(?:Shift\+)?(?:Key[A-Z]|Digit[0-9]|Arrow(?:Up|Down|Left|Right)|Bracket(?:Left|Right)|Minus|Equal|Backquote|Backslash|Semicolon|Quote|Comma|Period|Slash|Space|F(?:2|3|4|6|7|8|9|10|12))$/.test(v);}
function validRadarHotkeys(values){
 if(!values||typeof values!=='object'||Array.isArray(values))return false;
 const keys=Object.keys(RADAR_HOTKEY_DEFAULTS),input=Object.keys(values);
 if(input.length!==keys.length||input.some(k=>!Object.hasOwn(RADAR_HOTKEY_DEFAULTS,k)))return false;
 const seen=new Set();
 for(const key of keys){const v=values[key];if(!radarHotkeyAllowed(v)||seen.has(v)||(key==='cycleHold'&&/^(?:Shift\+)?Arrow/.test(v)))return false;seen.add(v);}
 return true;
}
function normalizeRadarHotkeys(values){
 if(validRadarHotkeys(values))return {...values};
 if(!values||typeof values!=='object'||Array.isArray(values))return null;
 const ids=Object.keys(values);
 if(ids.length!==RADAR_LEGACY_HOTKEY_IDS.length||ids.some(k=>!RADAR_LEGACY_HOTKEY_IDS.includes(k)))return null;
 if(RADAR_LEGACY_HOTKEY_IDS.some(id=>!radarHotkeyAllowed(values[id]))||new Set(Object.values(values)).size!==ids.length)return null;
 const next={};for(const id of Object.keys(RADAR_HOTKEY_DEFAULTS))if(Object.hasOwn(values,id))next[id]=values[id];
 const used=new Set(Object.values(next));
 for(const id of ['focusCustom','focusMarket','cycleHold']){
  const base=RADAR_HOTKEY_DEFAULTS[id];
  const key=[base,'Shift+'+base,'F6','F7','F8','Shift+F6','Shift+F7','Shift+F8'].find(k=>!used.has(k));
  if(!key)return null;next[id]=key;used.add(key);
 }
 return validRadarHotkeys(next)?next:null;
}
async function readRadarSettings(env){
  const obj=await env.JSON_BUCKET.get(RADAR_SETTINGS_KEY);
  if(!obj)return {schema_version:1,configured:false,revision:0,updated_at:null,
    riskDefaults:{...RADAR_SETTINGS_RISK_DEFAULTS},rrThresholds:{...RADAR_SETTINGS_RR_DEFAULTS},hotkeys:{...RADAR_HOTKEY_DEFAULTS},hotkeys_configured:false};
  try {
    const raw=JSON.parse(await obj.text());
    return {schema_version:1,configured:true,revision:Number(raw.revision)||0,
      updated_at:raw.updated_at||null,
      riskDefaults:raw.riskDefaults||{...RADAR_SETTINGS_RISK_DEFAULTS},
      rrThresholds:raw.rrThresholds||{...RADAR_SETTINGS_RR_DEFAULTS},hotkeys:normalizeRadarHotkeys(raw.hotkeys)||{...RADAR_HOTKEY_DEFAULTS},hotkeys_configured:!!normalizeRadarHotkeys(raw.hotkeys)};
  }catch(_){throw httpError(500,"invalid radar settings in R2");}
}
async function writeRadarSettings(env,body){
  const current=await readRadarSettings(env);
  const revision=Number(body?.expected_revision);
  if(!Number.isSafeInteger(revision)||revision!==current.revision)
    throw httpError(409,"radar settings revision conflict; fetch latest settings");
  const section=body?.section;
  const values=body?.values;
  if(!values||typeof values!=="object"||Array.isArray(values))throw httpError(400,"invalid settings values");
  let riskDefaults={...current.riskDefaults},rrThresholds={...current.rrThresholds},hotkeys={...current.hotkeys};
  if(section==="risk"){
    const a=values.riskAmount1,b=values.riskAmount2;
    if(typeof a!=="number"||!Number.isFinite(a)||a<=0||a>1e12||
       typeof b!=="number"||!Number.isFinite(b)||b<=0||b>1e12)
      throw httpError(400,"risk amounts must be positive finite numbers");
    riskDefaults={riskAmount1:a,riskAmount2:b};
  }else if(section==="rr"){
    const a=values.continuation,b=values.reversal;
    if(typeof a!=="number"||!Number.isFinite(a)||a<1||a>100||
       typeof b!=="number"||!Number.isFinite(b)||b<1||b>100)
      throw httpError(400,"RR thresholds must be between 1 and 100");
    rrThresholds={continuation:a,reversal:b};
  }else if(section==="hotkeys") {
    if(!validRadarHotkeys(values))throw httpError(400,"invalid hotkeys: use unique supported keys or Shift+keys");
    hotkeys={...values};
  }else throw httpError(400,"unknown settings section");
  const payload={schema_version:1,revision:current.revision+1,updated_at:new Date().toISOString(),riskDefaults,rrThresholds,hotkeys};
  await env.JSON_BUCKET.put(RADAR_SETTINGS_KEY,JSON.stringify(payload),
    {httpMetadata:{contentType:"application/json; charset=utf-8"}});
  return {...payload,hotkeys_configured:true};
}
// Shared installation-level chart workspace. R2 is the source of truth across devices.
// This is NOT per-user authentication: deploy behind an access policy for private layouts.
async function readRadarWorkspace(env){
  const object=await env.JSON_BUCKET.get(RADAR_WORKSPACE_KEY);
  if(!object)return {schema_version:"1.0",revision:0,updated_at:null,workspace:null,custom:[]};
  try{
    const raw=JSON.parse(await object.text());
    return {schema_version:"1.0",revision:Number(raw.revision)||0,updated_at:raw.updated_at||null,
      workspace:raw.workspace&&typeof raw.workspace==="object"?raw.workspace:null,
      custom:Array.isArray(raw.custom)?raw.custom:[]};
  }catch(_){return {schema_version:"1.0",revision:0,updated_at:null,workspace:null,custom:[]};}
}
async function writeRadarWorkspace(env,body){
  const current=await readRadarWorkspace(env);
  const revision=Number(body?.expected_revision);
  if(!Number.isSafeInteger(revision)||revision!==current.revision)throw httpError(409,"workspace revision conflict; reload first");
  const custom=Array.isArray(body?.custom)?body.custom:[];
  if(custom.length>30||custom.some(x=>typeof x!=="string"||!/^[A-Z0-9]{1,22}$/.test(x)))throw httpError(400,"invalid custom PERP list");
  const raw=body?.workspace;
  if(raw!==null&&(!raw||typeof raw!=="object"||Array.isArray(raw)))throw httpError(400,"invalid workspace");
  const windows=raw?.windows||[];
  if(!Array.isArray(windows)||windows.length>4)throw httpError(400,"invalid chart count");
  const clean=[];const ids=new Set();
  for(const w of windows){
    if(typeof w?.id!=="string"||!/^chart-\d{1,6}$/.test(w.id)||ids.has(w.id)||
      typeof w.symbol!=="string"||!/^[A-Z0-9]{1,22}$/.test(w.symbol))throw httpError(400,"invalid chart window");
    ids.add(w.id);
    const g=w.geom||{};
    if([g.x,g.y,g.w,g.h].some(x=>!Number.isFinite(x)||Math.abs(x)>10000))throw httpError(400,"invalid chart bounds");
    const scale=Number(w.priceScale)||1;
    const selected=w.haSelected==null?null:Number(w.haSelected);
    if(!Number.isFinite(scale)||scale<.25||scale>16||
      (selected!==null&&(!Number.isSafeInteger(selected)||selected<0||selected>9999999999999)))throw httpError(400,"invalid chart scale/selection");
    clean.push({id:w.id,symbol:w.symbol,geom:{x:g.x,y:g.y,w:g.w,h:g.h},locked:!!w.locked,
      minimized:!!w.minimized,behindCrypto:!!w.behindCrypto,priceScale:scale,haSelected:selected,
      timeframe:['4H','1D','1W'].includes(w.timeframe)?w.timeframe:'4H',displayMode:w.displayMode==='line'?'line':'candles',
      viewCount:Math.max(21,Math.min(270,Number(w.viewCount)||84)),
      viewOffset:Math.max(0,Math.min(10000,Number(w.viewOffset)||0)),
      ...(typeof w.showMA3==='boolean'?{showMA3:w.showMA3}:{}),
      ...(w.toolbarPos&&[w.toolbarPos.x,w.toolbarPos.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=10000)?{toolbarPos:{x:w.toolbarPos.x,y:w.toolbarPos.y}}:{}),
      ...(Number.isFinite(w.pricePan)?{pricePan:w.pricePan}:{}),
      ...(w.priceView&&Number.isFinite(w.priceView.hi)&&Number.isFinite(w.priceView.lo)&&w.priceView.hi>w.priceView.lo?{priceView:{hi:w.priceView.hi,lo:w.priceView.lo}}:{}),
      maximized:!!w.maximized});
  }
  // Backward-compatible optional layout; an older client must not erase it.
  const l=raw?.layout||current.workspace?.layout||{};
  const layout={};
  if(l.version===2)layout.version=2;
  if([1,2,3].includes(l.page))layout.page=l.page;
  if([1,2].includes(l.customPage))layout.customPage=l.customPage;
  if(typeof l.closed==='boolean')layout.closed=l.closed;
  for(const k of ['x','y'])if(Number.isFinite(l[k])&&l[k]>=0&&l[k]<=10000)layout[k]=l[k];
  const payload={schema_version:"1.0",revision:current.revision+1,updated_at:new Date().toISOString(),
    workspace:raw?{activeId:typeof raw.activeId==="string"?raw.activeId:null,windows:clean,layout}:null,custom:[...new Set(custom)]};
  await env.JSON_BUCKET.put(RADAR_WORKSPACE_KEY,JSON.stringify(payload),{httpMetadata:{contentType:"application/json; charset=utf-8"}});
  return {revision:payload.revision,updated_at:payload.updated_at};
}
// Per-symbol drawing objects. Identical deployment model to shared workspace (no new login).
// A separate JSON per symbol; revision+per-item tombstones avoid stale editing resurrecting deletions.
const RADAR_DRAWING_PREFIX = 'drawings/';
function cleanRadarDrawingSymbol(value){
  const symbol=String(value||'').toUpperCase();
  if(!/^[A-Z0-9]{1,24}_USDT_PERP$/.test(symbol))throw httpError(400,'invalid drawing symbol');
  return symbol;
}
function radarDrawingKey(symbol){return RADAR_DRAWING_PREFIX+symbol+'.json';}
async function readRadarDrawings(env,symbol,value=undefined){
  if(value===undefined)value=await env.JSON_BUCKET.get(radarDrawingKey(symbol));
  if(!value)return {schemaVersion:1,symbol,revision:0,updatedAt:null,preferences:{showBollinger:true,showHaSteps:true},preferencesChangedAt:0,haSelection:null,drawings:[],tombstones:{}};
  try{const raw=JSON.parse(await value.text());
    return {schemaVersion:1,symbol,revision:Number(raw.revision)||0,updatedAt:raw.updatedAt||null,
      preferences:raw.preferences||{showBollinger:true,showHaSteps:true},preferencesChangedAt:Number(raw.preferencesChangedAt)||0,
      haSelection:raw.haSelection||null,drawings:Array.isArray(raw.drawings)?raw.drawings:[],tombstones:raw.tombstones||{}};
  }catch(_){throw httpError(500,'drawing JSON damaged; do not overwrite');}
}
async function writeRadarDrawings(env,symbol,body){
  const object=await env.JSON_BUCKET.get(radarDrawingKey(symbol));
  const current=await readRadarDrawings(env,symbol,object),expected=Number(body?.expected_revision);
  const nativeTypes={'horizontal-line':'HorizontalLine',brush:'Brush',text:'Text'};
  if(!Number.isSafeInteger(expected)||expected!==current.revision)throw httpError(409,'drawing revision conflict; fetch latest');
  if(!Array.isArray(body?.drawings)||body.drawings.length>1000)throw httpError(400,'invalid drawing count');
  const ids=new Set(),clean=[];
  for(const x of body.drawings){
    if(!x||typeof x.id!=='string'||!/^[A-Za-z0-9-]{1,80}$/.test(x.id)||ids.has(x.id)||
      !['fibonacci','rectangle','long-position','short-position',...Object.keys(nativeTypes)].includes(x.type))throw httpError(400,'invalid drawing');
    ids.add(x.id);
    if(Object.hasOwn(nativeTypes,x.type)){
      const n=x.native,points=n?.points;
      if(n?.toolType!==nativeTypes[x.type]||!Array.isArray(points)||points.length<1||points.length>20000||(x.type!=='brush'&&points.length!==1)||points.some(p=>!Number.isFinite(p?.timestamp)||p.timestamp<=0||!Number.isFinite(p?.price)||p.price<=0)||!n.options||typeof n.options!=='object'||Array.isArray(n.options))throw httpError(400,'invalid native drawing');
      const raw=JSON.stringify(x);if(raw.length>1500000||/"(?:__proto__|constructor|prototype)"\s*:/.test(raw))throw httpError(400,'invalid native drawing options');
    }else{
    if(!Array.isArray(x.anchors)||x.anchors.length!==2||x.anchors.some(a=>!Number.isSafeInteger(a?.time)||a.time<100000000000||!Number.isFinite(a?.price)||a.price<=0))throw httpError(400,'invalid drawing anchors');
    if(x.type.endsWith('-position')&&[x.entry,x.stop,x.target,x.riskAmount1,x.riskAmount2].some(v=>!Number.isFinite(Number(v))||Number(v)<=0))throw httpError(400,'invalid position inputs');
    if(JSON.stringify(x).length>2500)throw httpError(400,'drawing too large');
    }
    clean.push(x);
  }
  const tombstones=body?.tombstones||{};
  if(typeof tombstones!=='object'||Array.isArray(tombstones)||Object.keys(tombstones).length>10000)throw httpError(400,'invalid tombstones');
  for(const [id,ts] of Object.entries(tombstones))if(!/^[A-Za-z0-9-]{1,80}$/.test(id)||!Number.isFinite(ts))throw httpError(400,'invalid deleted drawing');
  // Old frontends omit the new types entirely. Preserve unseen native drawings unless explicitly deleted.
  for(const x of current.drawings){if(Object.hasOwn(nativeTypes,x.type)&&!ids.has(x.id)&&!(Number(tombstones[x.id])>=Number(x.modifiedAt||0)))clean.push(x);}
  // Deletion history survives older clients and stale migration records. Explicit newer edits/undo still win.
  for(const [id,ts] of Object.entries(current.tombstones))tombstones[id]=Math.max(Number(tombstones[id])||0,Number(ts)||0);
  const liveDrawings=clean.filter(x=>!(Number(tombstones[x.id])>=Number(x.modifiedAt||0)));
  if(liveDrawings.length>1000||Object.keys(tombstones).length>10000)throw httpError(400,'drawing capacity exceeded');
  const preferences={showBollinger:body?.preferences?.showBollinger!==false,showHaSteps:body?.preferences?.showHaSteps!==false};
  const haSelection=body?.haSelection?.dailyTime==null?null:{dailyTime:Number(body.haSelection.dailyTime)};
  if(haSelection&&(!Number.isSafeInteger(haSelection.dailyTime)||haSelection.dailyTime<0))throw httpError(400,'invalid HA selection');
  const payload={schemaVersion:1,symbol,revision:current.revision+1,updatedAt:new Date().toISOString(),
    preferences,preferencesChangedAt:Number(body.preferencesChangedAt)||0,haSelection,drawings:liveDrawings,tombstones};
  const serialized=JSON.stringify(payload);if(serialized.length>8000000)throw httpError(400,'drawing document too large');
  // Atomic R2 conditional PUT: two devices reading the same revision cannot both overwrite it.
  const onlyIf=new Headers(object?{'If-Match':object.httpEtag||'"'+object.etag+'"'}:{'If-None-Match':'*'});
  const saved=await env.JSON_BUCKET.put(radarDrawingKey(symbol),serialized,{onlyIf,httpMetadata:{contentType:'application/json; charset=utf-8'}});
  if(!saved)throw httpError(409,'drawing revision conflict; fetch latest');
  return {revision:payload.revision,updatedAt:payload.updatedAt};
}
async function listRadarDrawings(env){
  const result=[];let cursor;do{
    const page=await env.JSON_BUCKET.list({prefix:RADAR_DRAWING_PREFIX,limit:1000,...(cursor?{cursor}:{})});
    for(const item of page.objects){try{
      const sym=item.key.slice(RADAR_DRAWING_PREFIX.length).replace(/\.json$/,'');
      if(!/^[A-Z0-9]{1,24}_USDT_PERP$/.test(sym))continue;
      const doc=await readRadarDrawings(env,sym),count=doc.drawings.length+(doc.haSelection?1:0);
      if(count)result.push({symbol:sym,count,updatedAt:doc.updatedAt,revision:doc.revision});
    }catch(_){/* malformed entry does not break entire list */}}
    cursor=page.truncated?page.cursor:null;
  }while(cursor&&result.length<1000);
  return result;
}
// Per-symbol color marks are shared across sessions/devices via the existing JSON_BUCKET R2.
// Only one symbol is mutated per request; removing a mark deletes its key.
const RADAR_MARK_COLORS = new Set(["red","orange","yellow","green","blue","purple"]);
function cleanRadarMarkSymbol(v){
  const s=String(v||"").trim().toUpperCase();
  if (!/^[A-Z0-9_:.\-]{1,80}$/.test(s)) throw httpError(400,"invalid radar mark symbol");
  return s;
}
async function readRadarColorMarks(env){
  const obj=await env.JSON_BUCKET.get(RADAR_COLOR_MARKS_KEY);
  if(!obj) return {schema_version:"1.0",marks:{},updated_at:null};
  try{
    const raw=JSON.parse(await obj.text());
    const marks={};
    for(const [symbol,color] of Object.entries(raw?.marks||{})) {
      try{const key=cleanRadarMarkSymbol(symbol);if(RADAR_MARK_COLORS.has(color))marks[key]=color;}catch(_){}
    }
    return {schema_version:"1.0",marks,updated_at:raw.updated_at||null};
  }catch(_){return {schema_version:"1.0",marks:{},updated_at:null};}
}
async function setRadarColorMark(env,body){
  const symbol=cleanRadarMarkSymbol(body?.symbol);
  const color=body?.color==null||body?.color===""?null:String(body.color).toLowerCase();
  if(color!==null&&!RADAR_MARK_COLORS.has(color)) throw httpError(400,"invalid radar mark color");
  const payload=await readRadarColorMarks(env);
  if(color)payload.marks[symbol]=color;
  else delete payload.marks[symbol];
  payload.updated_at=new Date().toISOString();
  await env.JSON_BUCKET.put(RADAR_COLOR_MARKS_KEY,JSON.stringify(payload),{httpMetadata:{contentType:"application/json; charset=utf-8"}});
  return {symbol,color,updated_at:payload.updated_at};
}
function monitorDefaultWatchlist(){
  return { schema_version:"1.0", version:0, updated_at:null, updated_by:null, items:[], sort:{key:"order",dir:"asc"} };
}
function safeMonitorSymbol(v){
  const x=String(v||"").trim().toUpperCase();
  if(!x || x.length>80 || !x.includes("_USDT") || /[\s/?#&\\]/u.test(x)) throw httpError(400,"invalid monitor symbol");
  return x;
}
function safeMonitorInterval(v){
  const x=String(v||"1D").trim();
  if(!["1M","15M","1D","4H"].includes(x)) throw httpError(400,"monitor interval must be 1M, 15M, 1D or 4H");
  return x;
}
function safeMonitorLimit(v){
  const n=Number(v||180);
  if(!Number.isFinite(n)) throw httpError(400,"invalid monitor kline limit");
  return Math.max(30,Math.min(300,Math.floor(n)));
}
function safeMonitorSort(v){
  const allowed=new Set(["order","note","symbol","day_change_pct","midline","average_k"]);
  const key=allowed.has(String(v?.key||""))?String(v.key):"order";
  const dir=String(v?.dir||"").toLowerCase()==="desc"?"desc":"asc";
  return {key,dir};
}
function cleanMonitorItem(row,index){
  const symbol=safeMonitorSymbol(row?.symbol);
  const type=String(row?.type||"").toUpperCase()==="SPOT"?"SPOT":"PERP";
  const note=safeMemoText(row?.note,120);
  const orderRaw=Number(row?.order);
  const order=Number.isFinite(orderRaw)?orderRaw:index+1;
  return {symbol,type,note,order};
}
async function readMonitorWatchlist(env){
  const obj=await env.JSON_BUCKET.get(MONITOR_WATCHLIST_KEY);
  if(!obj) return monitorDefaultWatchlist();
  try{
    const p=JSON.parse(await obj.text());
    const items=[];
    for(const [i,row] of (Array.isArray(p?.items)?p.items:[]).slice(0,MONITOR_MAX_ITEMS).entries()){
      try{ items.push(cleanMonitorItem(row,i)); }catch(_){}
    }
    return {schema_version:"1.0",version:Number(p?.version||0),updated_at:p?.updated_at||null,updated_by:p?.updated_by||null,items,sort:safeMonitorSort(p?.sort)};
  }catch(_){ return monitorDefaultWatchlist(); }
}
async function writeMonitorWatchlist(env,body){
  const rows=Array.isArray(body?.items)?body.items:[];
  if(rows.length>MONITOR_MAX_ITEMS) throw httpError(400,`monitor watchlist max ${MONITOR_MAX_ITEMS}`);
  const seen=new Set(); const items=[];
  for(const [i,row] of rows.entries()){
    const item=cleanMonitorItem(row,i);
    if(seen.has(item.symbol)) continue;
    seen.add(item.symbol); items.push(item);
  }
  const current=await readMonitorWatchlist(env);
  const now=new Date().toISOString();
  const payload={schema_version:"1.0",version:Number(current.version||0)+1,updated_at:now,updated_by:safeMemoText(body?.client_id,80)||null,items,sort:safeMonitorSort(body?.sort)};
  await env.JSON_BUCKET.put(MONITOR_WATCHLIST_KEY,JSON.stringify(payload,null,2),{httpMetadata:{contentType:"application/json; charset=utf-8"}});
  return payload;
}
function monitorAlertStartSide(alert, price){
  const p=Number(price), target=Number(alert?.target_price);
  if(!Number.isFinite(p)||p<=0||!Number.isFinite(target)||target<=0)return false;
  return alert.source==="MA3_LIVE"
    ?(alert.direction==="BELOW"?p>=target:p<=target)
    :(alert.direction==="BELOW"?p>target:p<target);
}
function monitorAlertCrossed(alert, previous, current){
  const p=Number(current),prev=Number(previous),target=Number(alert?.target_price);
  // A level being already passed is NOT a crossing. Both observations must be valid.
  if(!Number.isFinite(p)||p<=0||!Number.isFinite(prev)||prev<=0||!Number.isFinite(target)||target<=0)return false;
  return alert.source==="MA3_LIVE"
    ?(alert.direction==="BELOW"?(prev>=target&&p<target):(prev<=target&&p>target))
    :(alert.direction==="BELOW"?(prev>target&&p<=target):(prev<target&&p>=target));
}
function cleanMonitorPriceAlert(row){
  if(!row || typeof row!=="object") return null;
  let symbol;
  try{ symbol=safeMonitorSymbol(row.symbol); }catch(_){ return null; }
  const type=String(row.type||"").toUpperCase()==="SPOT"?"SPOT":"PERP";
  const target=Number(row.target_price);
  const createdPrice=Number(row.created_price),previous=Number(row.last_price);
  if(!Number.isFinite(target)||target<=0) return null;
  const direction=String(row.direction||"").toUpperCase()==="BELOW"?"BELOW":"ABOVE";
  // Legacy threshold alerts have no explicit crossing state. Do not immediately
  // trigger them on the first post-upgrade observation; they must first arm.
  // Legacy MA3_4H observations cannot be compared directly to a live MA3.
  // Keep the R2 alert but seed a fresh live baseline on the next Cron check.
  const legacyMa3=row.source==='MA3_4H';
  const source=(legacyMa3||row.source==='MA3_LIVE')?'MA3_LIVE':'PRICE';
  const previousLive=legacyMa3&&!row.pending_delivery?null:previous;
  const armed=!legacyMa3&&row.armed===true && Number.isFinite(previousLive)&&previousLive>0;
  return {
    id:safeMemoText(row.id,80)||crypto.randomUUID(),
    symbol,type,target_price:target,direction,source,
    note:safeMemoText(row.note,160),
    created_price:Number.isFinite(createdPrice)&&createdPrice>0?createdPrice:null,
    created_at:safeMemoText(row.created_at,40)||new Date().toISOString(),
    last_price:Number.isFinite(previousLive)&&previousLive>0?previousLive:null,
    last_candle_open:null,
    triggered_candle_open:null,
    armed,
    pending_delivery:row.pending_delivery===true
  };
}
async function readMonitorPriceAlerts(env){
  const obj=await env.JSON_BUCKET.get(MONITOR_PRICE_ALERTS_KEY);
  if(!obj) return {schema_version:"1.0",updated_at:null,alerts:[]};
  try{
    const p=JSON.parse(await obj.text());
    const alerts=(Array.isArray(p?.alerts)?p.alerts:[]).map(cleanMonitorPriceAlert).filter(Boolean).slice(0,MONITOR_PRICE_ALERT_MAX);
    return {schema_version:"1.0",updated_at:p?.updated_at||null,alerts};
  }catch(_){ return {schema_version:"1.0",updated_at:null,alerts:[]}; }
}
async function writeMonitorPriceAlerts(env,alerts){
  const payload={schema_version:"1.0",updated_at:new Date().toISOString(),alerts:alerts.slice(0,MONITOR_PRICE_ALERT_MAX)};
  await env.JSON_BUCKET.put(MONITOR_PRICE_ALERTS_KEY,JSON.stringify(payload,null,2),{httpMetadata:{contentType:"application/json; charset=utf-8"}});
  return payload;
}
async function upsertMonitorPriceAlert(env,body){
  const symbol=safeMonitorSymbol(body?.symbol);
  const type=String(body?.type||"").toUpperCase()==="SPOT"?"SPOT":"PERP";
  const target=Number(body?.target_price);
  const clientPrice=Number(body?.current_price);
  const explicit=String(body?.direction||"").toUpperCase();
  const source=(body?.source==='MA3_LIVE'||body?.source==='MA3_4H')?'MA3_LIVE':'PRICE';
  const note=safeMemoText(body?.note,160);
  if(!Number.isFinite(target)||target<=0) throw httpError(400,"target_price must be > 0");
  if(!Number.isFinite(clientPrice)||clientPrice<=0) throw httpError(400,"current_price must be > 0");
  if(explicit&&!['ABOVE','BELOW'].includes(explicit))throw httpError(400,"direction must be ABOVE or BELOW");
  let checkedPrice=null;
  try{
    // Reuse the successful PERP batch scanner. One response contains the
    // live quote, yesterday's daily close and the day-before daily close.
    // No Pionex historical or 4H requests are needed for MA3.
    const stub={symbol,type,target_price:target,source};
    if(type==='SPOT'&&source==='MA3_LIVE')throw httpError(400,'MA3 alert requires PERP symbols');
    if(type==='SPOT'){
      const quotes=await loadSpotAlertPrices([stub]);checkedPrice=Number(quotes.get(symbol));
    }else{
      const ma3Values=new Map();
      const quotes=await loadTradingViewAlertPrices([stub],ma3Values);
      checkedPrice=Number(source==='MA3_LIVE'?ma3Values.get(symbol):quotes.get(symbol));
    }
    if(!Number.isFinite(checkedPrice)||checkedPrice<=0)checkedPrice=null;
  }catch(err){
    if(err?.status===400)throw err;
    console.warn('Alert baseline unavailable; saved for next Cron observation:',err?.message||String(err));
  }
  const direction=explicit|| (target> (checkedPrice??clientPrice)?"ABOVE":"BELOW");
  const alert={id:crypto.randomUUID(),symbol,type,target_price:target,direction,source,note,
    created_price:checkedPrice??clientPrice,created_at:new Date(Date.now()).toISOString(),
    last_price:checkedPrice,last_candle_open:null,triggered_candle_open:null,
    armed:checkedPrice!==null&&monitorAlertStartSide({target_price:target,direction,source},checkedPrice),pending_delivery:false};
  const existing=await readMonitorPriceAlerts(env);
  const alerts=[alert,...existing.alerts.filter(x=>x.symbol!==symbol)];
  const payload=await writeMonitorPriceAlerts(env,alerts);
  return {...payload,alert,price_verified:checkedPrice!==null};
}
async function deleteMonitorPriceAlert(env,body){
  const id=safeMemoText(body?.id,80);
  const symbol=safeMemoText(body?.symbol,80).toUpperCase();
  if(!id&&!symbol) throw httpError(400,"alert id or symbol required");
  const existing=await readMonitorPriceAlerts(env);
  const alerts=existing.alerts.filter(x=>!(id&&x.id===id)&&!(symbol&&x.symbol===symbol));
  const payload=await writeMonitorPriceAlerts(env,alerts);
  return {...payload,deleted:existing.alerts.length-alerts.length};
}
function hasTelegramConfig(env){
  return Boolean(telegramBotToken(env)&&telegramChatId(env));
}
function telegramBotToken(env){
  return String(env.TELEGRAM_BOT_TOKEN||env.TELEGRAM_API||env.TELEGRAM_TOKEN||env.TG_BOT_TOKEN||"").trim();
}
function telegramChatId(env){
  return String(env.TELEGRAM_CHAT_ID||env.TELEGRAM_ID||env.TG_CHAT_ID||"").trim();
}
function alertBaseSymbol(symbol){
  return String(symbol||"").toUpperCase().replace(/_USDT_PERP$/,"").replace(/_USDT$/,"");
}
function alertTradingViewTicker(symbol){
  const base=alertBaseSymbol(symbol);
  return base?`PIONEX:${base==="WTI"?"CL":base}USDT.P`:"";
}
async function loadTradingViewAlertPrices(alerts,ma3Out=null){
  const rows=alerts.filter(x=>x.type!=="SPOT").map(x=>({alert:x,ticker:alertTradingViewTicker(x.symbol)})).filter(x=>x.ticker);
  const out=new Map();
  for(let i=0;i<rows.length;i+=200){
    const chunk=rows.slice(i,i+200);
    const needsMa3=ma3Out!==null&&chunk.some(x=>x.alert.source==='MA3_LIVE');
    const body={filter:[],options:{lang:"en"},symbols:{query:{types:[]},tickers:chunk.map(x=>x.ticker)},
      columns:needsMa3?["name","close","close[1]","close[2]"]:["name","close"],range:[0,Math.max(50,chunk.length+10)]};
    const r=await fetch("https://scanner.tradingview.com/crypto/scan",{method:"POST",headers:{"Accept":"application/json","Content-Type":"text/plain"},body:JSON.stringify(body)});
    if(!r.ok) throw httpError(502,`TradingView alert scan failed: ${r.status}`);
    const p=await r.json();
    const byTv=new Map(chunk.map(x=>[x.ticker,x.alert.symbol]));
    for(const row of (p?.data||[])){
      const symbol=byTv.get(String(row?.s||"").toUpperCase());
      const price=Number(row?.d?.[1]);
      if(!symbol||!Number.isFinite(price)||price<=0)continue;
      out.set(symbol,price);
      if(needsMa3){
        const yesterday=Number(row?.d?.[2]),dayBefore=Number(row?.d?.[3]);
        if(Number.isFinite(yesterday)&&yesterday>0&&Number.isFinite(dayBefore)&&dayBefore>0)
          ma3Out.set(symbol,(price+yesterday+dayBefore)/3);
      }
    }
  }
  return out;
}
async function loadSpotAlertPrices(alerts){
  const spot=alerts.filter(x=>x.type==="SPOT");
  const out=new Map();
  if(!spot.length) return out;
  const p=await loadMonitorTickers("SPOT");
  const wanted=new Set(spot.map(x=>x.symbol));
  for(const row of (p?.tickers||[])){
    const symbol=String(row?.symbol||"").toUpperCase();
    const price=Number(row?.price);
    if(wanted.has(symbol)&&Number.isFinite(price)&&price>0) out.set(symbol,price);
  }
  return out;
}
// Crossing is verified from two observations, not a one-time inequality.
function monitorAlertReached(alert,previous,price){
  return Boolean(alert?.armed)&&monitorAlertCrossed(alert,previous,price);
}
function formatAlertTarget(value){
  const n=Number(value);
  if(!Number.isFinite(n)) return String(value??"");
  if(Number.isInteger(n)) return String(n);
  // Tiny Pionex quotes (e.g. PEPE) must retain their significant digits.
  return n.toLocaleString('en-US',{useGrouping:false,maximumFractionDigits:15});
}
function formatTaiwanDateTime(value=Date.now()){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).formatToParts(new Date(value));
  const get=t=>parts.find(x=>x.type===t)?.value||"";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}
async function sendTelegramPriceAlert(env,alert,triggeredAt=Date.now()){
  const token=telegramBotToken(env), chatId=telegramChatId(env);
  if(!token||!chatId) throw httpError(500,"Telegram Worker secrets not configured");
  const direction=alert.direction==='BELOW'?'下破':'上破';
  const typeLabel=alert.source==='MA3_LIVE'?'日 MA3（即時）':'價格';
  const measured=alert.source==='MA3_LIVE'?`\n觸發 MA3：${formatAlertTarget(alert.last_price)}`:'';
  const memo=alert.note?`\n備註：${alert.note}`:'';
  const text=`${alertBaseSymbol(alert.symbol)}｜${typeLabel}${direction}提醒\n目標價格：${formatAlertTarget(alert.target_price)}${measured}\n通知時間：${formatTaiwanDateTime(triggeredAt)}${memo}`;
  const r=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chatId,text,disable_web_page_preview:true})});
  let payload=null; try{payload=await r.json();}catch(_){}
  if(!r.ok||payload?.ok===false) throw httpError(502,`Telegram send failed: ${payload?.description||r.status}`);
  return {text,message_id:payload?.result?.message_id||null};
}
async function readMonitorPriceAlertStatus(env){
  try{
    const obj=await env.JSON_BUCKET.get(MONITOR_PRICE_ALERT_STATUS_KEY);
    if(!obj) return null;
    const p=JSON.parse(await obj.text());
    return p&&typeof p==="object"?p:null;
  }catch(_){ return null; }
}
async function writeMonitorPriceAlertStatus(env,status){
  const payload={...status,stored_at:new Date().toISOString()};
  await env.JSON_BUCKET.put(MONITOR_PRICE_ALERT_STATUS_KEY,JSON.stringify(payload,null,2),{
    httpMetadata:{contentType:"application/json; charset=utf-8"}
  });
  return payload;
}
async function checkMonitorPriceAlerts(env,source="manual"){
  const existing=await readMonitorPriceAlerts(env);
  const now=Date.now();

  if(!existing.alerts.length){
    const result={source,checked_at:new Date(now).toISOString(),checked:0,triggered:[],remaining:0,alerts:[],errors:[]};
    if(source!=="monitor-page")await writeMonitorPriceAlertStatus(env,{...result,triggered_count:0,ok:true});
    return result;
  }

  if(!hasTelegramConfig(env)){
    const message="Telegram Worker secrets not configured";
    if(source!=="monitor-page")await writeMonitorPriceAlertStatus(env,{
      source,checked_at:new Date(now).toISOString(),checked:existing.alerts.length,
      triggered_count:0,remaining:existing.alerts.length,ok:false,errors:[message]
    });
    throw httpError(500,message);
  }

  const prices=new Map(),ma3Values=new Map(),errors=[];
  // The page's optional 10-second check preserves PRICE alerts only.
  // Live MA3 runs once/minute from Cron, even when the page is closed.
  const checkMa3=source!=="monitor-page";
  const scannerAlerts=existing.alerts.filter(a=>a.type!=="SPOT"&&(a.source==="PRICE"||checkMa3));
  const spotAlerts=existing.alerts.filter(a=>a.type==="SPOT"&&a.source==="PRICE");
  const [perpResult,spotResult]=await Promise.allSettled([
    scannerAlerts.length?loadTradingViewAlertPrices(scannerAlerts,checkMa3?ma3Values:null):new Map(),
    spotAlerts.length?loadSpotAlertPrices(spotAlerts):new Map()
  ]);
  if(perpResult.status==="fulfilled") for(const [k,v] of perpResult.value) prices.set(k,v);
  else errors.push(perpResult.reason?.message||String(perpResult.reason));
  if(spotResult.status==="fulfilled") for(const [k,v] of spotResult.value) prices.set(k,v);
  else errors.push(spotResult.reason?.message||String(spotResult.reason));

  const remaining=[]; const triggered=[];
  let changed=false;
  for(const alert of existing.alerts){
    if(alert.source==='MA3_LIVE'){
      if(!checkMa3){remaining.push(alert);continue;}
      if(alert.pending_delivery){
        try{const sent=await sendTelegramPriceAlert(env,alert,now);
          triggered.push({id:alert.id,symbol:alert.symbol,target_price:alert.target_price,price:alert.last_price,telegram_message_id:sent.message_id});changed=true;continue;
        }catch(err){errors.push(`${alert.symbol}: ${err?.message||String(err)}`);remaining.push(alert);continue;}
      }
      const value=ma3Values.get(alert.symbol);
      if(!Number.isFinite(value)||value<=0){
        errors.push(`${alert.symbol}: TradingView 日 MA3 資料不足，待取得現價及前兩日收盤`);
        remaining.push(alert);continue;
      }
      if(alert.last_price===null){
        // First verified live observation, never invent a prior crossing.
        alert.last_price=value;
        alert.armed=monitorAlertStartSide(alert,value);
        changed=true;remaining.push(alert);continue;
      }
      const crossed=monitorAlertReached(alert,alert.last_price,value);
      alert.last_price=value;changed=true;
      if(crossed){
        try{const sent=await sendTelegramPriceAlert(env,alert,now);
          triggered.push({id:alert.id,symbol:alert.symbol,target_price:alert.target_price,price:value,telegram_message_id:sent.message_id});
          continue;
        }catch(err){alert.pending_delivery=true;errors.push(`${alert.symbol}: ${err?.message||String(err)}`);}
      }
      if(!alert.armed&&monitorAlertStartSide(alert,value))alert.armed=true;
      remaining.push(alert);continue;
    }
    const price=prices.get(alert.symbol);
    if(!Number.isFinite(price)||price<=0){remaining.push(alert);continue;}
    // An armed alert requires a transition between two verified prices. If the
    // current quote is already beyond the target at first check, it waits for
    // price to return to the starting side before arming.
    const crossed=alert.pending_delivery||monitorAlertReached(alert,alert.last_price,price);
    if(crossed){
      try{
        const sent=await sendTelegramPriceAlert(env,alert,now);
        triggered.push({id:alert.id,symbol:alert.symbol,target_price:alert.target_price,price,telegram_message_id:sent.message_id});
        changed=true;
        continue;
      }catch(err){
        alert.pending_delivery=true; // retry send after a temporary Telegram error
        errors.push(`${alert.symbol}: ${err?.message||String(err)}`);
      }
    }
    const wasArmed=alert.armed,wasPrice=alert.last_price;
    if(!alert.armed && monitorAlertStartSide(alert,price))alert.armed=true;
    alert.last_price=price;
    if(wasArmed!==alert.armed||wasPrice!==price||alert.pending_delivery)changed=true;
    remaining.push(alert);
  }
  if(changed) await writeMonitorPriceAlerts(env,remaining);

  const result={
    source,
    checked_at:new Date(now).toISOString(),
    checked:existing.alerts.length,
    triggered,
    remaining:remaining.length,
    alerts:remaining,
    errors
  };
  if(source!=="monitor-page")await writeMonitorPriceAlertStatus(env,{
    source:result.source,
    checked_at:result.checked_at,
    checked:result.checked,
    triggered_count:triggered.length,
    remaining:result.remaining,
    ok:errors.length===0,
    errors
  });
  return result;
}

function monitorUniverseRow(row,type){
  if(!row||typeof row!=="object") return null;
  if(row.active===false || row.enable===false) return null;
  const status=String(row.status||row.contract_status||"").toUpperCase();
  if(status && !["TRADING","ACTIVE","ONLINE"].includes(status)) return null;
  let symbol=String(row.symbol||row.display_symbol||row.id||"").trim().toUpperCase().replaceAll("/","_");
  if(!symbol) return null;
  if(type==="PERP" && !symbol.endsWith("_PERP") && symbol.endsWith("_USDT")) symbol += "_PERP";
  const quote=String(row.quote||row.quoteCurrency||row.quote_currency||"").trim().toUpperCase() || (symbol.includes("_USDT")?"USDT":"");
  if(quote!=="USDT" || !symbol.includes("_USDT")) return null;
  const base=symbol.replace(/_USDT(?:_PERP)?$/,"");
  const source_base=String(row.source_base||row.base||row.baseCurrency||row.base_currency||"").trim().toUpperCase();
  return {symbol,type,base,quote:"USDT",...(source_base&&source_base!==base?{source_base}:{})};
}
function monitorFallbackUniverse(){
  const map=new Map();
  const add=(symbol,type)=>{
    const clean=monitorUniverseRow({symbol,quoteCurrency:"USDT",status:"TRADING",enable:true},type);
    if(clean) map.set(`${clean.type}:${clean.symbol}`,clean);
  };
  for(const base of MONITOR_FALLBACK_CRYPTO){ add(`${base}_USDT_PERP`,"PERP"); add(`${base}_USDT`,"SPOT"); }
  for(const symbol of Object.keys(PIONEX_RWA_SEED_SYMBOLS||{})) add(symbol,"PERP");
  return [...map.values()].sort((a,b)=>a.base.localeCompare(b.base)||a.type.localeCompare(b.type));
}
async function loadMonitorUniverse(env){
  let cached=null;
  try{const obj=await env.JSON_BUCKET.get(MONITOR_UNIVERSE_KEY);if(obj)cached=JSON.parse(await obj.text());}catch(_){}
  if(cached?.symbols?.length){
    return {...cached,symbols:cached.symbols.map(row=>monitorUniverseRow(row,String(row?.type||"PERP").toUpperCase())).filter(Boolean),cache_state:"R2",partial:false};
  }
  // Never fail the add-symbol dialog. The fallback is intentionally partial;
  // the scheduled GitHub sync will replace it with the complete current Pionex list in R2.
  return {
    schema_version:"pionex-monitor-universe-fallback-v1",
    fetched_at:null,
    source:"embedded fallback (waiting for R2 full-universe sync)",
    symbols:monitorFallbackUniverse(),
    errors:["R2 full Pionex universe not seeded yet"],
    cache_state:"FALLBACK",
    partial:true
  };
}
const MONITOR_RATE_LIMIT_KEY = "pionex/cache/monitor_rate_limit.json";
// A 429 from Pionex is an IP-wide temporary ban, NOT a request-level error.
// A shared R2 marker prevents another browser/symbol/background refresh from
// immediately extending the upstream ban. Local marker reduces R2 reads in an
// active isolate, while R2 propagates the cooldown to other isolates.
let monitorLocalCooldownUntil=0;
async function monitorCooldownSeconds(env){
  let until=monitorLocalCooldownUntil;
  try{
    const obj=await env?.JSON_BUCKET?.get(MONITOR_RATE_LIMIT_KEY);
    if(obj){const record=JSON.parse(await obj.text());until=Math.max(until,Number(record.until)||0);}
  }catch(_){/* If R2 is unavailable, the local protection still applies. */}
  return Math.max(0,Math.ceil((until-Date.now())/1000));
}
async function monitorSetCooldown(env,retrySeconds){
  const seconds=Math.max(65,Math.min(900,Math.ceil(Number(retrySeconds)||65)));
  const until=Date.now()+seconds*1000;
  monitorLocalCooldownUntil=Math.max(monitorLocalCooldownUntil,until);
  try{await env?.JSON_BUCKET?.put(MONITOR_RATE_LIMIT_KEY,JSON.stringify({until:monitorLocalCooldownUntil,
    updated_at:new Date().toISOString()}),{httpMetadata:{contentType:"application/json; charset=utf-8"}});}catch(_){}
  return seconds;
}
function monitorHistoryKey(symbol,interval,limit,endTime){
  return `pionex/cache/monitor_history/${interval}/${encodeURIComponent(symbol)}/${endTime}_${limit}.json`;
}
async function loadMonitorHistoryPage(env,symbol,interval,limit,endTime){
  const key=monitorHistoryKey(symbol,interval,limit,endTime);
  try{
    const obj=await env?.JSON_BUCKET?.get(key);
    if(obj){
      const saved=JSON.parse(await obj.text());
      if(saved.symbol===symbol&&saved.interval===interval&&saved.endTime===endTime&&
        Array.isArray(saved.klines))return {...saved,cached:true};
    }
  }catch(_){}
  // The rate gate must be checked AFTER the cache: old immutable pages remain
  // available even when new Pionex requests are temporarily rate-limited.
  const klines=await fetchMonitorKlines(symbol,interval,limit,endTime,env);
  const payload={symbol,interval,endTime,klines,fetched_at:new Date().toISOString()};
  try{await env?.JSON_BUCKET?.put(key,JSON.stringify(payload),
    {httpMetadata:{contentType:"application/json; charset=utf-8"}});}catch(_){}
  return {...payload,cached:false};
}
function monitorKlineCacheKey(symbol,interval){return `pionex/cache/monitor_klines/${interval}/${encodeURIComponent(symbol)}.json`;}
function monitorKlineTtlMs(interval){
  if(interval==="1M") return 8_000;
  if(interval==="15M") return 20_000;
  if(interval==="1D") return 5*60_000;
  return MONITOR_KLINE_TTL_MS;
}
function normalizeMonitorKlines(rows){
  return (Array.isArray(rows)?rows:[]).map(r=>({time:Number(r?.time),open:Number(r?.open),high:Number(r?.high),low:Number(r?.low),close:Number(r?.close),volume:Number(r?.volume||0)})).filter(r=>Number.isFinite(r.time)&&[r.open,r.high,r.low,r.close].every(Number.isFinite)).sort((a,b)=>a.time-b.time);
}
async function fetchMonitorKlines(symbol,interval,limit,endTime=null,env=null){
  const cooling=await monitorCooldownSeconds(env);
  if(cooling>0){const e=httpError(429,"Pionex history is cooling down after rate limit");e.retryAfter=cooling;throw e;}
  const u=new URL("https://api.pionex.com/api/v1/market/klines"); u.searchParams.set("symbol",symbol);u.searchParams.set("interval",interval);u.searchParams.set("limit",String(limit));
  if(endTime!==null)u.searchParams.set("endTime",String(endTime));
  const r=await fetch(u.toString(),{headers:{"Accept":"application/json","User-Agent":"Mozilla/5.0 SStateMarketTerminal/0.3.04"}});
  if(r.status===429){
    const e=httpError(429,"Pionex klines temporarily rate-limited; retry later");
    const raw=Number(r.headers.get("Retry-After"));
    e.retryAfter=await monitorSetCooldown(env,Number.isFinite(raw)&&raw>0?raw:65);
    throw e;
  }
  if(!r.ok) throw httpError(502,`Pionex klines failed: ${r.status}`);
  const p=await r.json();
  if(p?.result===false||p?.ok===false||!Array.isArray(p?.data?.klines))
    throw httpError(502,"Pionex klines returned an invalid response");
  const klines=normalizeMonitorKlines(p.data.klines);
  if(!klines.length && endTime===null) throw httpError(502,"Pionex klines returned no data");
  return klines;
}
async function loadMonitorKlines(env,symbol,interval,limit,force=false){
  const key=monitorKlineCacheKey(symbol,interval); let cached=null;
  try{const obj=await env.JSON_BUCKET.get(key);if(obj)cached=JSON.parse(await obj.text());}catch(_){}
  if(!force && cached?.fetched_at && Array.isArray(cached?.klines) && cached.klines.length>=limit){
    const age=Date.now()-Date.parse(cached.fetched_at);
    if(Number.isFinite(age)&&age>=0&&age<monitorKlineTtlMs(interval)) return {...cached,klines:cached.klines.slice(-limit),source:"R2_FRESH"};
  }
  try{
    const klines=await fetchMonitorKlines(symbol,interval,limit,null,env); const payload={symbol,interval,fetched_at:new Date().toISOString(),klines};
    await env.JSON_BUCKET.put(key,JSON.stringify(payload),{httpMetadata:{contentType:"application/json; charset=utf-8"}});
    return {...payload,source:"PIONEX_LIVE"};
  }catch(e){
    if(cached?.klines?.length) return {...cached,klines:cached.klines.slice(-limit),source:"R2_STALE",refresh_error:e?.message||String(e)};
    throw e;
  }
}

async function loadMonitorTickers(type){
  const market=String(type||"PERP").toUpperCase()==="SPOT"?"SPOT":"PERP";
  const cache=typeof caches!=="undefined"?caches.default:null;
  const cacheKey=new Request(`https://sstate-monitor-cache.local/tickers?type=${market}`,{method:"GET"});
  if(cache){
    try{
      const hit=await cache.match(cacheKey);
      if(hit){
        const p=await hit.json();
        if(Array.isArray(p?.tickers)&&p.tickers.length) return {...p,source:"WORKER_CACHE"};
      }
    }catch(_){}
  }
  const u=new URL("https://api.pionex.com/api/v1/market/tickers");
  u.searchParams.set("type",market);
  const r=await fetch(u.toString(),{headers:{"Accept":"application/json","User-Agent":"Mozilla/5.0 SStateMarketTerminal/0.3.05"}});
  if(r.status===429) throw httpError(429,"Pionex tickers temporarily rate-limited; retry later");
  if(!r.ok) throw httpError(502,`Pionex tickers failed: ${r.status}`);
  const p=await r.json();
  const rows=Array.isArray(p?.data?.tickers)?p.data.tickers:[];
  const tickers=rows.map(x=>({
    symbol:String(x?.symbol||"").toUpperCase(),
    time:Number(x?.time||Date.now()),
    price:Number(x?.close)
  })).filter(x=>x.symbol.includes("_USDT")&&Number.isFinite(x.price)&&x.price>0);
  if(!tickers.length) throw httpError(502,"Pionex tickers returned no usable USDT prices");
  const payload={type:market,fetched_at:new Date().toISOString(),source:"PIONEX_TICKERS",tickers};
  if(cache){
    try{
      const resp=new Response(JSON.stringify(payload),{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=8"}});
      await cache.put(cacheKey,resp);
    }catch(_){}
  }
  return payload;
}

async function proxyTradingViewChartWebSocket(request){
  const upgrade=String(request.headers.get("Upgrade")||"").toLowerCase();
  if(upgrade!=="websocket") throw httpError(426,"WebSocket upgrade required");

  const upstreamUrl=new URL("https://data.tradingview.com/socket.io/websocket");
  upstreamUrl.searchParams.set("from","chart/");
  upstreamUrl.searchParams.set("date",new Date().toISOString());
  const upstreamResponse=await fetch(upstreamUrl.toString(),{
    headers:{
      Upgrade:"websocket",
      Origin:"https://www.tradingview.com"
    }
  });
  const upstream=upstreamResponse.webSocket;
  if(upstreamResponse.status!==101||!upstream){
    throw httpError(502,`TradingView chart WebSocket upstream failed: ${upstreamResponse.status}`);
  }
  upstream.accept();

  const pair=new WebSocketPair();
  const client=pair[0],browser=pair[1];
  browser.accept();
  let closed=false;
  const closeBoth=(code=1000,reason="closed")=>{
    if(closed)return; closed=true;
    try{browser.close(code,reason);}catch(_){}
    try{upstream.close(code,reason);}catch(_){}
  };

  browser.addEventListener("message",event=>{
    try{upstream.send(event.data);}catch(_){closeBoth(1011,"TradingView upstream send failed");}
  });
  browser.addEventListener("close",()=>closeBoth(1000,"browser closed"));
  browser.addEventListener("error",()=>closeBoth(1011,"browser socket error"));

  upstream.addEventListener("message",event=>{
    try{browser.send(event.data);}catch(_){closeBoth(1011,"browser send failed");}
  });
  upstream.addEventListener("close",()=>closeBoth(1012,"TradingView upstream closed"));
  upstream.addEventListener("error",()=>closeBoth(1011,"TradingView upstream error"));

  return new Response(null,{status:101,webSocket:client});
}

async function proxyPionexPublicWebSocket(request){
  const upgrade=String(request.headers.get("Upgrade")||"").toLowerCase();
  if(upgrade!=="websocket") throw httpError(426,"WebSocket upgrade required");

  // A normal browser connection to wss://ws.pionex.com/wsPub carries an Origin header and
  // Pionex currently rejects that handshake with HTTP 403. An outbound Worker WebSocket
  // upgrade does not inherit the browser Origin, so it can act as a transparent relay.
  const upstreamResponse=await fetch("https://ws.pionex.com/wsPub",{headers:{Upgrade:"websocket"}});
  const upstream=upstreamResponse.webSocket;
  if(upstreamResponse.status!==101||!upstream){
    throw httpError(502,`Pionex WebSocket upstream failed: ${upstreamResponse.status}`);
  }
  upstream.accept();

  const pair=new WebSocketPair();
  const client=pair[0], browser=pair[1];
  browser.accept();
  let closed=false;
  const closeBoth=(code=1000,reason="closed")=>{
    if(closed)return; closed=true;
    try{browser.close(code,reason);}catch(_){}
    try{upstream.close(code,reason);}catch(_){}
  };

  browser.addEventListener("message",event=>{
    try{
      // Heartbeat is handled inside the relay; swallowing browser PONG avoids double replies
      // counting against Pionex's 5 client-messages/sec connection limit.
      if(typeof event.data==="string"){
        try{const m=JSON.parse(event.data);if(String(m?.op||"").toUpperCase()==="PONG")return;}catch(_){}
      }
      upstream.send(event.data);
    }catch(_){closeBoth(1011,"upstream send failed");}
  });
  browser.addEventListener("close",()=>closeBoth(1000,"browser closed"));
  browser.addEventListener("error",()=>closeBoth(1011,"browser socket error"));

  upstream.addEventListener("message",event=>{
    (async()=>{
      try{
        let data=event.data;
        let text=null;
        if(typeof data==="string") text=data;
        else if(data instanceof ArrayBuffer) text=new TextDecoder().decode(data);
        else if(typeof Blob!=="undefined" && data instanceof Blob) text=await data.text();
        if(text!==null){
          try{
            const m=JSON.parse(text);
            if(String(m?.op||"").toUpperCase()==="PING"){
              const pong={op:"PONG"};
              if(Number.isFinite(Number(m?.timestamp)))pong.timestamp=Number(m.timestamp);
              upstream.send(JSON.stringify(pong));
            }
          }catch(_){}
          browser.send(text);
        }else{
          browser.send(data);
        }
      }catch(_){closeBoth(1011,"browser send failed");}
    })();
  });
  upstream.addEventListener("close",()=>closeBoth(1012,"Pionex upstream closed"));
  upstream.addEventListener("error",()=>closeBoth(1011,"Pionex upstream error"));

  return new Response(null,{status:101,webSocket:client});
}

function safeMemoText(v,maxLen){
  return String(v ?? "").replace(/\u0000/g, "").trim().slice(0, maxLen);
}
function requireInternal(request, env){ const auth=request.headers.get("Authorization")||""; if(!env.CALLBACK_TOKEN || auth!==`Bearer ${env.CALLBACK_TOKEN}`) throw httpError(401,"unauthorized"); }
function httpError(status,message){ const e=new Error(message); e.status=status; return e; }
function json(value,status,origin){ const headers=new Headers({"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}); applyCors(headers,origin); return new Response(JSON.stringify(value,null,2),{status,headers}); }

// Official CMC Fear & Greed (keyless) on the EXISTING SState Worker.
// No secret, no fabricated current day, no independent stale R2 records.
async function serveOfficialCmcFearGreed(url, origin){
  const kind = url.pathname.slice('/api/monitor/cmc-fear-greed/'.length);
  if(kind !== 'latest' && kind !== 'historical')
    return json({ok:false,code:'CMC_BAD_KIND',error:'CMC kind must be latest or historical'},404,origin);
  const limit = Math.max(2,Math.min(370,Math.floor(Number(url.searchParams.get('limit'))||370)));
  const target = 'https://pro-api.coinmarketcap.com/public-api/v3/fear-and-greed/' + kind
    + (kind === 'historical' ? '?limit=' + limit : '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);
  let response;
  try{
    response = await fetch(target, {method:'GET',headers:{Accept:'application/json'},signal:controller.signal,redirect:'follow'});
    if(!response.ok) return json({ok:false,code:'CMC_UPSTREAM_HTTP',error:'CMC public API HTTP '+response.status,source:'CMC_PUBLIC_KEYLESS'},502,origin);
    const payload = await response.json();
    const errorCode = payload?.status?.error_code;
    if(errorCode !== null && errorCode !== undefined && String(errorCode) !== '0')
      return json({ok:false,code:'CMC_UPSTREAM_STATUS',error:String(payload.status.error_message||errorCode),source:'CMC_PUBLIC_KEYLESS'},502,origin);
    if(kind === 'latest'){
      const row = payload?.data;
      const value = Number(row?.value);
      const stamp = row?.update_time ?? row?.timestamp;
      const epoch = typeof stamp === 'number' || /^\d+$/.test(String(stamp||''))
        ? Number(stamp) * (Number(stamp)<1e12?1000:1) : Date.parse(stamp);
      if(row?.value==null || !Number.isFinite(value) || value<0 || value>100 || !Number.isFinite(epoch) || epoch<=0 || epoch>Date.now()+180000)
        return json({ok:false,code:'CMC_BAD_LATEST',error:'CMC latest must include a real value and update_time',source:'CMC_PUBLIC_KEYLESS'},502,origin);
      return json({ok:true,source:'CMC_PUBLIC_KEYLESS',fetched_at:new Date().toISOString(),data:{
        value,update_time:new Date(epoch).toISOString(),value_classification:String(row.value_classification||'')
      }},200,origin);
    }
    if(!Array.isArray(payload?.data))
      return json({ok:false,code:'CMC_BAD_HISTORY',error:'CMC historical records are missing',source:'CMC_PUBLIC_KEYLESS'},502,origin);
    return json({ok:true,source:'CMC_PUBLIC_KEYLESS',fetched_at:new Date().toISOString(),data:payload.data.map(item=>({
      timestamp:item?.timestamp,value:item?.value,value_classification:item?.value_classification
    }))},200,origin);
  }catch(err){
    return json({ok:false,code:'CMC_NETWORK',error:'CMC public API unavailable: '+String(err?.message||err),source:'CMC_PUBLIC_KEYLESS'},502,origin);
  }finally{clearTimeout(timeout);}
}

// CoinGlass V4 maximum-pain. This is an authenticated CoinGlass response,
// not a transformed live Pionex price. Cloudflare cache bounds API usage.
async function serveCoinGlass7d(request,env,origin){
  const key=String(env.COINGLASS_API_KEY||'').trim();
  if(!key)return json({ok:false,error:'CoinGlass official 7D API not configured: set COINGLASS_API_KEY (Professional / Enterprise plan)',code:'COINGLASS_KEY_NOT_CONFIGURED'},503,origin);
  const cacheKey=new Request(new URL('/api/monitor/coinglass-7d?range=7d',request.url).href);
  const cache=typeof caches!=='undefined'&&caches.default?caches.default:null;
  if(cache){
    try{const hit=await cache.match(cacheKey);if(hit)return cors(hit,origin);}catch(_){/* cache is optional */}
  }
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),14000);
  let upstream;
  try{
    upstream=await fetch('https://open-api-v4.coinglass.com/api/futures/liquidation/max-pain?range=7d',{
      signal:ctrl.signal,headers:{accept:'application/json','CG-API-KEY':key},redirect:'error'});
  }catch(err){
    return json({ok:false,code:'COINGLASS_NETWORK',error:'CoinGlass V4 connection failed: '+String(err?.message||err)},502,origin);
  }finally{clearTimeout(timer);}
  if(!upstream.ok)return json({ok:false,code:'COINGLASS_HTTP',error:'CoinGlass V4 HTTP '+upstream.status},502,origin);
  let body;
  try{body=await upstream.json();}catch(_){return json({ok:false,code:'COINGLASS_BAD_JSON',error:'CoinGlass V4 did not return JSON'},502,origin);}
  if(String(body?.code)!=='0'||!Array.isArray(body?.data))return json({ok:false,code:'COINGLASS_BAD_RESPONSE',error:'CoinGlass V4 invalid response: '+String(body?.msg||body?.code||'no data')},502,origin);
  const valid=x=>{const n=typeof x==='string'?Number(x.replaceAll(',','')):Number(x);return Number.isFinite(n)&&n>0?n:null;};
  const data=[];
  for(const item of body.data){
    const symbol=String(item?.symbol||'').trim().toUpperCase();
    if(!/^[A-Z0-9]{2,24}$/.test(symbol))continue;
    const lp=valid(item.long_max_pain_liq_price),sp=valid(item.short_max_pain_liq_price);
    if(!lp||!sp||lp===sp)continue;
    const upper=Math.max(lp,sp),lower=Math.min(lp,sp);
    const longAmount=valid(item.long_max_pain_liq_level),shortAmount=valid(item.short_max_pain_liq_level);
    data.push({symbol,maxLongLiquidationPrice:upper,maxShortLiquidationPrice:lower,
      maxLongLiquidationLevel:lp===upper?longAmount:shortAmount,
      maxShortLiquidationLevel:lp===lower?longAmount:shortAmount,price:valid(item.price)});
  }
  if(!data.length)return json({ok:false,code:'COINGLASS_EMPTY',error:'CoinGlass V4 returned no valid 7D upper/lower pairs'},502,origin);
  const response=new Response(JSON.stringify({ok:true,source:'CoinGlass Official API V4',range:'7d',version:'official-v4',updatedAt:Date.now(),data}),
    {status:200,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60'}});
  if(cache){try{await cache.put(cacheKey,response.clone());}catch(_){/* return fresh even if caching failed */}}
  return cors(response,origin);
}

function cors(response,origin){ const h=new Headers(response.headers); applyCors(h,origin); return new Response(response.body,{status:response.status,headers:h}); }
function applyCors(headers,origin){ headers.set("Access-Control-Allow-Origin",origin); headers.set("Access-Control-Allow-Methods","GET,POST,PUT,DELETE,OPTIONS"); headers.set("Access-Control-Allow-Headers","Content-Type,Authorization"); headers.set("Vary","Origin"); }
