/* Scan table, SVG candle inspection, stage filters, CSV export. No SVG/network side effects. */
(function(g){'use strict';const SF=g.SweepFlow=g.SweepFlow||{};
const colors={SWEEP:'#ae85ff',TURN:'#36dd91',PULLBACK:'#ffb953',ENTRY:'#41baff',INVALID:'#fd7382',NONE:'#8598af',UNKNOWN:'#879bad'};
const names={SWEEP:'掃',TURN:'轉',PULLBACK:'回',ENTRY:'進',INVALID:'失效',NONE:'非訊號',UNKNOWN:'無資料'};
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fmt=v=>!Number.isFinite(Number(v))||v===null?'—':Number(v)>=100?Number(v).toLocaleString('en-US',{maximumFractionDigits:2}):Number(v)>=1?Number(v).toFixed(4).replace(/0+$/,'').replace(/\.$/,''):Number(v).toPrecision(5).replace(/0+$/,'').replace(/\.$/,'');
const date=t=>t?new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'—';
function badge(v){return `<span class="stage stage-${esc(v)}">${names[v]||'—'}</span>`;}
function row(r,selected){const a=r.result||{state:'UNKNOWN'},count=a.swept?.length||0,broken=a.broken?.length||0,reclaimed=a.reclaimed?.length||0;const source=esc(r.source||'—'),stale=r.source==='stale'||r.stale;
const bottom=a.guard||a.swept?.[0]||null;const stage=a.state;
const confirm=stage==='ENTRY'?'<span class="ok">✓ 已確認</span>':stage==='PULLBACK'?'<span class="warn">◷ 待確認</span>': '—';
const score=Number.isFinite(a.score)?`<strong class="score ${a.score>=75?'hi':''}">${a.score}</strong>`:'—';
return `<tr data-symbol="${esc(r.item.symbol)}" class="${selected?'selected':''} ${stale?'stale':''}" tabindex="0" aria-label="查看 ${esc(r.item.base)} 事件圖" title="最後已收盤：${date(a.lastTime)} · ${source}">
<td class="symbol">${esc(r.item.base)}<span class="tiny">${esc(r.item.symbol)}</span></td><td class="number">${fmt(r.item.price??a.closedPrice)}<span class="tiny">${r.item.price?'現價參考':'已收盤價'}</span></td><td>${badge(stage)}</td><td class="center">${count?`<b>${count}</b> 層`:'—'}</td>
<td>${broken?`${reclaimed}/${broken} <span class="tiny">${esc(a.reclaimed.join('、'))}</span>`:'—'}</td><td>${bottom?esc(bottom.label)+' · '+fmt(bottom.price):'—'}</td>
<td>${a.guard?esc(a.guard.label)+' · '+fmt(a.guard.price):bottom?esc(bottom.label):'—'}</td><td>${confirm}</td>
<td>${a.guard?esc(a.guard.label)+' 下方':'—'}</td><td>${a.mss?'前高 / '+fmt(a.mss):'前高 / Buyside'}</td><td>${score}</td>
<td class="reason" title="${esc(a.reason)}">${esc(a.reason||r.error||'—')}<span class="tiny">${date(a.lastTime)} · ${source}${stale?' · 過期':''}</span></td></tr>`;}
function table(rows,selected){return rows.length?rows.map(r=>row(r,r.item.symbol===selected)).join(''):'<tr class="empty"><td colspan="12">尚無符合條件的標的。可重新設定篩選條件或啟動掃描。</td></tr>';}
function chart(result){if(!result?.bars?.length)return '<div class="empty-chart">尚無 K 線資料</div>';const bs=result.bars,from=Math.max(0,bs.length-65),view=bs.slice(from),W=1000,H=365,L=44,R=108,T=18,B=33;
 const levels=(result.levels||[]).filter(l=>l.price>0);let high=Math.max(...view.map(b=>b.h)),low=Math.min(...view.map(b=>b.l));for(const l of levels){if(l.price>low*.75&&l.price<high*1.25){high=Math.max(high,l.price);low=Math.min(low,l.price);}}
 low*=.985;high*=1.015;const y=p=>T+(H-T-B)*(Math.log(high)-Math.log(p))/(Math.log(high)-Math.log(low)||1),x=i=>L+(i-from+.5)*(W-L-R)/view.length,dx=(W-L-R)/view.length,cw=Math.max(2,dx*.66);
 let s=`<svg viewBox="0 0 ${W} ${H}" class="candle-chart" role="img" aria-label="最近已收盤日線與掃轉回進事件"><rect width="${W}" height="${H}" fill="#0a2032"/>`;
 const ticks=6;for(let k=0;k<=ticks;k++){const p=low*Math.pow(high/low,k/ticks),yy=y(p);s+=`<line x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}" stroke="#17334b"/><text x="${L-6}" y="${yy+4}" fill="#7d9bb6" text-anchor="end" font-size="11">${fmt(p)}</text>`;}
 for(let j=0;j<view.length;j++){const b=view[j],xx=x(from+j),cc=b.c>=b.o?'#29c59b':'#ee617b';s+=`<line x1="${xx}" y1="${y(b.h)}" x2="${xx}" y2="${y(b.l)}" stroke="${cc}" stroke-width="1.4"/><rect x="${xx-cw/2}" y="${Math.min(y(b.o),y(b.c))}" width="${cw}" height="${Math.max(1,Math.abs(y(b.c)-y(b.o)))}" fill="${cc}"/>`;
 if(j%Math.max(1,Math.floor(view.length/8))===0)s+=`<text x="${xx}" y="${H-10}" text-anchor="middle" fill="#85a5c0" font-size="11">${date(b.t).slice(0,5)}</text>`;}
 for(const l of levels){const yy=y(l.price);if(yy<T||yy>H-B)continue;s+=`<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="#40d4dd" stroke-width="1.4" stroke-dasharray="4 3" opacity=".86"/><text x="${W-R+5}" y="${yy+3}" fill="#6de6e7" font-size="12">${esc(l.label)} ${fmt(l.price)}</text>`;}
 for(const ev of result.events||[]){if(ev.index<from||ev.index>=bs.length)continue;const bar=bs[ev.index],xx=x(ev.index),cc=({'掃':'#ba98ff','轉':'#4be99b','回':'#ffd176','進':'#56c3ff','失效':'#ff7883'})[ev.type]||'#fff';const yy=ev.type==='掃'?y(bar.l)+20:y(bar.h)-22;
 s+=`<path d="M${xx} ${ev.type==='掃'?y(bar.l)+3:y(bar.h)-3} L${xx} ${yy+1}" stroke="${cc}" stroke-width="1.5"/><rect x="${xx-14}" y="${yy-15}" width="28" height="21" rx="5" fill="#122c42" stroke="${cc}"/><text x="${xx}" y="${yy}" text-anchor="middle" fill="${cc}" font-weight="bold" font-size="13">${ev.type}</text>`;}
 s+='</svg>';return s;}
function csv(rows){const cols=['symbol','state','live_reference_price','last_closed_price','last_closed_tpe','swept_count','swept','reclaimed','missing','mss','guard','entry','source','reason'];const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';return '\ufeff'+[cols.join(','),...rows.map(r=>{const a=r.result||{};return [r.item.symbol,a.state,r.item.price,a.closedPrice,date(a.lastTime),a.swept?.length,a.swept?.map(x=>x.label).join('|'),a.reclaimed?.join('|'),a.missing?.join('|'),a.mss,a.guard?.price,a.entryPrice,r.source,a.reason].map(q).join(',');})].join('\r\n');}
SF.ui={names,colors,fmt,date,badge,table,chart,csv,esc};
})(typeof window!=='undefined'?window:globalThis);
