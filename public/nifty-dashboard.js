(() => {
  const $ = id => document.getElementById(id);
  const fmt = (v, d=2) => v == null || v === '' || !Number.isFinite(Number(v)) ? '--' : Number(v).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
  const fmtOi = v => v == null || v === '' || !Number.isFinite(Number(v)) ? '--' : (Number(v)/100000).toFixed(2)+' LAC';
  const set = (id, value, cls) => { const e=$(id); if(!e)return; e.textContent=value??'--'; if(cls!==undefined)e.className=cls; };
  const api = async (url, options={}) => {
    const key=localStorage.getItem('ajs_api_key')||'';
    const headers={...(options.headers||{})}; if(key)headers['X-AJS-API-Key']=key;
    const controller=new AbortController();
    const timeoutMs=Number(options.timeoutMs)||((String(url).includes('/api/option-chain/'))?20000:12000);
    const requestOptions={...options,headers,cache:'no-store',signal:controller.signal};
    delete requestOptions.timeoutMs;
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const r=await fetch(url,requestOptions);
      const j=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(j.error||j.message||`HTTP ${r.status}`);
      return j;
    }catch(e){
      if(e.name==='AbortError')throw new Error(`Request timed out after ${Math.round(timeoutMs/1000)}s: ${url}`);
      throw e;
    }finally{clearTimeout(timer);}
  };
  const ema=(values,period)=>{if(values.length<period)return null;const k=2/(period+1);let v=values.slice(0,period).reduce((a,b)=>a+b,0)/period;for(const x of values.slice(period))v=x*k+v*(1-k);return v;};
  const rsi=values=>{if(values.length<15)return null;let gain=0,loss=0;for(let i=values.length-14;i<values.length;i++){const d=values[i]-values[i-1];if(d>0)gain+=d;else loss-=d;}if(loss===0)return 100;return 100-(100/(1+gain/14/(loss/14)));};
  const vwap=rows=>{let pv=0,vol=0;for(const r of rows){const v=Number(r[5]),typ=(Number(r[2])+Number(r[3])+Number(r[4]))/3;if(v>0&&Number.isFinite(typ)){pv+=typ*v;vol+=v;}}return vol?pv/vol:null;};
  const pct=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b!==0?(a-b)/b*100:null;
  const range=(lo,hi)=>{if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo)return null;return [lo,(lo+hi)/2,hi];};
  const pivot=(h,l,c)=>{if(![h,l,c].every(Number.isFinite))return null;const p=(h+l+c)/3, r=h-l;return {S3:l-2*(h-p),S2:p-r,S1:2*p-h,PIVOT:p,R1:2*p-l,R2:p+r,R3:h+2*(p-l)};};
  function technical(c5,c15,spot){
    const rows5=c5?.candles||[],rows15=c15?.candles||[],closes=rows15.map(x=>Number(x[4])).filter(Number.isFinite);
    const e9=ema(closes,9),e21=ema(closes,20),e50=ema(closes,50),r=rsi(closes);
    // EMA 9/20 signal is calculated from completed 5-minute candles only.
    const completed5=rows5.filter(c=>{const raw=c?.[0];const ts=typeof raw==='number'?raw:(Date.parse(raw));return Number.isFinite(ts)&&ts+300000<=Date.now();});
    const emaSeries=(values,period)=>{if(values.length<period)return [];const k=2/(period+1);let v=values.slice(0,period).reduce((a,b)=>a+b,0)/period;const out=Array(period-1).fill(null);out.push(v);for(const x of values.slice(period)){v=x*k+v*(1-k);out.push(v);}return out;};
    const c5closes=completed5.map(c=>Number(c[4])).filter(Number.isFinite),e9s=emaSeries(c5closes,9),e20s=emaSeries(c5closes,20);
    const ema9_5=e9s.at(-1)??null,ema20_5=e20s.at(-1)??null;
    const emaDiffPct=ema20_5&&ema9_5!=null?(ema9_5-ema20_5)/ema20_5*100:null;
    const emaSignal=emaDiffPct==null?'WAITING':emaDiffPct>0.05?'BULLISH':emaDiffPct< -0.05?'BEARISH':'NEUTRAL';
    // Session VWAP: use today's candles while the market is trading. On weekends/
    // holidays/after a server restart, fall back to the latest available trading
    // session so the VWAP tile does not remain blank when the market is closed.
    const istDayKey=value=>{const d=new Date(value);if(!Number.isFinite(d.getTime()))return null;const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);const get=k=>parts.find(p=>p.type===k)?.value||'';return `${get('year')}-${get('month')}-${get('day')}`;};
    const todayKey=istDayKey(Date.now());
    const sessions=new Map();
    for(const candle of rows5){const key=istDayKey(candle?.[0]);if(!key)continue;if(!sessions.has(key))sessions.set(key,[]);sessions.get(key).push(candle);}
    const currentSession=sessions.get(todayKey)||[];
    const selectedSession=currentSession.length?currentSession:(sessions.size?[...sessions.entries()].sort((a,b)=>a[0].localeCompare(b[0])).at(-1)[1]:[]);
    const vw=vwap(selectedSession),vwapSession=selectedSession.length?istDayKey(selectedSession.at(-1)?.[0]):null;
    const vwapIsCurrentSession=currentSession.length>0;
    const last=rows15.at(-1),prev=rows15.at(-2),mom=last&&prev?Number(last[4])-Number(prev[4]):null;
    const stRows=rows15.filter(c=>Array.isArray(c)&&c.length>=5&&[1,2,3,4].every(i=>Number.isFinite(Number(c[i]))));
    let supertrend=null,supertrendDirection='WAITING';
    if(stRows.length>=11){
      const trs=stRows.map((c,i)=>{const h=Number(c[2]),l=Number(c[3]),pc=i?Number(stRows[i-1][4]):Number(c[4]);return Math.max(h-l,Math.abs(h-pc),Math.abs(l-pc));});
      let atr=trs.slice(1,11).reduce((a,b)=>a+b,0)/10,upper=0,lower=0,dir=1;
      for(let i=10;i<stRows.length;i++){
        if(i>10)atr=(atr*9+trs[i])/10;
        const mid=(Number(stRows[i][2])+Number(stRows[i][3]))/2,bu=mid+3*atr,bl=mid-3*atr;
        if(i===10){upper=bu;lower=bl;}else{
          const prevClose=Number(stRows[i-1][4]),prevUpper=upper,prevLower=lower;
          upper=bu<prevUpper||prevClose>prevUpper?bu:prevUpper;
          lower=bl>prevLower||prevClose<prevLower?bl:prevLower;
          if(dir===1&&Number(stRows[i][4])<lower)dir=-1;else if(dir===-1&&Number(stRows[i][4])>upper)dir=1;
        }
        supertrend=dir===1?lower:upper;
      }
      supertrendDirection=dir===1?'BULLISH':'BEARISH';
    }
    const vols=rows5.slice(-21).map(x=>Number(x[5])).filter(x=>x>0),lastVol=vols.at(-1),avgVol=vols.length>1?vols.slice(0,-1).reduce((a,b)=>a+b,0)/(vols.length-1):null,volRatio=lastVol&&avgVol?lastVol/avgVol:null;
    const checks=[];
    if(e9!==null&&e21!==null&&e50!==null)checks.push(e9>e21&&e21>e50?1:e9<e21&&e21<e50?-1:0);
    if(vw!==null&&Number.isFinite(spot))checks.push(spot>vw?1:spot<vw?-1:0);
    if(r!==null)checks.push(r>55?1:r<45?-1:0);
    if(mom!==null)checks.push(mom>0?1:mom<0?-1:0);
    if(volRatio!==null&&mom!==null)checks.push(volRatio>=1.5?(mom>0?1:mom<0?-1:0):0);
    const ready=checks.length>=3;
    const call=ready?Math.round(checks.reduce((a,d)=>a+(d>0?20:d===0?10:0),0)*5/checks.length):null;
    const put=ready?100-call:null;
    const trend=call===null?'WAIT':call>=60?'BULLISH':put>=60?'BEARISH':'NEUTRAL';
    return {e9,e21,e50,supertrend,supertrendDirection,ema9_5,ema20_5,emaDiffPct,emaSignal,emaConfirmCandles:completed5.length,rsi:r,vwap:vw,vwapSession,vwapIsCurrentSession,momentum:mom,volumeRatio:volRatio,call,put,trend,day:selectedSession};
  }
  function renderRange(id,vals){
    const el=$(id);if(!el)return;
    el.innerHTML=vals?`<strong class="range-low">LOW ${fmt(vals[0])}</strong><i> · </i><strong class="range-high">HIGH ${fmt(vals[2])}</strong>`:'--';
  }
  function updateRangePosition(prefix,vals,ltp){
    const ltpEl=$(prefix+'RangeLtp'),statusEl=$(prefix+'RangePosition');
    if(ltpEl)ltpEl.textContent=Number.isFinite(ltp)?`LTP ${fmt(ltp)}`:'LTP --';
    if(!vals||!Number.isFinite(ltp)){
      if(statusEl){statusEl.textContent='WAITING FOR RANGE / LTP';statusEl.className='range-position waiting';}
      return;
    }
    const low=Number(vals[0]),high=Number(vals[2]);
    if(!Number.isFinite(low)||!Number.isFinite(high)||high<low){
      if(statusEl){statusEl.textContent='RANGE DATA UNAVAILABLE';statusEl.className='range-position waiting';}
      return;
    }
    let message,kind;
    if(ltp<low){message=`LOW SIDE RANGE BREAK · ${fmt(low-ltp)} POINTS BELOW`;kind='outside-below';}
    else if(ltp>high){message=`HIGH SIDE RANGE BREAK · ${fmt(ltp-high)} POINTS ABOVE`;kind='outside-above';}
    else{
      const fromLow=ltp-low,fromHigh=high-ltp;
      if(fromLow<=fromHigh){message=`INSIDE RANGE · ${fmt(fromLow)} POINTS TO LOW`;kind='inside-near-low';}
      else{message=`INSIDE RANGE · ${fmt(fromHigh)} POINTS TO HIGH`;kind='inside-near-high';}
    }
    if(statusEl){statusEl.textContent=message;statusEl.className=`range-position ${kind}`;}
  }
    function renderIndicators(t){
    const emaArrow=t.emaSignal==='BULLISH'?'↗ BULLISH':t.emaSignal==='BEARISH'?'↙ BEARISH':t.emaSignal==='WAITING'?'WAITING':'↔ NEUTRAL';
    const emaClass=t.emaSignal==='BULLISH'?'ema-bullish':t.emaSignal==='BEARISH'?'ema-bearish':'ema-neutral';
    set('emaSignalArrow',`EMA 9 vs EMA 20 · 5M  ${emaArrow}`,emaClass);
    set('emaSignalValues',`EMA 9 ${fmt(t.ema9_5)} · EMA 20 ${fmt(t.ema20_5)} · ${t.emaDiffPct==null?'--':`${t.emaDiffPct>=0?'+':''}${t.emaDiffPct.toFixed(3)}%`} (±0.05% threshold)`);
    const finalStatus=t.call!==null&&t.call>=70?'CALL SIDE':t.put!==null&&t.put>=70?'PUT SIDE':'WAIT';
    const finalClass=finalStatus==='CALL SIDE'?'positive':finalStatus==='PUT SIDE'?'negative':'neutral';
    const rows=[
      ['RSI (14)',fmt(t.rsi),t.rsi==null?'WAITING':t.rsi>=55?'Bullish':t.rsi<=45?'Bearish':'Neutral'],
      ['SUPERTREND (10,3)',fmt(t.supertrend),t.supertrendDirection],
      ['VWAP',t.vwap==null?(selectedId==='NIFTY'||selectedId==='BANKNIFTY'?'N/A · INDEX SPOT':'WAITING FOR VOLUME'):fmt(t.vwap),t.vwap==null?'WAITING':(window.currentSpot<t.vwap?'Bearish':'Bullish')],
      ['EMA 9',fmt(t.e9),t.e9==null||t.e21==null?'WAITING':(t.e9>t.e21?'Bullish':t.e9<t.e21?'Bearish':'Neutral')],
      ['EMA 20',fmt(t.e21),t.e9==null||t.e21==null?'WAITING':(t.e9>t.e21?'Bullish':t.e9<t.e21?'Bearish':'Neutral')],
      ['EMA 50',fmt(t.e50),t.e21==null||t.e50==null?'WAITING':(t.e21>t.e50?'Bullish':t.e21<t.e50?'Bearish':'Neutral')],
      ['15M MOMENTUM',fmt(t.momentum),t.momentum==null?'WAITING':t.momentum>0?'Positive':t.momentum<0?'Negative':'Neutral'],
      ['VOLUME / AVG',t.volumeRatio==null?'--':t.volumeRatio.toFixed(2)+'x',t.volumeRatio==null?'WAITING':t.volumeRatio>=1.5?'High':'Normal'],
      ['TREND',t.trend,t.trend==='BULLISH'?'Bullish':t.trend==='BEARISH'?'Bearish':'Neutral'],
      ['FINAL STATUS',finalStatus,finalStatus]
    ];
    $('indicatorRows').innerHTML=rows.map(r=>`<tr class="${r[0]==='FINAL STATUS'?'final-status-row':''}"><td>${r[0]}</td><td>${r[1]}</td><td class="${/Bullish|Above|Positive|High|CALL SIDE/.test(r[2])?'positive':/Bearish|Below|Negative|PUT SIDE/.test(r[2])?'negative':'neutral'}">${r[2]}</td></tr>`).join('');
  }
  function renderPivots(prev){
    const p=prev?pivot(prev.high,prev.low,prev.close):null,labels=['S3','S2','S1','PIVOT','R1','R2','R3'];
    const spot=Number(currentSpot),near= p&&Number.isFinite(spot)?labels.filter(k=>Number.isFinite(p[k])).sort((a,b)=>Math.abs(p[a]-spot)-Math.abs(p[b]-spot))[0]:null;
    $('pivotGrid').innerHTML=labels.map(k=>`<div class="${k==='PIVOT'?'pivot ':k.startsWith('S')?'support-level ':'resistance-level '}${k===near?'price-near-level':''}"><label>${k}</label><b>${p?fmt(p[k]):'--'}</b></div>`).join('');
  }
  function renderOptionRows(o){
    const rows=o?.strikeOiRows||[];
    const spot=Number(currentSpot);
    const nearestStrike=Number.isFinite(spot)&&rows.length?rows.reduce((best,r)=>Math.abs(Number(r.strike)-spot)<Math.abs(Number(best.strike)-spot)?r:best,rows[0]).strike:null;
    const callRows=rows.filter(r=>r.callOi!=null&&Number.isFinite(Number(r.callOi)));
    const putRows=rows.filter(r=>r.putOi!=null&&Number.isFinite(Number(r.putOi)));
    const maxCall=callRows.length?Math.max(...callRows.map(r=>Number(r.callOi))):null;
    const maxPut=putRows.length?Math.max(...putRows.map(r=>Number(r.putOi))):null;
    const changeMarkup=(value)=>{
      if(value==null||!Number.isFinite(Number(value)))return '<small class="oi-change-wait">WAIT</small>';
      const n=Number(value);
      if(n>0)return `<small class="oi-change-positive" title="Open interest increased">+++++ <em>+${fmtOi(n)}</em></small>`;
      if(n<0)return `<small class="oi-change-negative" title="Open interest decreased">----- <em>${fmtOi(n)}</em></small>`;
      return '<small class="oi-change-flat">----- 0</small>';
    };
    $('strikeRows').innerHTML=rows.length?rows.map(r=>{
      const call=Number(r.callOi),put=Number(r.putOi),cv=r.callOi!=null&&Number.isFinite(call),pv=r.putOi!=null&&Number.isFinite(put);
      const isCallResistance=cv&&maxCall!==null&&call===maxCall;
      const isPutSupport=pv&&maxPut!==null&&put===maxPut;
      const near=nearestStrike!==null&&Number(r.strike)===Number(nearestStrike);
      const callDominant=cv&&(!pv||call>put),putDominant=pv&&(!cv||put>call);
      const labels=[isCallResistance?'<b class="oi-level-r">R</b> HIGH CALL OI · RESISTANCE':'',isPutSupport?'<b class="oi-level-s">S</b> HIGH PUT OI · SUPPORT':''].filter(Boolean).join(' / ')||'--';
      return `<tr class="strike-oi-row${near?' price-near-strike':''}">
        <td class="strike-price">${fmt(r.strike,0)}${Number(r.strike)===Number(o.strike)?' · ATM':''}</td>
        <td class="call-oi-value${isCallResistance?' oi-heavy':''}${callDominant?' oi-strike-dominant oi-strike-call':''}">${fmtOi(r.callOi)}${changeMarkup(r.callOiChange)}</td>
        <td class="put-oi-value${isPutSupport?' oi-heavy':''}${putDominant?' oi-strike-dominant oi-strike-put':''}">${fmtOi(r.putOi)}${changeMarkup(r.putOiChange)}</td>
        <td class="oi-level-label">${labels}</td>
      </tr>`;
    }).join(''):'<tr><td colspan="4" class="empty">Option chain data unavailable.</td></tr>';
  }
  function renderOptions(o){if(!o)return;set('expiry',o.expiry);set('atmStrike',fmt(o.strike,0));set('callPremium',o.call?.ltp==null?'--':'₹'+fmt(o.call.ltp));set('putPremium',o.put?.ltp==null?'--':'₹'+fmt(o.put.ltp));set('callPremiumChange',o.call?.dayChangePercent==null?'Change unavailable':`${o.call.dayChangePercent>=0?'+':''}${fmt(o.call.dayChangePercent)}% today`,o.call?.dayChangePercent==null?'neutral':o.call.dayChangePercent>=0?'positive':'negative');set('putPremiumChange',o.put?.dayChangePercent==null?'Change unavailable':`${o.put.dayChangePercent>=0?'+':''}${fmt(o.put.dayChangePercent)}% today`,o.put?.dayChangePercent==null?'neutral':o.put.dayChangePercent>=0?'positive':'negative');set('callOi',fmtOi(o.aggregateOi?.call));set('putOi',fmtOi(o.aggregateOi?.put));
    const oiDiff=Number(o.aggregateOi?.put)-Number(o.aggregateOi?.call);
    if(Number.isFinite(oiDiff)){set('oiDifference',`${oiDiff>0?'+':''}${fmtOi(oiDiff)}`,oiDiff>0?'positive':oiDiff<0?'negative':'neutral');set('oiDifferenceStatus',oiDiff>0?'PUT OI DOMINANT':oiDiff<0?'CALL OI DOMINANT':'BALANCED',oiDiff>0?'positive':oiDiff<0?'negative':'neutral');}
    set('oiUpdated',`OI snapshot: ${new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'})} · refresh every 5 minutes`);
    const priceChange=Number(o.spot)-Number(o.previousSpot??o.spot);
    const callCh=Number(o.aggregateOiChange?.call),putCh=Number(o.aggregateOiChange?.put);
    const totalCh=callCh+putCh;
    let flow='WAITING FOR SNAPSHOT';
    if(Number.isFinite(totalCh)&&o.aggregateOiChange?.call!=null&&o.aggregateOiChange?.put!=null&&o.previousSpot!=null){
      flow=priceChange>0&&totalCh>0?'LONG BUILD UP':priceChange<0&&totalCh>0?'SHORT BUILD UP':priceChange>0&&totalCh<0?'SHORT COVERING':priceChange<0&&totalCh<0?'LONG UNWINDING':'MIXED / NEUTRAL';
    }
    set('oiFlowStatus',`OI FLOW: ${flow}`,`oi-flow-status ${flow==='LONG BUILD UP'?'positive':flow==='SHORT BUILD UP'?'negative':'neutral'}`);
    const callTotal=Number(o.aggregateOi?.call),putTotal=Number(o.aggregateOi?.put);
    const callOiEl=$('callOi'),putOiEl=$('putOi');
    if(callOiEl){callOiEl.parentElement.classList.toggle('oi-total-dominant',Number.isFinite(callTotal)&&callTotal>putTotal);callOiEl.parentElement.classList.toggle('oi-dominant-call',Number.isFinite(callTotal)&&callTotal>putTotal);callOiEl.parentElement.classList.remove('oi-dominant-put');}
    if(putOiEl){putOiEl.parentElement.classList.toggle('oi-total-dominant',Number.isFinite(putTotal)&&putTotal>callTotal);putOiEl.parentElement.classList.toggle('oi-dominant-put',Number.isFinite(putTotal)&&putTotal>callTotal);putOiEl.parentElement.classList.remove('oi-dominant-call');}set('pcr',o.aggregateOi?.pcr==null?'--':fmt(o.aggregateOi.pcr));set('callOiChange',o.aggregateOiChange?.call==null?'WAITING FOR SNAPSHOT':`${o.aggregateOiChange.call>=0?'+':''}${fmtOi(o.aggregateOiChange.call)}`,o.aggregateOiChange?.call==null?'neutral':o.aggregateOiChange.call>=0?'positive':'negative');set('putOiChange',o.aggregateOiChange?.put==null?'WAITING FOR SNAPSHOT':`${o.aggregateOiChange.put>=0?'+':''}${fmtOi(o.aggregateOiChange.put)}`,o.aggregateOiChange?.put==null?'neutral':o.aggregateOiChange.put>=0?'positive':'negative');renderOptionRows(o);}
  let lastSummary=null,last5=null,last15=null,lastOption=null,currentSpot=null,refreshing=false,lastOiFetchAt=0,lastOiAttemptAt=0,currentPrevRange=null,currentTodayRange=null;
  const instruments=[{id:'NIFTY',name:'NIFTY 50',kind:'index'},{id:'BANKNIFTY',name:'BANK NIFTY',kind:'index'},{id:'ICICIBANK',name:'ICICI BANK',kind:'equity'},{id:'AXISBANK',name:'AXIS BANK',kind:'equity'},{id:'HDFCBANK',name:'HDFC BANK',kind:'equity'},{id:'RELIANCE',name:'RELIANCE',kind:'equity'},{id:'BAJFINANCE',name:'BAJAJ FINANCE',kind:'equity'},{id:'BHARTIARTL',name:'BHARTI AIRTEL',kind:'equity'},{id:'CRUDEOIL',name:'CRUDE OIL (MCX)',kind:'commodity'},{id:'NATURALGAS',name:'NATURAL GAS (MCX)',kind:'commodity'}];
  const marketSnapshot=new Map();
  const scoreSnapshot=new Map();
  const scoreClass=(call,put)=>call===100||put===100?'score-perfect':call>=70?'score-call':put>=70?'score-put':'score-wait';
  const fmtPct=v=>v==null||!Number.isFinite(Number(v))?'--':`${Number(v)>=0?'+':''}${Number(v).toFixed(2)}%`;
  function updateInstrumentButtonPrices(){
    document.querySelectorAll('.instrument-btn').forEach(btn=>{
      const id=btn.dataset.id;
      const item=instruments.find(x=>x.id===id);
      const q=marketSnapshot.get(id)||{};
      const price=Number.isFinite(Number(q.ltp))?`₹${fmt(q.ltp)}`:'--';
      if(!btn.dataset.baseLabel)btn.dataset.baseLabel=btn.textContent.trim();
      btn.innerHTML=`<span class="instrument-name">${btn.dataset.baseLabel}</span><span class="instrument-live-price">${price}</span>`;
      btn.classList.toggle('active',id===selectedId);
      btn.setAttribute('aria-label',`${item?.name||btn.dataset.baseLabel} ${price}${id===selectedId?' selected':''}`);
    });
  }
  function renderMarketStrip(){
    const host=$('marketStrip'); if(!host)return;
    host.innerHTML=instruments.map(item=>{
      const q=marketSnapshot.get(item.id)||{};
      const score=scoreSnapshot.get(item.id);
      const cls=score?scoreClass(score.call,score.put):'score-wait';
      const ltp=Number.isFinite(Number(q.ltp))?`₹${fmt(q.ltp)}`:'WAITING';
      const label=score?`CALL ${score.call} · PUT ${score.put}`:'SCORE WAITING';
      return `<div class="market-tile ${cls}" data-market-id="${item.id}"><b>${item.name}</b><strong>${ltp}</strong><small>${label}</small></div>`;
    }).join('');
    updateInstrumentButtonPrices();
  }
  // Coalesce high-frequency WebSocket ticks into one DOM update every 250ms.
  // Tick values are stored immediately; only expensive DOM work is rate-limited.
  let marketRenderTimer=null;
  function scheduleMarketRender(){
    if(marketRenderTimer!==null)return;
    marketRenderTimer=setTimeout(()=>{
      marketRenderTimer=null;
      if(!document.hidden)renderMarketStrip();
    },250);
  }
  let marketStripRefreshing=false;
  async function refreshMarketStrip(){
    if(marketStripRefreshing||document.hidden)return;
    marketStripRefreshing=true;
    try{
      const queue=[...instruments];
      const worker=async()=>{
        while(queue.length&&!document.hidden){
          const item=queue.shift();
          try{const value=await api(`/api/market-summary/${item.id}`);marketSnapshot.set(item.id,value);}
          catch(e){console.warn(`AJS market strip ${item.id}:`,e.message);}
        }
      };
      await Promise.all([worker(),worker(),worker()]);
      if(!document.hidden)renderMarketStrip();
    }finally{marketStripRefreshing=false;}
  }
  $('marketStrip')?.addEventListener('click',e=>{
    const tile=e.target.closest('[data-market-id]');if(!tile)return;
    const id=tile.dataset.marketId;if(!instruments.some(x=>x.id===id))return;
    const button=document.querySelector(`.instrument-btn[data-id="${id}"]`);button?.click();
  });
  let scoringAll=false;
  async function refreshAllInstrumentScores(){
    if(scoringAll||document.hidden)return;
    scoringAll=true;
    try{
      // Avoid firing 20 candle requests together: this used to coincide with the
      // 5-minute option-chain refresh and could overload the browser/API.
      const queue=[...instruments];
      const worker=async()=>{
        while(queue.length&&!document.hidden){
          const item=queue.shift();
          try{
            const c5=await api(`/api/candles/${item.id}/5m`);
            const c15=await api(`/api/candles/${item.id}/15m`);
            const spot=Number(marketSnapshot.get(item.id)?.ltp);
            if(!Number.isFinite(spot)||!c5||!c15)continue;
            const t=technical(c5,c15,spot);
            if(t.call!==null)scoreSnapshot.set(item.id,{call:t.call,put:t.put});
          }catch(e){console.warn(`AJS score refresh ${item.id}:`,e.message);}
        }
      };
      await Promise.all([worker(),worker()]);
      if(document.hidden)return;
      renderMarketStrip();
      document.querySelectorAll('.instrument-btn').forEach(btn=>{
        const sc=scoreSnapshot.get(btn.dataset.id);
        btn.classList.remove('score-call','score-put','score-wait','score-perfect');
        btn.classList.add(sc?scoreClass(sc.call,sc.put):'score-wait');
      });
    }catch(e){console.warn('AJS score strip refresh:',e.message);}
    finally{scoringAll=false;}
  }
  function updateOrbTradeStatus(candles,hi,lo){
    const id=selectedId||'NIFTY';
    const rows=(candles?.candles||[]).filter(c=>Array.isArray(c)&&c.length>=6&&Number.isFinite(new Date(c[0]).getTime())).sort((a,b)=>new Date(a[0])-new Date(b[0]));
    const dayKey=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const dateOf=c=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(c[0]));
    const timeOf=c=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(c[0]));
    const closed=rows.filter(c=>dateOf(c)===dayKey&&timeOf(c)>='09:30'&&new Date(c[0]).getTime()+300000<=Date.now());
    const key=`ajs-orb15-trade:${dayKey}:${id}`;
    let trade=null;try{trade=JSON.parse(localStorage.getItem(key)||'null')}catch{}
    if(!trade){
      const breakout=closed.find(c=>Number(c[4])>hi||Number(c[4])<lo);
      if(breakout){
        const side=Number(breakout[4])>hi?'CALL':'PUT',entry=Number(breakout[4]),sl=side==='CALL'?lo:hi,risk=Math.abs(entry-sl);
        if(Number.isFinite(risk)&&risk>0){
          trade={side,entry,sl,r1:side==='CALL'?entry+risk:entry-risk,r2:side==='CALL'?entry+2*risk:entry-2*risk,status:'ACTIVE',entryTime:breakout[0],r1Hit:false};
          try{localStorage.setItem(key,JSON.stringify(trade))}catch{}
        }
      }
    }
    if(trade&&trade.status==='ACTIVE'){
      const entryTime=new Date(trade.entryTime).getTime();
      for(const c of closed.filter(c=>new Date(c[0]).getTime()>entryTime)){
        const high=Number(c[2]),low=Number(c[3]);
        const slHit=trade.side==='CALL'?low<=trade.sl:high>=trade.sl;
        const r2Hit=trade.side==='CALL'?high>=trade.r2:low<=trade.r2;
        const r1Hit=trade.side==='CALL'?high>=trade.r1:low<=trade.r1;
        if(slHit&&r2Hit){trade.status='REVIEW REQUIRED';trade.note='SL and R2 touched in the same 5-minute candle; manual review required.';break;}
        if(slHit){trade.status='SL HIT';trade.note='Stop loss touched by a completed 5-minute candle.';break;}
        if(r2Hit){trade.status='TARGET ACHIEVED';trade.r1Hit=true;trade.note='Target R2 achieved.';break;}
        if(r1Hit)trade.r1Hit=true;
      }
      try{localStorage.setItem(key,JSON.stringify(trade))}catch{}
    }
    const set=(id,v)=>{const el=$(id);if(el)el.textContent=v};
    const statusEl=$('orbTradeStatus'),strip=$('orbTradeStrip');
    if(!trade){set('orbTradeStatus','WAITING FOR BREAKOUT');set('orbTradeEntry','--');set('orbTradeSL','--');set('orbTradeR1','--');set('orbTradeR2','--');set('orbTradeNote','Waiting for a completed 5-minute close outside the 15-minute ORB. Paper tracking only; no order is placed.');if(statusEl)statusEl.className='orb-trade-state waiting';if(strip)strip.className='orb-trade-strip';return;}
    set('orbTradeStatus',trade.status==='ACTIVE'?'ACTIVE':trade.status);
    set('orbTradeEntry',fmt(trade.entry));set('orbTradeSL',fmt(trade.sl));set('orbTradeR1',fmt(trade.r1)+(trade.r1Hit?' ✓':''));
    set('orbTradeR2',fmt(trade.r2));set('orbTradeNote',`${trade.side} · ${trade.r1Hit?'R1 ACHIEVED · ':''}${trade.note||'Entry confirmed from completed 5-minute candle. R1 = 1R, R2 = 2R.'}`);
    if(statusEl)statusEl.className='orb-trade-state '+(trade.status==='ACTIVE'?'active':trade.status==='TARGET ACHIEVED'?'target':trade.status==='SL HIT'?'sl':'review');
    if(strip)strip.className='orb-trade-strip '+(trade.status==='ACTIVE'?'active':trade.status==='TARGET ACHIEVED'?'target':trade.status==='SL HIT'?'sl':'review');
  }
  function updateOrb(summary,candles,spot,score){
    const o=summary?.first30m;
    const waitTargets=()=>{
      set('orbLow1','R1 · WAIT','orb-target wait');
      set('orbLow2','R2 · WAIT','orb-target wait');
      set('orbHigh1','R1 · WAIT','orb-target wait');
      set('orbHigh2','R2 · WAIT','orb-target wait');
    };
    if(!o?.ready||!Number.isFinite(Number(o.high))||!Number.isFinite(Number(o.low))){
      ['orbHigh','orbLow','orbWidthLabel','orbDistHigh','orbDistLow'].forEach(id=>set(id,'--'));
      set('orbCenterLtp',Number.isFinite(spot)?fmt(spot):'--');
      set('orbCenterChange','--');waitTargets();
      set('orbStatus','WAIT FOR 30M RANGE','orb-status neutral');
      set('orbFoot','Waiting for six completed 5-minute candles (09:15–09:45 IST).');return;
    }
    const hi=Number(o.high),lo=Number(o.low),width=hi-lo;
    set('orbHigh',fmt(hi));set('orbLow',fmt(lo));set('orbWidthLabel',`30-MIN RANGE WIDTH: ${fmt(width)}`);
    set('orbCenterLtp',Number.isFinite(spot)?fmt(spot):'--');
    set('orbCenterChange',Number.isFinite(spot)?`${spot>=lo?'+':''}${fmt(spot-lo)} pts from Low`:'--');
    set('orbDistLow',Number.isFinite(spot)?`${spot-lo>=0?'+':''}${fmt(spot-lo)} pts`:'--');
    set('orbDistHigh',Number.isFinite(spot)?`${spot-hi>=0?'+':''}${fmt(spot-hi)} pts`:'--');
    waitTargets();

    const istParts=(value)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));
    const istKey=(value)=>{const p=istParts(value),get=k=>p.find(x=>x.type===k)?.value||'';return `${get('year')}-${get('month')}-${get('day')}`;};
    const istMinute=(value)=>{const p=istParts(value),get=k=>Number(p.find(x=>x.type===k)?.value||0);return get('hour')*60+get('minute');};
    const today=istKey(Date.now());
    const completed=(candles?.candles||[]).filter(c=>{
      if(!Array.isArray(c)||!Number.isFinite(Number(c[4])))return false;
      const ts=typeof c[0]==='number'?(c[0]<1e12?c[0]*1000:c[0]):Date.parse(c[0]);
      return Number.isFinite(ts)&&ts+300000<=Date.now()&&istKey(ts)===today&&istMinute(ts)>=585;
    }).sort((a,b)=>new Date(a[0]).getTime()-new Date(b[0]).getTime());
    let direction=null,reason='Waiting for two completed 5-minute candles after the opening range.';
    let pendingBreak=null;
    for(let i=completed.length-1;i>=1;i--){
      const first=completed[i-1],second=completed[i];
      const firstClose=Number(first[4]),secondClose=Number(second[4]);
      if(firstClose>hi&&secondClose>Number(first[2])){direction='CALL';break;}
      if(firstClose<lo&&secondClose<Number(first[3])){direction='PUT';break;}
      if(!pendingBreak&&firstClose>hi)pendingBreak='up';
      if(!pendingBreak&&firstClose<lo)pendingBreak='down';
    }
    if(!direction){
      if(pendingBreak==='up')reason='First candle closed above ORB High. Second candle must close above the first candle high.';
      else if(pendingBreak==='down')reason='First candle closed below ORB Low. Second candle must close below the first candle low.';
      else reason='Waiting for the first completed 5-minute candle to close outside the ORB range.';
    }
    const callScore=Number(score?.call),putScore=Number(score?.put);
    if(direction==='CALL'&&callScore>50){
      set('orbHigh1',`R1 · ${fmt(hi+width)}`,'orb-target r1-bull');
      set('orbHigh2',`R2 · ${fmt(hi+2*width)}`,'orb-target r2-bull');
      set('orbStatus','CALL BREAKOUT CONFIRMED','orb-status bullish blink');
      set('orbFoot',`Two completed 5-minute candles confirmed above ORB High. CALL score ${callScore} (>50). R1/R2 generated.`);
    }else if(direction==='PUT'&&putScore>50){
      set('orbLow1',`R1 · ${fmt(lo-width)}`,'orb-target r1-bear');
      set('orbLow2',`R2 · ${fmt(lo-2*width)}`,'orb-target r2-bear');
      set('orbStatus','PUT BREAKDOWN CONFIRMED','orb-status bearish blink');
      set('orbFoot',`Two completed 5-minute candles confirmed below ORB Low. PUT score ${putScore} (>50). R1/R2 generated.`);
    }else if(direction==='CALL'||direction==='PUT'){
      set('orbStatus','BREAKOUT · SCORE WAIT','orb-status neutral');
      set('orbFoot',`${direction} candle confirmation is valid, but its score must be above 50. Current ${direction} score: ${direction==='CALL'?callScore:putScore}.`);
    }else{
      set('orbStatus','WAIT FOR CONFIRMATION','orb-status neutral');
      set('orbFoot',reason);
    }
  }
  let selectedId=instruments.some(x=>x.id===localStorage.getItem('ajs_selected_instrument'))?localStorage.getItem('ajs_selected_instrument'):'NIFTY';
  const selected=()=>instruments.find(x=>x.id===selectedId)||instruments[0];
  function applyInstrument(){
    const item=selected();
    updateInstrumentButtonPrices();
    document.querySelectorAll('.instrument-btn').forEach(b=>{b.classList.toggle('active',b.dataset.id===selectedId);if(!scoreSnapshot.has(b.dataset.id))b.classList.add('score-wait');});
    set('instrumentTitle',item.kind==='index'?item.name+' INDEX':item.name+' LIVE PRICE');
    const isNifty=item.id==='NIFTY';
    const isCommodity=item.kind==='commodity';
    
    // Upstox /option/chain does not serve MCX. MCX OI is built from option contracts + full market quotes.
    // Keep OI/ATM ±2 visible for MCX; hide only the NSE-specific ORB panel.
    ['optionsOiSection','optionsPremiumSection'].forEach(id=>{const el=$(id);if(el)el.classList.remove('hidden');});
    const orb=$('orbPanel');if(orb)orb.classList.toggle('hidden',isCommodity);
    set('callScoreLabel',isCommodity?'BUY BIAS SCORE':'CALL SCORE');
    set('putScoreLabel',isCommodity?'SELL BIAS SCORE':'PUT SCORE');
    set('dataSource',`Source: Upstox API · ${item.name}${isCommodity?' · MCX FUTURES + OPTION OI':''}`);
    set('atmOptionChainTitle',isCommodity?'ATM ±2 MCX OPTION CHAIN':'ATM ±2 OPTION CHAIN');
    const chainNote=document.querySelector('#atmOptionChainSection .subline');
    if(chainNote)chainNote.textContent=isCommodity?'Nearest MCX option expiry · futures ATM ±2 strikes · OI from full market quotes':'Nearest expiry · five strikes around ATM · OI-based support / resistance';
  }
  document.querySelectorAll('.instrument-btn').forEach(b=>b.addEventListener('click',()=>{
    if(!instruments.some(x=>x.id===b.dataset.id))return;
    selectedId=b.dataset.id;localStorage.setItem('ajs_selected_instrument',selectedId);
    lastSummary=last5=last15=lastOption=null;currentSpot=null;lastOiFetchAt=0;lastOiAttemptAt=0;currentPrevRange=currentTodayRange=null;
    set('niftyLtp','WAITING');set('niftyChange','--');set('callScore','--/100');set('putScore','--/100');
    set('rsi','--');set('pcr','--');set('vwap','--');set('emaGroup','--');
    set('indicatorRows','<tr><td colspan="3" class="empty">Loading selected instrument…</td></tr>');
    applyInstrument();refreshAll();
  }));
  applyInstrument();
  async function refreshAll(){if(refreshing)return;refreshing=true;try{
    const status=await api('/api/status');
    const feed=status.liveFeed||{};set('feedStatus',feed.connected?'LIVE':status.tokenConfigured?'TOKEN READY':'TOKEN REQUIRED','status-pill '+(feed.connected?'live':status.tokenConfigured?'warn':'error'));
    const id=selectedId;
    const isCommodity=selected().kind==='commodity';
    const shouldRefreshOi=!lastOiAttemptAt||Date.now()-lastOiAttemptAt>=300000;
    // Mark the attempt before starting the network call. If Upstox rejects or times out,
    // do not hammer the option-chain endpoint on every 45-second dashboard refresh.
    if(shouldRefreshOi)lastOiAttemptAt=Date.now();
    const [summary,c5,c15,opt]=await Promise.allSettled([api(`/api/market-summary/${id}`),api(`/api/candles/${id}/5m`),api(`/api/candles/${id}/15m`),shouldRefreshOi?api(`/api/option-chain/${id}`):Promise.resolve(null)]);
    if(summary.status==='fulfilled')lastSummary=summary.value;
    if(c5.status==='fulfilled')last5=c5.value;
    if(c15.status==='fulfilled')last15=c15.value;
    if(opt.status==='fulfilled'&&opt.value){lastOption=opt.value;lastOiFetchAt=Date.now();}
    else if(shouldRefreshOi&&opt.status==='rejected'){
      const msg=String(opt.reason?.message||'Option OI data unavailable');
      const rowsEl=$('strikeRows');if(rowsEl){const cell=document.createElement('td');cell.colSpan=4;cell.className='empty';cell.textContent=msg;const tr=document.createElement('tr');tr.appendChild(cell);rowsEl.replaceChildren(tr);}
      set('oiUpdated',`OI unavailable · ${msg}`);
    }
    
    if(lastSummary){marketSnapshot.set(id,lastSummary);renderMarketStrip();currentSpot=Number(lastSummary.ltp);window.currentSpot=currentSpot;set('niftyLtp',fmt(currentSpot));set('niftyChange',`${Number(lastSummary.dailyChange)>=0?'+':''}${fmt(lastSummary.dailyChange)} (${Number(lastSummary.dailyPercent)>=0?'+':''}${fmt(lastSummary.dailyPercent)}%)`, 'change '+(lastSummary.dailyChange>0?'positive':lastSummary.dailyChange<0?'negative':'neutral'));}
    if(lastOption)renderOptions(lastOption);
    const t=technical(last5,last15,currentSpot);
    if(t.call!==null){set('callScore',`${t.call}/100`);set('putScore',`${t.put}/100`);set('niftyTrend',t.trend,'trend '+t.trend.toLowerCase());scoreSnapshot.set(id,{call:t.call,put:t.put});renderMarketStrip();document.querySelectorAll('.instrument-btn').forEach(btn=>{const sc=scoreSnapshot.get(btn.dataset.id);btn.classList.remove('score-call','score-put','score-wait','score-perfect');if(sc)btn.classList.add(scoreClass(sc.call,sc.put));});}else set('niftyTrend','WAITING FOR 15M DATA','trend neutral');
    updateOrb(lastSummary,last5,currentSpot,{call:t.call,put:t.put});
    set('rsi',t.rsi==null?'--':fmt(t.rsi,1));set('vwap',t.vwap==null?((id==='NIFTY'||id==='BANKNIFTY')?'N/A · INDEX SPOT':'WAITING FOR VOLUME'):fmt(t.vwap));const vwapLabel=document.querySelector('#vwap')?.previousElementSibling;if(vwapLabel)vwapLabel.textContent=t.vwap==null?((id==='NIFTY'||id==='BANKNIFTY')?'VWAP · FUTURES REQUIRED':'VWAP · WAITING FOR VOLUME'):(t.vwapIsCurrentSession?'VWAP · TODAY':`VWAP · LAST SESSION ${t.vwapSession||''}`);set('emaGroup',`${fmt(t.e9,0)} / ${fmt(t.e21,0)} / ${fmt(t.e50,0)}`);renderIndicators(t);
    const dayRows=t.day||[],dayHigh=dayRows.length?Math.max(...dayRows.map(x=>Number(x[2]))):null,dayLow=dayRows.length?Math.min(...dayRows.map(x=>Number(x[3]))):null;
    const prev=lastSummary?.previousDay;
    const prevRange=prev?range(prev.low,prev.high):null;
    const todayRange=range(dayLow,dayHigh);
    renderRange('prevRange',prevRange);renderRange('todayRange',todayRange);
    updateRangePosition('prev',prevRange,currentSpot);
    updateRangePosition('today',todayRange,currentSpot);
    renderPivots(prev);
    set('rangeNote',lastSummary?.first30m?.ready?`Opening range 09:15–09:45: High ${fmt(lastSummary.first30m.high)} · Low ${fmt(lastSummary.first30m.low)}`:'Opening range waits for six completed 5-minute candles.');
    set('lastUpdated',`Last updated: ${new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'})}`);set('dataSource',`Source: Upstox API · ${selected().name}`);
  }catch(e){set('feedStatus',e.message,'status-pill error');}finally{refreshing=false;}}
  async function checkToken(){try{const s=await api('/api/settings/upstox');$('settingsMessage').textContent=s.configured?`Upstox token configured (${s.masked}).`:'No Upstox token configured.';}catch(e){$('settingsMessage').textContent=e.message;}}
  $('settingsBtn').addEventListener('click',()=>{$('settingsModal').classList.remove('hidden');$('apiKeyInput').value=localStorage.getItem('ajs_api_key')||'';checkToken();});$('closeSettings').addEventListener('click',()=>$('settingsModal').classList.add('hidden'));$('refreshBtn').addEventListener('click',refreshAll);
  $('apiKeyInput').addEventListener('change',()=>{const v=$('apiKeyInput').value.trim();if(v)localStorage.setItem('ajs_api_key',v);else localStorage.removeItem('ajs_api_key');});
  $('saveToken').addEventListener('click',async()=>{const token=$('upstoxToken').value.trim();if(!token){$('settingsMessage').textContent='Paste your Upstox access token.';return;}try{const r=await api('/api/settings/upstox',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accessToken:token})});$('upstoxToken').value='';$('settingsMessage').textContent=r.message||'Token saved.';await refreshAll();}catch(e){$('settingsMessage').textContent=e.message;}});
  $('removeToken').addEventListener('click',async()=>{try{const r=await api('/api/settings/upstox',{method:'DELETE'});$('settingsMessage').textContent=r.message||'Token removed.';await refreshAll();}catch(e){$('settingsMessage').textContent=e.message;}});
  function clock(){set('marketClock',new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'}));}
  clock();setInterval(clock,1000);refreshAll();refreshMarketStrip();setTimeout(()=>{if(!document.hidden)refreshAllInstrumentScores();},60000);setInterval(()=>{if(!document.hidden)refreshAll();},45000);setInterval(()=>{if(!document.hidden)refreshMarketStrip();},60000);setInterval(()=>{if(!document.hidden)refreshAllInstrumentScores();},600000);
  try{const ev=new EventSource('/api/live/events');ev.onmessage=e=>{try{const m=JSON.parse(e.data);if(m.type==='option_tick'&&m.underlyingId===selectedId&&lastOption){
      const row=lastOption.strikeOiRows?.find(r=>Number(r.strike)===Number(m.strike));
      if(row){if(m.side==='call'&&m.oi!=null)row.callOi=m.oi;if(m.side==='put'&&m.oi!=null)row.putOi=m.oi;}
      if(Number(m.strike)===Number(lastOption.strike)&&m.ltp!=null){
        if(m.side==='call'&&lastOption.call)lastOption.call.ltp=m.ltp;
        if(m.side==='put'&&lastOption.put)lastOption.put.ltp=m.ltp;
      }
      // Several subscribed strikes can tick in the same instant. Update data immediately,
      // but batch table DOM rendering to avoid a burst of full-table reflows.
      if(!window.__ajsOptionRenderTimer){
        window.__ajsOptionRenderTimer=setTimeout(()=>{
          window.__ajsOptionRenderTimer=null;
          if(lastOption)renderOptions(lastOption);
        },350);
      }
      set('oiUpdated',`LIVE OPTION TICK · ${new Date(m.ts||Date.now()).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'})}`);
    }if(m.type==='tick'&&m.quote?.id){
      const q=m.quote,prev=Number(q.close),ltp=Number(q.ltp);
      if(Number.isFinite(ltp)){
        const prior=marketSnapshot.get(q.id)||{};
        const close=Number.isFinite(prev)&&prev!==0?prev:Number(prior.previousClose);
        const dailyChange=Number.isFinite(close)&&close!==0?ltp-close:prior.dailyChange;
        const dailyPercent=Number.isFinite(dailyChange)&&Number.isFinite(close)&&close!==0?dailyChange/close*100:prior.dailyPercent;
        marketSnapshot.set(q.id,{...prior,ltp,dailyChange,dailyPercent,live:true,tickTs:q.ts});
      }
      scheduleMarketRender();
      set('feedStatus','LIVE','status-pill live');
      if(q.id===selectedId){
        currentSpot=ltp;window.currentSpot=currentSpot;
        // Keep only the latest selected tick for one batched UI update.
        window.__ajsLatestSelectedTick={ltp,ts:q.ts,close:marketSnapshot.get(q.id)?.previousClose};
        if(!window.__ajsSelectedTickTimer){
          window.__ajsSelectedTickTimer=setTimeout(()=>{
            window.__ajsSelectedTickTimer=null;
            const latest=window.__ajsLatestSelectedTick;if(!latest)return;
            set('niftyLtp',fmt(latest.ltp));
            set('lastUpdated',`LIVE TICK · ${new Date(latest.ts||Date.now()).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'})}`);
            updateOrb(lastSummary,last5,latest.ltp,scoreSnapshot.get(selectedId));
            updateRangePosition('prev',currentPrevRange,latest.ltp);
            updateRangePosition('today',currentTodayRange,latest.ltp);
            if(lastSummary?.previousClose){
              const d=latest.ltp-Number(lastSummary.previousClose);
              set('niftyChange',`${d>=0?'+':''}${fmt(d)} (${d>=0?'+':''}${fmt(d/Number(lastSummary.previousClose)*100)}%)`,'change '+(d>0?'positive':d<0?'negative':'neutral'));
            }
          },250);
        }
      }}if(m.type==='status'&&m.status?.connected)set('feedStatus','LIVE','status-pill live');}catch{}};ev.onerror=()=>set('feedStatus','RECONNECTING','status-pill warn');}catch{}
})();
