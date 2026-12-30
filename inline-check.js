
(function(){
 const allowed=[["NIFTY","NIFTY 50"],["ICICIBANK","ICICI BANK"],["AXISBANK","AXIS BANK"],["RELIANCE","RELIANCE"],["BHARTIARTL","BHARTI AIRTEL"]];
 let selected="NIFTY";
 const el=id=>document.getElementById(id);
 const safe=v=>v===null||v===undefined||v===""?"—":String(v);
 const fmtN=v=>Number.isFinite(Number(v))?Number(v).toLocaleString("en-IN",{maximumFractionDigits:2}):"—";
 function bias(sc){if(!sc?.ready)return "WAIT";return sc.call>sc.put?"CALL BIAS":sc.put>sc.call?"PUT BIAS":"MIXED";}
 function tile(label,value,extra,cls){return `<div class="os-tile ${cls||""}"><small>${label}</small><b>${safe(value)}</b><span>${safe(extra)}</span></div>`}
 function render(){
   if(typeof cache==="undefined"||!cache)return;
   const n=cache.NIFTY,b=cache.BANKNIFTY;
   if(n){const s=chosenScore(n);el("osNifty").textContent=n.ltp?fmtN(n.ltp.ltp):"WAITING";el("osNiftyBias").textContent=bias(s)}
   if(b){const s=chosenScore(b);el("osBank").textContent=b.ltp?fmtN(b.ltp.ltp):"WAITING";el("osBankBias").textContent=bias(s)}
   const x=cache[selected];
   if(!x){el("osSelectedCard").innerHTML='<div class="os-loading">Waiting for instrument data from Upstox…</div>';return}
   const sc=chosenScore(x),b1=stockRangeB1(x),trade=getLockedB1Trade(x,b1);
   const call=sc?.ready?sc.call:null,put=sc?.ready?sc.put:null,side=call===null||put===null?"WAIT":call>put?"CALL":put>call?"PUT":"MIXED";
   const ltp=x.ltp?.ltp,change=x.ltp?.changePercent;
   const rangeReady=Number.isFinite(Number(b1.rangeHigh))&&Number.isFinite(Number(b1.rangeLow))&&Number(b1.rangeHigh)>0&&Number(b1.rangeLow)>0&&Number(b1.rangeHigh)>Number(b1.rangeLow);
   const high=rangeReady?b1.rangeHigh:null,low=rangeReady?b1.rangeLow:null,mid=rangeReady?(Number(high)+Number(low))/2:null;
   const dHigh=rangeReady&&Number.isFinite(Number(ltp))?Math.abs(Number(high)-Number(ltp)):null,dLow=rangeReady&&Number.isFinite(Number(ltp))?Math.abs(Number(ltp)-Number(low)):null;
   const midClass=mid===null?"blue":Number(ltp)<mid?"red":Number(ltp)>mid?"green":"yellow";
   const status=trade?.status||b1.status||"WAIT";
   const callScore=Number(sc?.call),putScore=Number(sc?.put);
   const cardSignal=Number.isFinite(callScore)&&callScore>=70&&callScore>putScore?"call":Number.isFinite(putScore)&&putScore>=70&&putScore>callScore?"put":"wait";
   const confirmedBuy=trade?.status==="RUNNING" && (trade?.side==="CALL"||trade?.side==="PUT");
   const blinkSide=confirmedBuy?trade.side:(cardSignal==="call"?"CALL":cardSignal==="put"?"PUT":null);
   const premiumDayLabel=o=>{const pct=Number(o?.dayChangePercent);if(!Number.isFinite(pct))return {text:"DAY % UNAVAILABLE",cls:"neutral"};const sign=pct>0?"+":pct<0?"−":"";const arrow=pct>0?"▲":pct<0?"▼":"•";return {text:`${arrow} ${sign}${Math.abs(pct).toFixed(2)}% TODAY`,cls:pct>0?"positive":pct<0?"negative":"neutral"};};
   const prevRows=(x.daily?.rows||[]).filter(r=>{const dt=new Date(r.t);return Number.isFinite(dt.getTime())&&dt.toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"})!==new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"})});
   const prevBar=prevRows.length?prevRows[prevRows.length-1]:null;
   const pdh=prevBar?Number(prevBar.h):null,pdl=prevBar?Number(prevBar.l):null, pdm=Number.isFinite(pdh)&&Number.isFinite(pdl)?(pdh+pdl)/2:null;
   const confirm5m=Number(x.five?.rows?.at(-1)?.c);
   const breakPrice=Number.isFinite(confirm5m)&&confirm5m>0?confirm5m:Number(ltp);
   const orBreak=rangeReady&&Number.isFinite(breakPrice)?(breakPrice>Number(high)?"above":breakPrice<Number(low)?"below":"inside"):"waiting";
   const pdBreak=Number.isFinite(pdh)&&Number.isFinite(pdl)&&Number.isFinite(breakPrice)?(breakPrice>pdh?"above":breakPrice<pdl?"below":"inside"):"waiting";
   const pdSide=pdBreak==="below"?"PUT":pdBreak==="above"?"CALL":null;
   const pdScore=pdSide==="CALL"?callScore:pdSide==="PUT"?putScore:0;
   const pdConfirmed=!!pdSide&&Number.isFinite(confirm5m)&&confirm5m>0&&pdScore>=70;
   const pdEntry=pdConfirmed?confirm5m:null;
   const pdRisk=pdConfirmed?Math.max(Number(x.five?.atr)||pdEntry*.002,pdEntry*.002):null;
   const pdSL=pdConfirmed?(pdSide==="CALL"?pdEntry-pdRisk:pdEntry+pdRisk):null;
   const pdTarget=pdConfirmed?(pdSide==="CALL"?pdEntry+2*pdRisk:pdEntry-2*pdRisk):null;
   const od=optionData&&optionData.underlyingId===selected?optionData:null;
   const oi=od?.aggregateOi||{},oiCh=od?.aggregateOiChange||{};
   const crore=v=>Number.isFinite(Number(v))?(Number(v)/10000000).toFixed(2)+" Cr":"DATA UNAVAILABLE";
   const entry=trade?.entry??b1.entry,sl=trade?.sl??b1.sl,target=trade?.target??b1.target;
   const scoreCard=(name,val,cls)=>`<div class="os-score ${cls}"><small>${name} SCORE</small><b>${val===null?"WAITING":val+"/100"}</b><i><em style="width:${val||0}%"></em></i></div>`;
   const statusPill=`<span class="os-pill ${side==="CALL"?"green":side==="PUT"?"red":"yellow"}">${side==="WAIT"?"WAIT":side+" BUY CANDIDATE"}</span>`;
   el("osSelectedCard").innerHTML=`
   <article class="os-card os-card-${cardSignal}">
    <div class="os-card-head"><b>01 · ${x.item.name.toUpperCase()}</b><span class="os-pill ${side==="CALL"?"green":side==="PUT"?"red":"yellow"}">${bias(sc)}</span></div>
    <div class="os-price"><b>${x.ltp?fmtN(ltp):"WAITING FOR LTP"}</b><span>${change===undefined?"":`${Number(change)>=0?"▲":"▼"} ${fmtN(Math.abs(Number(change)))}%`}</span></div>
    <div class="os-score-row">${scoreCard("CALL",call,call!==null&&call>=70?"green":"yellow")}${scoreCard("PUT",put,put!==null&&put>=70?"red":"yellow")}<div class="os-candidate ${side==="CALL"?"green":side==="PUT"?"red":""} ${blinkSide==="CALL"?"os-blink-call":blinkSide==="PUT"?"os-blink-put":""}"><b>${confirmedBuy?`✓ ${blinkSide} BUY READY`:statusPill}</b><small>${confirmedBuy?"5-minute confirmation received · Entry locked.":"BUY only after valid completed 5-minute confirmation."}</small><span>${confirmedBuy?"CONFIRMED BUY · "+blinkSide:"WAIT FOR B1 CONFIRMATION"}</span></div></div>
    <div class="os-section-grid">
      <section class="os-section os-opening-box"><h3>◉ 15-MIN OPENING RANGE <small>09:15–09:30</small></h3><div class="os-triple">${tile("LOW",rangeReady?fmtN(low):"WAITING",`Dist: ${safe(dLow===null?null:fmtN(dLow))}`,"red")}${tile("MID POINT",mid===null?"WAITING":fmtN(mid),mid===null?"":Number(ltp)<mid?"BELOW MID":Number(ltp)>mid?"ABOVE MID":"AT MID",midClass)}${tile("HIGH",rangeReady?fmtN(high):"WAITING",`Dist: ${safe(dHigh===null?null:fmtN(dHigh))}`,"green")}</div><div class="os-level-signal ${orBreak==="below"?"os-signal-down":orBreak==="above"?"os-signal-up":"os-signal-wait"}">${orBreak==="below"?"▼ BELOW LOW · 5M CONFIRMED":orBreak==="above"?"▲ ABOVE HIGH · 5M CONFIRMED":orBreak==="inside"?"● PRICE INSIDE RANGE":"WAITING FOR RANGE DATA"}</div><span class="os-status ${/BREAKDOWN/i.test(status)?"red":/BREAKOUT/i.test(status)?"green":"yellow"}">${safe(status)}</span></section>
      <section class="os-section os-previous-box"><h3>▣ PREVIOUS DAY RANGE <small>PDH / PDL</small></h3><div class="os-triple">${tile("PDL",pdl?fmtN(pdl):"WAITING",`Dist: ${pdl&&Number.isFinite(Number(ltp))?fmtN(Math.abs(Number(ltp)-pdl)):"—"}`,"red")}${tile("MID POINT",pdm?fmtN(pdm):"WAITING",pdm?(Number(ltp)<pdm?"BELOW MID":Number(ltp)>pdm?"ABOVE MID":"AT MID"):"Previous daily candle required",pdm?(Number(ltp)<pdm?"red":Number(ltp)>pdm?"green":"yellow"):"blue")}${tile("PDH",pdh?fmtN(pdh):"WAITING",`Dist: ${pdh&&Number.isFinite(Number(ltp))?fmtN(Math.abs(Number(ltp)-pdh)):"—"}`,"green")}</div><div class="os-level-signal ${pdBreak==="below"?"os-signal-down":pdBreak==="above"?"os-signal-up":"os-signal-wait"}">${pdBreak==="below"?"▼ BELOW PDL · 5M CONFIRMED":pdBreak==="above"?"▲ ABOVE PDH · 5M CONFIRMED":pdBreak==="inside"?"● PRICE INSIDE PDH / PDL":"WAITING FOR PREVIOUS DAY DATA"}</div></section>
      <section class="os-section"><h3>◇ ATM OPTION PREMIUM</h3><div class="os-strike"><span>ATM STRIKE · ${od?safe(od.expiry):"EXPIRY"}</span><b>${od?fmtN(od.strike):"WAITING"}</b></div><div class="os-pair">${`<div class="os-tile green"><small>CALL PREMIUM</small><b>${od?.call?.ltp?("₹"+fmtN(od.call.ltp)):"DATA UNAVAILABLE"}</b><span class="os-daypct ${od?.call?.ltp?premiumDayLabel(od.call).cls:"neutral"}">${od?.call?.ltp?premiumDayLabel(od.call).text:"Upstox option quote unavailable"}</span></div>`}${`<div class="os-tile red"><small>PUT PREMIUM</small><b>${od?.put?.ltp?("₹"+fmtN(od.put.ltp)):"DATA UNAVAILABLE"}</b><span class="os-daypct ${od?.put?.ltp?premiumDayLabel(od.put).cls:"neutral"}">${od?.put?.ltp?premiumDayLabel(od.put).text:"Upstox option quote unavailable"}</span></div>`}</div></section>
      <section class="os-section"><h3>▥ TOTAL OI – ALL STRIKES</h3><div class="os-pair">${tile("TOTAL CALL OI",oi.call!=null?crore(oi.call):"DATA UNAVAILABLE",`Change ${oiCh.call!=null?crore(oiCh.call):"WAITING"}`,"green")}${tile("TOTAL PUT OI",oi.put!=null?crore(oi.put):"DATA UNAVAILABLE",`Change ${oiCh.put!=null?crore(oiCh.put):"WAITING"}`,"red")}</div><div class="os-pcr"><b>PCR</b><strong>${Number.isFinite(Number(oi.pcr))?Number(oi.pcr).toFixed(2):"DATA UNAVAILABLE"}</strong></div></section>
      <section class="os-section os-setup yellow"><h3>◉ B1 OPENING RANGE ENTRY</h3><div class="os-setup-head"><b>B1 SETUP</b><span class="os-pill yellow">${safe(b1.status||"WAIT")}</span></div><div class="os-levels"><div><small>ENTRY</small><b>${fmtN(entry)}</b></div><div><small>STOP LOSS</small><b>${fmtN(sl)}</b></div><div><small>TARGET</small><b>${fmtN(target)}</b></div></div></section>
      <section class="os-section os-setup blue"><h3>◎ PDH / PDL ENTRY</h3><div class="os-setup-head"><b>${pdSide?pdSide+" SETUP":"SECOND SETUP"}</b><span class="os-pill ${pdConfirmed?(pdSide==="CALL"?"green":"red"):"yellow"}">${pdConfirmed?"5M CONFIRMED":pdBreak==="inside"?"WAIT":"LEVEL BREAK · SCORE CHECK"}</span></div><div class="os-levels"><div><small>ENTRY</small><b>${pdConfirmed?fmtN(pdEntry):"—"}</b></div><div><small>STOP LOSS</small><b>${pdConfirmed?fmtN(pdSL):"—"}</b></div><div><small>TARGET</small><b>${pdConfirmed?fmtN(pdTarget):"—"}</b></div></div><small class="os-pd-hint">${pdConfirmed?"Confirmed 5-minute close beyond previous-day level · R:R 1:2":pdSide&&pdScore<70?"Level crossed, but directional score is below 70. No entry plan.":"Waiting for a completed 5-minute candle beyond PDH / PDL."}</small></section>
    </div>
    <div class="os-note"><span>15M score update</span><span>5M entry confirmation</span><span>Minimum R:R 1:2</span></div>
   </article>`;
 }
 document.querySelectorAll("[data-os-symbol]").forEach(btn=>btn.addEventListener("click",()=>{selected=btn.dataset.osSymbol;selectedId=selected;optionData=null;loadOptions().then(()=>render()).catch(()=>render());document.querySelectorAll("[data-os-symbol]").forEach(b=>b.classList.toggle("active",b===btn));render()}));
 el("osRefresh").addEventListener("click",()=>{if(typeof refresh==="function")refresh()});
 window.renderAjsOneScreen=render;
 selectedId=selected;loadOptions().then(()=>render()).catch(()=>render());
 setInterval(()=>{render();if(selectedId&&Date.now()-optionLastFetch>15000){loadOptions().then(()=>render()).catch(()=>render())}},2000);
})();
