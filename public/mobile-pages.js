(() => {
  'use strict';
  const titles = [
    'MARKET DASHBOARD',
    'ORB & ENTRY CONFIRMATION',
    'OPEN INTEREST & PRICE RANGE',
    'TECHNICAL ANALYSIS',
    'ATM OPTION CHAIN'
  ];
  const $ = id => document.getElementById(id);
  function init(){
    const main=document.querySelector('main.wrap');
    if(!main || main.dataset.ajsPagesReady==='1') return;
    main.dataset.ajsPagesReady='1';

    const compact=$('compactLivePanel');
    const orb=$('orbPanel');
    const oi=$('optionsOiSection');
    const premium=$('optionsPremiumSection');
    const sections=[...main.querySelectorAll(':scope > section.panel')];
    const pivot=sections.find(s=>s.textContent.includes('SUPPORT & RESISTANCE'));
    const technical=sections.find(s=>s.textContent.includes('TECHNICAL DATA'));
    const chain=$('atmOptionChainSection');
    const footer=main.querySelector('.foot');

    const pages=titles.map((title,i)=>{
      const page=document.createElement('section');
      page.className='ajs-mobile-page'+(i===0?' active':'');
      page.dataset.page=String(i);
      const heading=document.createElement('div');
      heading.className='ajs-page-heading';
      heading.innerHTML='<span>'+title+'</span><small>'+(i+1)+' / 5</small>';
      page.appendChild(heading);
      main.appendChild(page);
      return page;
    });
    const move=(node,index)=>{if(node)pages[index].appendChild(node);};
    move(compact,0);
    move(orb,1);
    move(oi,2); move(premium,2);
    move(pivot,3); move(technical,3);
    move(chain,4); move(footer,4);

    const nav=document.createElement('nav');
    nav.className='ajs-page-nav';
    nav.setAttribute('aria-label','Dashboard pages');
    nav.innerHTML='<button type="button" data-step="-1" aria-label="Previous page">‹ Back</button><div class="ajs-page-dots">'+
      titles.map((_,i)=>'<button type="button" data-page-go="'+i+'" aria-label="Go to page '+(i+1)+'" class="'+(i===0?'active':'')+'"></button>').join('')+
      '</div><span class="ajs-page-count">1 / 5</span><button type="button" data-step="1" aria-label="Next page">Next ›</button>';
    main.insertBefore(nav,pages[0]);

    let current=0,startX=0,startY=0;
    const show=(n)=>{
      current=Math.max(0,Math.min(4,n));
      pages.forEach((p,i)=>p.classList.toggle('active',i===current));
      nav.querySelector('.ajs-page-count').textContent=(current+1)+' / 5';
      nav.querySelector('[data-step="-1"]').disabled=current===0;
      nav.querySelector('[data-step="1"]').disabled=current===4;
      nav.querySelectorAll('[data-page-go]').forEach((b,i)=>b.classList.toggle('active',i===current));
      window.dispatchEvent(new CustomEvent('ajs:pagechange',{detail:{page:current+1,title:titles[current]}}));
    };
    nav.addEventListener('click',e=>{
      const step=e.target.closest('[data-step]');
      const go=e.target.closest('[data-page-go]');
      if(step)show(current+Number(step.dataset.step));
      if(go)show(Number(go.dataset.pageGo));
    });
    main.addEventListener('touchstart',e=>{
      if(e.touches.length!==1)return;
      startX=e.touches[0].clientX; startY=e.touches[0].clientY;
    },{passive:true});
    main.addEventListener('touchend',e=>{
      if(!e.changedTouches.length)return;
      const dx=e.changedTouches[0].clientX-startX;
      const dy=e.changedTouches[0].clientY-startY;
      if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.25) show(current+(dx<0?1:-1));
    },{passive:true});
    document.addEventListener('keydown',e=>{
      if(e.key==='ArrowRight')show(current+1);
      if(e.key==='ArrowLeft')show(current-1);
    });
    show(0);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();