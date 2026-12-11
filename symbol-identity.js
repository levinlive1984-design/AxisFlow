/* AxisFlow: visible ticker is derived from Pionex contract.symbol, never baseCurrency/name.
 * Keep the original TradingView ticker and internal workspace keys separately. */
(function(g){'use strict';
 const aliases=new Map();
 // Verified against the Pionex R2 contract universe (2026-12-10); use only when catalog cannot be loaded.
 const legacyTvSymbols=Object.freeze({LIGHTER:'LIT_USDT_PERP',CL:'WTI_USDT_PERP'});
 const short=raw=>String(raw||'').trim().toUpperCase().replace(/_USDT_PERP$/,'').replace(/_USDT$/,'');
 const fromContract=contract=>short(typeof contract==='object'&&contract?contract.symbol:contract);
 const register=(id,symbol)=>{const key=short(id),full=String(symbol||'').trim().toUpperCase();if(key&&full.endsWith('_USDT_PERP'))aliases.set(key,fromContract(full));};
 const display=id=>aliases.get(short(id))||fromContract(id);
 function directory(rows){
   const bySymbol=new Map(),byAlias=new Map();
   for(const row of Array.isArray(rows)?rows:[]){
     const symbol=String(row?.symbol||'').trim().toUpperCase();
     if(!/^[A-Z0-9]{1,32}_USDT_PERP$/.test(symbol)||row.active===false||row.enable===false)continue;
     const status=String(row.status||row.contract_status||'').toUpperCase();
     if(status&&!['TRADING','ACTIVE','ONLINE'].includes(status))continue;
     const key=fromContract(symbol);bySymbol.set(key,symbol);
     for(const raw of [row.base,row.source_base,row.baseCurrency,row.base_currency]){
       const alias=short(raw);if(alias&&alias!==key&&!byAlias.has(alias))byAlias.set(alias,symbol);
     }
   }
   return {resolve(raw){const key=short(raw);return bySymbol.get(key)||byAlias.get(key)||legacyTvSymbols[key]||null;},size:bySymbol.size};
 }
 g.AxisFlowSymbol=Object.freeze({fromContract,display,register,directory});
})(window);
