/* Art of Chopper: cookie consent + Meta Pixel.
   The Pixel loads only after the visitor taps "ยอมรับ". Declining keeps it off; the choice is remembered in this browser.
   Shop staff devices (?staff=1) and local testing never load it. */
(function(){
  var PIXEL_ID='1566447375305651'; // Meta Pixel / dataset ID; leave empty to switch the banner and Pixel off
  window.aocPixel=function(){};
  if(!PIXEL_ID)return;
  try{
    if(/^(localhost|127\.|\[::1\])/.test(location.hostname))return;
    if(localStorage.getItem('aoc_staff')==='1')return;
  }catch(_){}
  var KEY='aoc_consent';
  function get(){try{return localStorage.getItem(KEY)}catch(_){return null}}
  function set(v){try{localStorage.setItem(KEY,v)}catch(_){}}

  function loadPixel(){
    if(window.fbq)return;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
      if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
      s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init',PIXEL_ID);fbq('track','PageView');
    window.aocPixel=function(ev,params){try{fbq('track',ev,params||{})}catch(_){}};
    // mirror the shop's own events: product opened → ViewContent, added to cart → AddToCart
    var base=window.aocTrack;
    window.aocTrack=function(kind,product){
      try{if(base)base(kind,product)}catch(_){}
      if(kind==='product')aocPixel('ViewContent',{content_ids:[product],content_type:'product'});
      else if(kind==='cart')aocPixel('AddToCart',{content_ids:[product],content_type:'product'});
    };
  }

  function banner(){
    if(document.getElementById('aocConsent'))return;
    var d=document.createElement('div');d.id='aocConsent';d.setAttribute('role','dialog');d.setAttribute('aria-label','การใช้คุกกี้');
    d.style.cssText='position:fixed;left:16px;right:16px;bottom:16px;z-index:9998;max-width:560px;margin:0 auto;background:#151515;color:#efe9df;border:1px solid #3a3733;border-radius:18px;padding:16px 18px;box-shadow:0 10px 30px #000a;font:300 15px/1.6 Kanit,sans-serif';
    d.innerHTML='<p style="margin:0 0 12px">ร้านขอใช้คุกกี้ของ Meta เพื่อวัดผลและแสดงโฆษณาของร้านให้คนที่เคยเข้าเว็บ ถ้าไม่ยอมรับ เว็บก็ยังใช้งานได้ครบทุกอย่าง <a href="/privacy" style="color:#bfa98a">อ่านนโยบายความเป็นส่วนตัว</a></p>'+
      '<div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">'+
      '<button type="button" data-v="no" style="min-height:42px;padding:0 18px;border-radius:999px;border:1px solid #3a3733;background:transparent;color:#efe9df;font:500 15px Kanit,sans-serif;cursor:pointer">ไม่ยอมรับ</button>'+
      '<button type="button" data-v="yes" style="min-height:42px;padding:0 18px;border-radius:999px;border:0;background:#bfa98a;color:#151515;font:500 15px Kanit,sans-serif;cursor:pointer">ยอมรับ</button></div>';
    d.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('button[data-v]');if(!b)return;
      var v=b.getAttribute('data-v');set(v);d.remove();if(v==='yes')loadPixel()});
    document.body.appendChild(d);
  }

  // lets the privacy page reopen the choice
  window.aocConsentReset=function(){try{localStorage.removeItem(KEY)}catch(_){}location.reload()};

  var c=get();
  if(c==='yes')loadPixel();
  else if(c!=='no'){document.body?banner():addEventListener('DOMContentLoaded',banner)}
})();
