/* Multi-Asset Liquidity Radar v1.0.0 — watchlist from user's chosen symbols. */
(function(g){ 'use strict';
const crypto=["AAVE","ARB","AVAX","BTC","ENA","ETH","FIL","HBAR","HYPE","INJ","NEAR","ONDO","OP","PENDLE","PEPE","SOL","SUI","TIA","UNI","WLD","ZEC"];
// CRMX deliberately excluded. SOXLX explicitly called out in user's CoinGlass example.
const tokenized=[];
const cgOverrides={CL:['CL'],MUX:['MU'],XAU:['XAU'],PEPE:['1000PEPE']};
const all=[...crypto.map(id=>({id,group:'crypto'})),...tokenized.map(id=>({id,group:'stock'}))].map(s=>({
 ...s,pionex:(s.id==='LIGHTER'?'LIT':s.id==='CL'?'WTI':s.id)+'_USDT_PERP',tv:'PIONEX:'+s.id+'USDT.P',cg:cgOverrides[s.id]||[s.group==='stock'?s.id.replace(/X$/,''):s.id]
}));
g.LIQ_SYMBOLS=Object.freeze(all);
g.LIQ_VERSION='2.2.0-rc.1';
})(window);
