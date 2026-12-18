/* Art of Chopper: simple visitor counter for the shop's back office. Stores no IP address, name or cookie:
   only a random visitor id kept in this browser, the page, where the visit came from and the device type. */
(function(){
  window.aocTrack=()=>{};
  try{
    const ua=navigator.userAgent||'';
    if(navigator.webdriver||/bot|crawl|spider|slurp|preview|facebookexternalhit|lighthouse|headless/i.test(ua))return;
    if(/^(localhost|127\.|\[::1\])/.test(location.hostname))return;
    // shop staff devices: opening the site once with ?staff=1 stops counting this browser (?staff=0 turns counting back on)
    const qs=new URLSearchParams(location.search);
    if(qs.has('staff')){const on=qs.get('staff')!=='0';try{on?localStorage.setItem('aoc_staff','1'):localStorage.removeItem('aoc_staff')}catch(_){}
      qs.delete('staff');try{history.replaceState(null,'',location.pathname+(qs.toString()?'?'+qs:'')+location.hash)}catch(_){}
      const say=()=>{const d=document.createElement('div');d.textContent=on?'เครื่องนี้จะไม่ถูกนับยอดผู้เข้าชมแล้ว':'เครื่องนี้กลับมานับยอดผู้เข้าชมแล้ว';
        d.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:#151515;color:#f1ebe2;border:1px solid #c2ad8c;border-radius:999px;padding:12px 20px;font:500 15px Kanit,sans-serif;box-shadow:0 6px 24px #0008';
        document.body.appendChild(d);setTimeout(()=>d.remove(),5000)};
      document.body?say():addEventListener('DOMContentLoaded',say)}
    let staff=false;try{staff=localStorage.getItem('aoc_staff')==='1'}catch(_){}
    if(staff){window.aocTrack=()=>{};return}
    const URL_=(window.AOC_SB_URL||'https://xtgvlktkcysoawcgmcoj.supabase.co')+'/rest/v1/rpc/log_visit',KEY=window.AOC_SB_KEY||'sb_publishable_cqq9XSV7MGHvmfLRVpTdMw_mk--GoMx';
    let vid='';try{vid=localStorage.getItem('aoc_vid')||''}catch(_){}
    if(!/^[a-z0-9]{8,32}$/.test(vid)){vid=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>'abcdefghijklmnopqrstuvwxyz0123456789'[b%36]).join('');try{localStorage.setItem('aoc_vid',vid)}catch(_){}}
    // where this visit came from: worked out once per browsing session from the first page's referrer or app
    let src='';try{src=sessionStorage.getItem('aoc_src')||''}catch(_){}
    if(!src){const p=new URLSearchParams(location.search),utm=(p.get('utm_source')||'').toLowerCase();let h='';try{h=document.referrer?new URL(document.referrer).hostname:''}catch(_){}
      const t=utm||h;
      src=/facebook|fb\.|fbclid/.test(t)||p.has('fbclid')||/FBAN|FBAV/.test(ua)?'facebook':/instagram/.test(t)||/Instagram/.test(ua)?'instagram':/google\./.test(t)?'google':/line\.me|liff/.test(t)||/ Line\//.test(ua)?'line':/tiktok/.test(t)?'tiktok':/youtube|youtu\.be/.test(t)?'youtube':/bing\./.test(t)?'bing':(h&&h!==location.hostname&&!/artofchopper/.test(h))?h.replace(/^www\./,'').slice(0,24):'direct';
      try{sessionStorage.setItem('aoc_src',src)}catch(_){}}
    const device=/iPad|Tablet/i.test(ua)?'tablet':/Mobi|Android|iPhone/i.test(ua)?'mobile':'desktop';
    const page=(location.pathname.replace(/\/+$/,'').split('/').pop()||'index.html').replace(/\.html$/,'')||'index';
    const send=(kind,product)=>{try{fetch(URL_,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',apikey:KEY,Authorization:'Bearer '+KEY},
      body:JSON.stringify({p_vid:vid,p_kind:kind,p_path:page,p_product:product||null,p_src:src,p_device:device})}).catch(()=>{})}catch(_){}};
    window.aocTrack=send;
    send('page');
  }catch(_){window.aocTrack=()=>{}}
})();
