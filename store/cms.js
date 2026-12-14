/* Art of Chopper: editable site content.
   FIELDS lists every text the back office can change. Values are stored in db doc catalog/content
   ({fields:{key:value}, galleries:{inside:[...], about:[...], cups:[...]}}) and applied here on page load.
   The back office loads this file with window.AOC_CMS_NOAUTO=true to read the field list without applying. */
(()=>{
const F=(page,group,k,label,sel,type)=>({page,group,k,label,sel,type:type||'text'});
const FIELDS=[
  F('index','หน้าแรก','hero.btn1','ปุ่มที่ 1','.hbtns a:nth-child(1)'),
  F('index','หน้าแรก','hero.btn2','ปุ่มที่ 2','.hbtns a:nth-child(2)'),
  F('index','หน้าแรก','hero.tag','ป้ายมุมขวาล่าง','.hero .tag'),
  F('index','Inside the shop','inside.h','หัวข้อ','#inside-h .line>span'),
  F('index','Inside the shop','ew.title','การ์ดรายละเอียด · ชื่อตัวใหญ่','.ew-title'),
  F('index','Inside the shop','ew.tab','การ์ดรายละเอียด · ข้อความบนรูป','.ew-tab.t'),
  F('index','Inside the shop','fact1.b','กล่อง 1 · หัวข้อ','.facts>div:nth-child(1) b'),
  F('index','Inside the shop','fact1.p','กล่อง 1 · ข้อความ','.facts>div:nth-child(1) p','long'),
  F('index','Inside the shop','fact2.b','กล่อง 2 · หัวข้อ','.facts>div:nth-child(2) b'),
  F('index','Inside the shop','fact2.p','กล่อง 2 · ข้อความ','.facts>div:nth-child(2) p','long'),
  F('index','Inside the shop','fact3.b','กล่อง 3 · หัวข้อ','.facts>div:nth-child(3) b'),
  F('index','Inside the shop','fact3.p','กล่อง 3 · ข้อความ','.facts>div:nth-child(3) p','long'),
  F('index','About us','about.h','หัวข้อ (ขึ้นบรรทัดใหม่ได้)','#about-h','lines'),
  F('index','About us','about.arc1','ตัวหนังสือโค้งด้านบน','#abArc1+text textPath, .ab-text .ab-arc textPath'),
  F('index','About us','about.btn','ปุ่มในกรอบสีทอง','.ab-btn'),
  F('index','About us','about.big','ตัวเลขบนรูป','.ab-over b'),
  F('index','About us','about.small','ข้อความใต้ตัวเลข','.ab-over small'),
  F('index','About us','about.arc2','ตัวหนังสือโค้งบนรูป','.ab-arc-b textPath'),
  F('index','About us','about.k','ข้อความซ้ายแถวล่าง (ขึ้นบรรทัดใหม่ได้)','.ab-k','lines'),
  F('index','About us','about.th','ข้อความแนะนำร้าน (ไทย)','.ab-p p:not(.en)','long'),
  F('index','About us','about.en','ข้อความแนะนำร้าน (อังกฤษ)','.ab-p p.en','long'),
  F('index','Shop (หน้าหลัก)','shop.h','หัวข้อ','#shop-h .line>span'),
  F('index','Shop (หน้าหลัก)','shop.btn','ปุ่มเข้าหน้าร้านค้า','#shop .shop-cta>span'),
  F('index','Shop (หน้าหลัก)','shop.lead','คำอธิบาย','#shop .lead','long'),
  F('index','Shop (หน้าหลัก)','cat1.h','หมวด 1 · ชื่อ','.cat:nth-child(1) h3'),F('index','Shop (หน้าหลัก)','cat1.p','หมวด 1 · คำอธิบาย','.cat:nth-child(1) p'),
  F('index','Shop (หน้าหลัก)','cat2.h','หมวด 2 · ชื่อ','.cat:nth-child(2) h3'),F('index','Shop (หน้าหลัก)','cat2.p','หมวด 2 · คำอธิบาย','.cat:nth-child(2) p'),
  F('index','Shop (หน้าหลัก)','cat3.h','หมวด 3 · ชื่อ','.cat:nth-child(3) h3'),F('index','Shop (หน้าหลัก)','cat3.p','หมวด 3 · คำอธิบาย','.cat:nth-child(3) p'),
  F('index','Shop (หน้าหลัก)','cat4.h','หมวด 4 · ชื่อ','.cat:nth-child(4) h3'),F('index','Shop (หน้าหลัก)','cat4.p','หมวด 4 · คำอธิบาย','.cat:nth-child(4) p'),
  F('index','ลองลาย 3D','studio.h','หัวข้อ','#studio-h .line>span'),
  F('index','ลองลาย 3D','studio.lead','คำอธิบาย','#studio .lead','long'),
  F('index','วิดีโอ','film.h','หัวข้อ','#film-h .line>span'),
  F('index','รีวิว','rev.h','หัวข้อ','#rev-h .line>span'),
  F('index','รีวิว','rev.lead','คำอธิบาย','#reviews .lead','long'),
  F('index','Contact','quote.h','หัวข้อ','#quote-h .line>span'),
  F('index','Contact','quote.lead','คำอธิบาย','#quote .lead','long'),
  F('index','Visit / เวลาเปิด','visit.h','หัวข้อ','#visit-h .line>span'),
  F('index','Visit / เวลาเปิด','hours1.d','วัน (แถว 1)','.hours tr:nth-child(1) th'),
  F('index','Visit / เวลาเปิด','hours1.t','เวลา (แถว 1)','.hours tr:nth-child(1) td'),
  F('index','Visit / เวลาเปิด','hours2.d','วัน (แถว 2)','.hours tr:nth-child(2) th'),
  F('index','Visit / เวลาเปิด','hours2.t','เวลา (แถว 2)','.hours tr:nth-child(2) td'),
  F('index','Visit / เวลาเปิด','visit.lead','หมายเหตุ','#visit .lead','long'),
  F('index','Visit / เวลาเปิด','visit.map','ลิงก์ Google Maps','#visit a.btn','href'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','c.name','ชื่อร้าน','#contact-h'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','c.line','LINE ID ที่แสดง','.cgrid>div:nth-child(1) a'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','c.lineHref','ลิงก์ LINE','.cgrid>div:nth-child(1) a','href'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','c.tel','เบอร์โทรที่แสดง','.cgrid>div:nth-child(2) a'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','c.telHref','ลิงก์โทร (tel:เบอร์)','.cgrid>div:nth-child(2) a','href'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','c.mail','อีเมลที่แสดง','.cgrid>div:nth-child(3) a'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','c.mailHref','ลิงก์อีเมล (mailto:อีเมล)','.cgrid>div:nth-child(3) a','href'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','c.hours','เวลาเปิด','.cgrid>div:nth-child(4) span'),
  F('index','ข้อมูลติดต่อ (แถบล่าง)','footer','ข้อความท้ายเว็บ','footer>span'),
  F('shop','หน้า Shop','shopPage.lead','คำอธิบายหน้า Shop','.intro p','long'),
  F('shop','หน้า Shop','cups.h','หัวข้อตัวอย่างงานแก้ว','#cups-h'),
  F('shop','หน้า Shop','cups.p','คำอธิบายตัวอย่างงานแก้ว','.cups-hd p','long'),
  F('shop','หน้า Shop','cups.btn','ปุ่มสั่งทำแก้ว','.cups-hd .btn')
];
const GALLERIES=[{k:'inside',label:'รูปบรรยากาศร้าน (Inside the shop)',page:'index'},{k:'ew',label:'รูปในการ์ดรายละเอียดร้าน (Inside the shop)',page:'index',fixed:1},{k:'about',label:'รูป 2 รูปใน About us',page:'index',fixed:2},{k:'riders',label:'รูปลูกค้าของร้าน (ส่วนรีวิว)',page:'index'},{k:'cups',label:'ตัวอย่างงานแก้ว (หน้า Shop)',page:'shop'}];
const okUrl=u=>typeof u==='string'&&(/^https:\/\//.test(u)||/^media\/[\w./-]+\.(jpe?g|png|webp)$/.test(u));
const okHref=u=>typeof u==='string'&&/^(https:\/\/|tel:|mailto:|#)/.test(u);
const read=(el,f)=>!el?'':f.type==='href'?el.getAttribute('href')||'':f.type==='lines'?[...el.childNodes].map(n=>n.nodeName==='BR'?'\n':n.textContent).join(''):el.textContent;
const write=(el,f,v)=>{if(!el)return;v=String(v);if(f.type==='href'){if(okHref(v))el.setAttribute('href',v);return}
  if(f.type==='lines'){el.replaceChildren(...v.split('\n').flatMap((t,i)=>i?[document.createElement('br'),document.createTextNode(t)]:[document.createTextNode(t)]));return}
  el.textContent=v};
const q=(root,sel)=>{for(const s of sel.split(',')){const e=root.querySelector(s.trim());if(e)return e}return null};
window.AOC_CMS={FIELDS,GALLERIES,read:(root,f)=>read(q(root,f.sel),f),okUrl};
if(window.AOC_CMS_NOAUTO)return;

const page=location.pathname.endsWith('shop.html')?'shop':'index';
function applyContent(c){
  const fl=(c&&c.fields)||{};
  FIELDS.filter(f=>f.page===page&&typeof fl[f.k]==='string'&&fl[f.k]!=='').forEach(f=>write(q(document,f.sel),f,fl[f.k].slice(0,2000)));
  const g=(c&&c.galleries)||{};
  if(page==='index'){
    const S=window.AOC_site;
    if(Array.isArray(g.inside)&&g.inside.length&&S){const L=g.inside.filter(x=>x&&okUrl(x.u)).slice(0,40);const grid=document.querySelector('.igrid');
      if(grid&&L.length){const pat=['i-big','i-tall','i-tall','i-wide','i-wide','i-tall','i-tall','i-wide','i-wide','i-big','i-tall','i-tall'];
        S.INS.splice(0,S.INS.length,...L.map(x=>({u:x.u,t:okUrl(x.t)?x.t:x.u,w:+x.w||1200,h:+x.h||900})));
        grid.replaceChildren(...L.map((x,k)=>{const fg=document.createElement('figure');const w=+x.w||1200,h=+x.h||900;fg.className=w>h*1.25?(k%7===0?'i-big':'i-wide'):h>w*1.15?'i-tall':pat[k%pat.length];
          const im=new Image();im.src=okUrl(x.t)?x.t:x.u;im.alt=String(x.alt||'บรรยากาศในร้าน Art of Chopper').slice(0,120);im.loading='lazy';fg.appendChild(im);fg.tabIndex=0;fg.setAttribute('role','button');
          fg.onclick=()=>S.openLB(S.INS,k);fg.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();S.openLB(S.INS,k)}};return fg}))}}
    if(Array.isArray(g.ew)&&g.ew[0]&&okUrl(g.ew[0].u)){const im=document.querySelector('.ew-img>img');if(im)im.src=g.ew[0].u}
    if(Array.isArray(g.about)&&S){const btns=[...document.querySelectorAll('.ab-img')];const L=g.about.filter(x=>x&&okUrl(x.u));
      if(L.length){const grp=L.map(x=>({u:x.u,t:okUrl(x.t)?x.t:x.u}));btns.forEach((b,k)=>{const x=L[k%L.length];const im=b.querySelector('img');if(im)im.src=x.u;b.onclick=()=>S.openLB(grp,k%grp.length)})}}
  }
  if(page==='index'&&Array.isArray(g.riders)&&g.riders.length&&window.AOC_site){const L=g.riders.filter(x=>x&&okUrl(x.u)).slice(0,24);const grid=document.querySelector('.rdgrid');
    if(grid&&L.length){const R=window.AOC_site.RIDERS;R.splice(0,R.length,...L.map(x=>({u:x.u,t:okUrl(x.t)?x.t:x.u})));
      grid.replaceChildren(...L.map((x,k)=>{const b=document.createElement('button');b.type='button';b.className='rdr';b.dataset.k=k;b.setAttribute('aria-label','ดูภาพเต็ม รูปลูกค้า '+(k+1));const im=new Image();im.width=3;im.height=4;im.onload=()=>{im.width=im.naturalWidth;im.height=im.naturalHeight;window.AOC_rdUpd&&window.AOC_rdUpd()};im.src=okUrl(x.t)?x.t:x.u;im.alt=String(x.alt||'ลูกค้าของร้าน Art of Chopper').slice(0,120);im.loading='lazy';b.appendChild(im);return b}))}}
  if(page==='shop'&&Array.isArray(g.cups)&&g.cups.length&&window.AOC_CUPS){const L=g.cups.filter(x=>x&&okUrl(x.u)).slice(0,60);const grid=document.querySelector('.cupgrid');
    if(grid&&L.length){window.AOC_CUPS.splice(0,window.AOC_CUPS.length,...L.map(x=>({u:x.u,t:okUrl(x.t)?x.t:x.u})));
      grid.replaceChildren(...L.map((x,k)=>{const b=document.createElement('button');b.type='button';b.className='cupc';b.setAttribute('aria-label','ดูภาพเต็ม ตัวอย่างงานแก้ว '+(k+1));const im=new Image();im.src=okUrl(x.t)?x.t:x.u;im.alt='ตัวอย่างงานพ่นสีแก้วเก็บความเย็น';im.loading='lazy';b.appendChild(im);return b}));
      window.AOC_bindCups&&window.AOC_bindCups()}}
}
function applyFeatured(rows){
  if(page!=='index'||!window.AOC_setCatPools)return;
  const okKey=k=>okUrl(k)||/^[A-Z]\d\d-\d$/.test(k);const src=k=>okUrl(k)?k:'media/shop/'+k+'-t.jpg';
  const all=rows.filter(p=>!p.hidden&&Array.isArray(p.img));
  window.AOC_setCatPools(cat=>{if(cat==='cups')return null;const L=all.filter(p=>p.type===cat);const f=L.filter(p=>p.featured);
    return (f.length?f:L).map(p=>p.img.find(okKey)).filter(Boolean).map(src)});
}
(async()=>{try{const SB=window.sb;if(!SB)return;
  const c=await SB.from('site').select('data').eq('key','content').maybeSingle();if(c.data&&c.data.data)applyContent(c.data.data);
  if(page==='index'){const p=await SB.from('products').select('id,type,img,hidden,featured').order('sort');if(p.data)applyFeatured(p.data)}
}catch(_){}})();
})();
