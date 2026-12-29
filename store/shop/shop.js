(()=>{
const BASE=window.AOC_PRODUCTS||[];
const PRODUCTS=BASE.map(p=>({...p}));
/* promo: buy a helmet, get a plain handmade leather visor free until 3 Jan 2027 (Bangkok) */
const GIFT_END=Date.parse('2027-01-04T00:00:00+07:00'),gift=p=>!!p&&(p.type==='half'||p.type==='classic')&&Date.now()<GIFT_END,GIFT='แก๊ปหนังแฮนด์เมด';
const TYPE={half:'หมวกกะลา',classic:'หมวกคลาสสิก',bag:'กระเป๋าหนังข้างรถ',wallet:'กระเป๋าเงินใบยาวหนังวัวแท้',visor:'แก๊ปหนังหมวกกันน็อค เพ้นท์มือ',glove:'ถุงมือหนัง เพ้นท์มือ',shade:'แว่นตา เพ้นท์มือ',cap:'จุกลมยางรถ',cup:'แก้วเก็บความเย็น'};
/* how many are in stock: 1 for one-of-a-kind pieces */
const left=p=>Math.max(1,+p.stock||1),leftTxt=p=>left(p)>1?`เหลือ ${left(p)} ชิ้น`:p.type==='cap'?'ชิ้นสุดท้าย':'มีชิ้นเดียว';
const noun=p=>p.type==='cup'?'แก้ว':p.type==='shade'?'แว่นตา':p.type==='cap'?'จุกลม':p.type==='glove'?'ถุงมือ':p.type==='visor'?'แก๊ปหนัง':p.type==='bag'||p.type==='wallet'?'กระเป๋า':'หมวก';
const onSale=p=>+p.was>+p.price;
const offPct=p=>Math.round((1-p.price/p.was)*100);
const priceHTML=p=>onSale(p)?`<span class="was">${baht(p.was)}</span> <span class="price">${baht(p.price)}</span>`:`<span class="price">${baht(p.price)}</span>`;
const TECH={air:'แอร์บรัช',flake:'สีเกล็ด',pin:'พินสไตรป์'};
const STATES=[['pending','รอชำระเงิน','ยังไม่ได้แนบสลิป'],['verifying','รอร้านตรวจสอบยอดเงิน','แนบสลิปแล้ว ร้านกำลังตรวจสอบ'],['paid','ชำระเงินแล้ว · คำสั่งซื้อสำเร็จ','ร้านยืนยันยอดเงินเข้าแล้ว กำลังเตรียมจัดส่ง'],['shipped','จัดส่งแล้ว','พัสดุอยู่ระหว่างขนส่ง'],['delivered','ได้รับสินค้าแล้ว','']];
const LINE='https://line.me/R/ti/p/%40521vtynt';
const PP_PREFIX='00020101021229390016A000000677010111031500464100113765953037645802TH';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const baht=n=>'฿'+Number(n||0).toLocaleString('th-TH');
const byId=Object.fromEntries(PRODUCTS.map(p=>[p.id,p]));
const img=(k,t)=>/^(\/_blob\/|https:\/\/)/.test(k)?k:`media/shop/${k}${t?'-t':''}.jpg`;
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2400)};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(_){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}}};

/* ---------- dialogs ---------- */
const open=d=>{if(!d.open)d.showModal()};
$$('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d)d.close()});d.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>d.close())});

/* ---------- catalogue ---------- */
let fType='all',fTech='all';
const chips=(el,opts,get,set)=>{el.innerHTML=opts.map(([k,n])=>`<button type="button" data-k="${k}">${n}</button>`).join('');
  const sync=()=>el.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===get()));
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>{set(b.dataset.k);sync();render()});sync()};
/* the grid groups products by type, in the same order as the filter chips */
const TORD=['half','classic','bag','wallet','visor','glove','shade','cap','cup'];
const noTech=v=>!['all','half','classic'].includes(v);
chips($('#fType'),[['all','ทั้งหมด'],['promo','โปรโมชัน'],['half',TYPE.half],['classic',TYPE.classic],['bag',TYPE.bag],['wallet','กระเป๋าเงิน'],['visor','แก๊ปหนัง'],['glove','ถุงมือ'],['shade','แว่นตา'],['cap','จุกลม'],['cup','แก้ว']],()=>fType,v=>{fType=v;if(noTech(v)){fTech='all';$$('#fTech button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==='all'))}const w=$('#fTech').closest('div').parentElement;if(w)w.hidden=noTech(v)});
chips($('#fTech'),[['all','ทั้งหมด'],['air',TECH.air],['flake',TECH.flake],['pin',TECH.pin]],()=>fTech,v=>fTech=v);
function render(){
  const list=PRODUCTS.filter(p=>!p.hidden&&(fType==='all'||(fType==='promo'?onSale(p):p.type===fType))&&(fTech==='all'||p.tech.includes(fTech))).sort((a,b)=>TORD.indexOf(a.type)-TORD.indexOf(b.type)||onSale(b)-onSale(a));
  const pb=$('#fType button[data-k=promo]');if(pb)pb.hidden=!PRODUCTS.some(p=>!p.hidden&&onSale(p));const cb=$('#fType button[data-k=cup]');if(cb)cb.hidden=!PRODUCTS.some(p=>!p.hidden&&p.type==='cup');
  $('#shopCount').textContent=`${list.length} รายการ`;
  $('#grid').innerHTML=list.map(p=>`<article class="card">
    <button class="ph" type="button" data-open="${p.id}" aria-label="ดูรายละเอียด ${p.id}"><img src="${img(p.img[0],1)}" alt="${noun(p)} ${p.id} ${TYPE[p.type]}" loading="lazy">${onSale(p)?`<span class="promo">ลด ${offPct(p)}%</span>`:''}${gift(p)?'<span class="gift">แถมแก๊ปหนัง</span>':''}${p.img.length>1?`<span class="ang">${p.img.length} มุม</span>`:''}</button>
    <div class="bd"><div class="code">${p.id}</div><div class="meta">${TYPE[p.type]}${p.size?` · ไซส์ ${esc(p.size)}`:''}${left(p)>1&&!p.soldout?` · เหลือ ${left(p)} ชิ้น`:''}</div><div class="tags">${p.tech.map(t=>`<span>${TECH[t]}</span>`).join('')}</div>
    <div class="row"><span>${priceHTML(p)}</span>${p.soldout?'<button class="btn" type="button" disabled>ขายแล้ว</button>':`<button class="btn solid" type="button" data-add="${p.id}">ใส่ตะกร้า</button>`}</div></div></article>`).join('')||'<p class="empty">ไม่มีสินค้าในหมวดนี้</p>';
}
$('#grid').addEventListener('click',e=>{const a=e.target.closest('[data-add]'),o=e.target.closest('[data-open]');if(a)addCart(a.dataset.add,1);else if(o)showProd(o.dataset.open)});
render();

/* ---------- SEO: a link, title and structured data per product ---------- */
const SITE='https://www.artofchopper.com';
const absImg=k=>{const u=img(k);return /^https:\/\//.test(u)?u:SITE+'/'+u};
const pName=p=>`${TYPE[p.type]}${p.tech.length?' '+p.tech.filter(t=>t!=='flake').map(t=>TECH[t]).join(' '):''} ${p.id}`.replace(/\s+/g,' ').trim();
const DEF={title:document.title,desc:(document.querySelector('meta[name=description]')||{}).content||'',canon:SITE+'/shop'};
const setMeta=(sel,attr,v)=>{const el=document.querySelector(sel);if(el)el.setAttribute(attr,v)};
function seoOn(p){const t=`${pName(p)} | Art of Chopper`,d=`${pName(p)} จาก Art of Chopper ราคา ${Number(p.price).toLocaleString('th-TH')} บาท ${leftTxt(p)} สั่งซื้อและชำระเงินผ่าน QR พร้อมเพย์ได้ทันที`;
  document.title=t;setMeta('meta[name=description]','content',d);setMeta('meta[property="og:title"]','content',t);setMeta('meta[property="og:description"]','content',d);
  setMeta('link[rel=canonical]','href',SITE+'/shop?p='+p.id);setMeta('meta[property="og:url"]','content',SITE+'/shop?p='+p.id);setMeta('meta[property="og:image"]','content',absImg(p.img[0]));
  try{const u=new URL(location.href);if(u.searchParams.get('p')!==p.id){u.searchParams.set('p',p.id);u.hash='';history.replaceState(null,'',u.pathname+u.search)}}catch(_){}
  let el=document.getElementById('ldProd');if(!el){el=document.createElement('script');el.type='application/ld+json';el.id='ldProd';document.head.appendChild(el)}
  el.textContent=JSON.stringify(ldProduct(p))}
function seoOff(){document.title=DEF.title;setMeta('meta[name=description]','content',DEF.desc);setMeta('meta[property="og:title"]','content',DEF.title);setMeta('meta[property="og:description"]','content',DEF.desc);
  setMeta('link[rel=canonical]','href',DEF.canon);setMeta('meta[property="og:url"]','content',DEF.canon);setMeta('meta[property="og:image"]','content',SITE+'/media/poster.jpg');
  try{const u=new URL(location.href);if(u.searchParams.has('p')){u.searchParams.delete('p');history.replaceState(null,'',u.pathname+(u.search||'')+u.hash)}}catch(_){}
  const el=document.getElementById('ldProd');if(el)el.remove()}
const ldProduct=p=>({'@context':'https://schema.org','@type':'Product',name:pName(p),sku:p.id,url:SITE+'/shop?p='+p.id,image:p.img.map(absImg),
  description:`${pName(p)} ${p.type==='cap'||p.type==='cup'?'จากร้าน':'งานทำมือจากช่างของร้าน'} Art of Chopper กรุงเทพฯ ${leftTxt(p)}`,brand:{'@type':'Brand',name:'Art of Chopper'},
  offers:{'@type':'Offer',price:String(p.price),priceCurrency:'THB',availability:p.soldout?'https://schema.org/SoldOut':'https://schema.org/InStock',itemCondition:'https://schema.org/NewCondition',url:SITE+'/shop?p='+p.id,seller:{'@type':'Organization',name:'Art of Chopper'}}});
function ldList(){const L=PRODUCTS.filter(p=>!p.hidden);let el=document.getElementById('ldList');if(!el){el=document.createElement('script');el.type='application/ld+json';el.id='ldList';document.head.appendChild(el)}
  el.textContent=JSON.stringify({'@context':'https://schema.org','@type':'ItemList',name:'สินค้า Art of Chopper',itemListElement:L.map((p,i)=>({'@type':'ListItem',position:i+1,url:SITE+'/shop?p='+p.id,name:pName(p)}))})}
ldList();
$('#dProd').addEventListener('close',()=>seoOff());

/* ---------- product ---------- */
let cur=null,q=1;
function showProd(id){cur=byId[id];q=1;curI=0;try{window.aocTrack&&aocTrack('product',id)}catch(_){}
  fillProd();open($('#dProd'));seoOn(cur)}
/* fills the open product; runs again when live stock and prices arrive */
function fillProd(){$('#pdAdd').disabled=cur.soldout;
  $('#pdCode').textContent=cur.id;$('#pdPrice').innerHTML=onSale(cur)?`<span class="was">${baht(cur.was)}</span> ${baht(cur.price)} <span class="off">ลด ${offPct(cur)}%</span>`:baht(cur.price);$('#pdType').textContent=TYPE[cur.type];$('#pdSizeT').hidden=$('#pdSize').hidden=!cur.size;$('#pdSize').textContent=cur.size||'';$('#pdGift').hidden=!gift(cur);$('#pdSz').hidden=!['half','classic','glove'].includes(cur.type);$('#pdLeft').textContent=cur.soldout?'ขายแล้ว':leftTxt(cur);$('#pdTech').textContent=cur.tech.map(t=>TECH[t]).join(' · ');$('#pdTech').hidden=$('#pdTech').previousElementSibling.hidden=!cur.tech.length;$('#pdAng').textContent=cur.img.length+' มุม';
  $('#pdThumbs').innerHTML=cur.img.map((k,i)=>`<button type="button" data-i="${i}" aria-label="ภาพมุมที่ ${i+1}"><img src="${img(k,1)}" alt="${pName(cur)} มุมที่ ${i+1}"></button>`).join('');
  setImg(Math.min(curI,cur.img.length-1))}
var curI=0;
function setImg(i){curI=i;$('#pdImg').src=img(cur.img[i]);$('#pdImg').alt=`${noun(cur)} ${cur.id} มุมที่ ${i+1}`;$$('#pdThumbs button').forEach((b,k)=>b.setAttribute('aria-current',k===i))}
/* fullscreen photo viewer */
let zi=0;const zD=$('#dZoom');
function zShow(){const n=cur.img.length;zi=(zi+n)%n;$('#zImg').src=img(cur.img[zi]);$('#zImg').alt=`${pName(cur)} มุมที่ ${zi+1}`;$('#zCount').textContent=`${zi+1} / ${n}`;zD.toggleAttribute('data-one',n<2)}
function zOpen(){if(!cur)return;zi=curI;zShow();zD.showModal()}
$('#pdImg').onclick=zOpen;$('#pdZoom').onclick=e=>{e.stopPropagation();zOpen()};
$('#zPrev').onclick=()=>{zi--;zShow()};$('#zNext').onclick=()=>{zi++;zShow()};
zD.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){zi--;zShow()}else if(e.key==='ArrowRight'){zi++;zShow()}});
zD.addEventListener('close',()=>{if(cur)setImg(zi)});
let zx0=null,zy0=0;zD.addEventListener('touchstart',e=>{if(e.touches.length===1){zx0=e.touches[0].clientX;zy0=e.touches[0].clientY}else zx0=null},{passive:true});
zD.addEventListener('touchend',e=>{if(zx0===null)return;const t=e.changedTouches[0],dx=t.clientX-zx0,dy=t.clientY-zy0;zx0=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)){zi+=dx<0?1:-1;zShow()}else if(dy>90&&Math.abs(dy)>Math.abs(dx))zD.close()},{passive:true});
$('#pdThumbs').onclick=e=>{const b=e.target.closest('button');if(b)setImg(+b.dataset.i)};
$('#pdAdd').onclick=()=>{addCart(cur.id,q);$('#dProd').close()};
if($('#pdShare'))$('#pdShare').onclick=async()=>{const u='https://www.artofchopper.com/shop?p='+cur.id;try{if(navigator.share&&/Mobi|Android|iPhone/i.test(navigator.userAgent)){await navigator.share({title:pName(cur),url:u});return}await navigator.clipboard.writeText(u);toast('คัดลอกลิงก์แล้ว')}catch(e){if(e&&e.name==='AbortError')return;prompt('คัดลอกลิงก์นี้',u)}};

/* ---------- cart ---------- */
let cart=store.get('aoc-cart',[]).filter((i,k,a)=>byId[i.id]&&a.findIndex(x=>x.id===i.id)===k).map(i=>({id:i.id,qty:Math.min(Math.max(1,Math.floor(+i.qty)||1),left(byId[i.id]))}));
const saveCart=()=>{store.set('aoc-cart',cart);drawCart()};
let SHIP=50;
const cartTotal=()=>cart.reduce((s,i)=>s+byId[i.id].price*i.qty,0);
{const gb=document.getElementById('giftBar');if(gb)gb.hidden=!(Date.now()<GIFT_END)}
function addCart(id,n){const pp=byId[id];if(!pp||pp.soldout||pp.hidden){toast('สินค้านี้ขายแล้ว');return}try{window.aocTrack&&aocTrack('cart',id)}catch(_){}const had=cart.find(i=>i.id===id);if(had){if(had.qty>=left(pp)){toast(left(pp)>1?`${id} มี ${left(pp)} ชิ้น อยู่ในตะกร้าครบแล้ว`:`${id} อยู่ในตะกร้าแล้ว สินค้ามีชิ้นเดียว`);return}had.qty++;saveCart();toast(`เพิ่ม ${id} เป็น ${had.qty} ชิ้น`);return}cart.push({id,qty:1});saveCart();toast(`เพิ่ม ${id} ลงตะกร้าแล้ว`)}
function drawCart(){
  const cnt=cart.reduce((s,i)=>s+i.qty,0);$('#cartN').textContent=cnt;const fab=$('#cartFab');if(fab){fab.hidden=!cnt;$('#cartFabN').textContent=cnt}
  $('#cartTot').textContent=baht(cart.length?cartTotal()+SHIP:0);if($('#cartShip'))$('#cartShip').textContent=cart.length?`สินค้า ${baht(cartTotal())} + ค่าส่ง ${baht(SHIP)}`:'';$('#toCheckout').disabled=!cart.length;
  $('#cartList').innerHTML=cart.length?cart.map(i=>{const p=byId[i.id];return `<div class="ci"><img src="${img(p.img[0],1)}" alt=""><div><div class="c1">${p.id}</div><div class="c2">${TYPE[p.type]} · ${baht(p.price)}</div>
    ${left(p)>1?`<div class="step"><button type="button" data-d="-1" data-id="${p.id}" aria-label="ลดจำนวน ${p.id}" ${i.qty<2?'disabled':''}>−</button><b>${i.qty}</b><button type="button" data-d="1" data-id="${p.id}" aria-label="เพิ่มจำนวน ${p.id}" ${i.qty>=left(p)?'disabled':''}>+</button><span>มี ${left(p)} ชิ้น</span></div>`:`<div class="one">1 ชิ้น · ${leftTxt(p)}</div>`}${gift(p)?`<div class="gl">+ แถม${GIFT} ฟรี</div>`:''}</div>
    <div style="text-align:right"><div style="font-weight:600">${baht(p.price*i.qty)}</div><button class="rm" type="button" data-rm="${p.id}">ลบ</button></div></div>`}).join(''):'<p class="empty">ยังไม่มีสินค้าในตะกร้า</p>';
}
$('#cartList').onclick=e=>{const d=e.target.closest('[data-d]'),r=e.target.closest('[data-rm]');
  if(d){const c=cart.find(i=>i.id===d.dataset.id);if(c){c.qty=Math.min(left(byId[c.id]),Math.max(1,c.qty+ +d.dataset.d));saveCart()}return}
  if(r){cart=cart.filter(i=>i.id!==r.dataset.rm);saveCart()}};
$('#openCart').onclick=()=>{drawCart();open($('#dCart'))};
if($('#cartFab'))$('#cartFab').onclick=()=>{drawCart();open($('#dCart'))};
drawCart();

/* ---------- data (shared order store) ---------- */
const SB=window.sb||null;
const okImg=k=>/^https:\/\//.test(k)||/^[A-Z]\d\d-\d$/.test(k);
const applyRows=rows=>{const L=rows.map(r=>({id:r.id,type:r.type,price:+r.price||0,was:+r.was_price||0,tech:(r.tech||[]).filter(t=>TECH[t]),img:(r.img||[]).filter(okImg),soldout:!!r.soldout,hidden:!!r.hidden,size:r.size||'',stock:+r.stock||1})).filter(p=>TYPE[p.type]&&p.img.length);
  if(!L.length)return;PRODUCTS.splice(0,PRODUCTS.length,...L);Object.keys(byId).forEach(k=>delete byId[k]);PRODUCTS.forEach(p=>byId[p.id]=p);
  cart=cart.filter(i=>byId[i.id]&&!byId[i.id].hidden&&!byId[i.id].soldout).map(i=>({id:i.id,qty:Math.min(i.qty,left(byId[i.id]))}));saveCart();render();ldList();
  if($('#dProd').open&&cur){const n=byId[cur.id];if(n&&!n.hidden){cur=n;fillProd();seoOn(cur)}else $('#dProd').close()}};
const ready=(async()=>{if(!SB)return;try{
  const [pr,st]=await Promise.all([SB.from('products').select('*').order('sort'),SB.from('site').select('data').eq('key','settings').maybeSingle()]);
  if(pr.data)applyRows(pr.data);if(st.data&&st.data.data&&+st.data.data.ship>=0){SHIP=+st.data.data.ship;drawCart()}
  route2();
}catch(_){}})();

/* ---------- checkout ---------- */
let order=null,slipData=null;
const step=n=>{['#coForm','#payStep','#doneStep'].forEach((s,i)=>$(s).hidden=i!==n-1);['#st1','#st2','#st3'].forEach((s,i)=>i===n-1?$(s).setAttribute('aria-current','step'):$(s).removeAttribute('aria-current'));$('#dCo .sheet').scrollTop=0};
const sumHTML=items=>`<h3>สรุปรายการ</h3>${items.map(i=>`<div class="ln"><span>${esc(i.id)} · ${esc(TYPE[i.type]||'')} × ${i.qty}</span><span>${baht(i.price*i.qty)}</span></div>${gift(i)?`<div class="ln"><span>แถม ${GIFT} × ${i.qty}</span><span>ฟรี</span></div>`:''}`).join('')}<div class="ln"><span>ค่าจัดส่ง</span><span>${baht(SHIP)}</span></div><div class="ln t"><span>ยอดที่ต้องชำระ</span><b>${baht(items.reduce((s,i)=>s+i.price*i.qty,0)+SHIP)}</b></div>`;
$('#toCheckout').onclick=()=>{if(!cart.length)return;$('#dCart').close();const c=store.get('aoc-cust',{});
  ['First','Last','Phone','Addr','Zip'].forEach(k=>{if(c[k]&&!$('#c'+k).value)$('#c'+k).value=c[k]});
  $('#coSum').innerHTML=sumHTML(cart.map(i=>({...i,type:byId[i.id].type,price:byId[i.id].price})));step(1);open($('#dCo'))};
const rid=()=>{const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',r=crypto.getRandomValues(new Uint8Array(6));return [...r].map(x=>a[x%a.length]).join('')};
$('#coForm').onsubmit=e=>{e.preventDefault();const v=k=>$('#c'+k).value.trim();const bad=[];
  $$('#coForm input,#coForm textarea').forEach(i=>i.removeAttribute('aria-invalid'));
  const need=[['First','ชื่อ'],['Last','นามสกุล'],['Phone','เบอร์โทร'],['Addr','ที่อยู่']];need.forEach(([k,n])=>{if(!v(k))bad.push([k,'กรุณากรอก'+n])});
  if(v('Phone')&&!/^0\d{8,9}$/.test(v('Phone').replace(/[\s-]/g,'')))bad.push(['Phone','เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0']);
  if(!/^\d{5}$/.test(v('Zip')))bad.push(['Zip','รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก']);
  if(bad.length){bad.forEach(([k])=>$('#c'+k).setAttribute('aria-invalid','true'));$('#coErr').textContent=bad[0][1];$('#c'+bad[0][0]).focus();return}
  $('#coErr').textContent='';
  const cust={first:v('First'),last:v('Last'),phone:v('Phone').replace(/[\s-]/g,''),address:v('Addr'),zip:v('Zip'),note:v('Note')};
  store.set('aoc-cust',{First:cust.first,Last:cust.last,Phone:v('Phone'),Addr:cust.address,Zip:cust.zip});
  const items=cart.map(i=>({id:i.id,type:byId[i.id].type,price:byId[i.id].price,qty:i.qty}));
  const d=new Date(),ym=String(d.getFullYear()+543).slice(2)+String(d.getMonth()+1).padStart(2,'0');
  if(!order||JSON.stringify(order.items)!==JSON.stringify(items))order={id:`AOC-${ym}-${rid()}`,ts:Date.now(),items,shipping:SHIP,total:items.reduce((s,i)=>s+i.price*i.qty,0)+SHIP};
  order.customer=cust;
  $('#payOid').textContent=order.id;$('#payAmt').textContent=baht(order.total);drawQR(order.total);step(2)};
$('#payBack').onclick=()=>step(1);

/* PromptPay QR with the amount filled in (EMVCo, CRC16-CCITT) */
const crc16=s=>{let c=0xFFFF;for(const ch of s){c^=ch.charCodeAt(0)<<8;for(let i=0;i<8;i++)c=(c&0x8000)?((c<<1)^0x1021)&0xFFFF:(c<<1)&0xFFFF}return c.toString(16).toUpperCase().padStart(4,'0')};
const ppPayload=amt=>{const a=Number(amt).toFixed(2),b=PP_PREFIX+'54'+String(a.length).padStart(2,'0')+a+'6304';return b+crc16(b)};
function drawQR(amt){const cv=$('#qr'),x=cv.getContext('2d');try{const q=qrcode(0,'M');q.addData(ppPayload(amt));q.make();
  const n=q.getModuleCount(),m=4,s=Math.floor(280/(n+m*2));cv.width=cv.height=s*(n+m*2);x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.fillStyle='#000';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))x.fillRect((c+m)*s,(r+m)*s,s,s);cv.hidden=false;$('#qrShop').hidden=true}catch(_){cv.hidden=true;$('#qrShop').hidden=false}}
$('#qrSwap').onclick=()=>{const showShop=$('#qrShop').hidden;$('#qrShop').hidden=!showShop;$('#qr').hidden=showShop;$('#qrSwap').textContent=showShop?'กลับไปใช้คิวอาร์ที่ใส่ยอดเงินให้แล้ว':'สแกนไม่ได้? ใช้คิวอาร์ของร้านแล้วกรอกยอดเอง'};

/* slip: shrink to a small JPEG so it fits in one record */
const shrink=f=>new Promise((res,rej)=>{const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{let w=im.naturalWidth,h=im.naturalHeight,k=Math.min(1,1100/Math.max(w,h));
  const cv=document.createElement('canvas');let out='';for(let qy=.72;qy>.3;qy-=.1){cv.width=Math.round(w*k);cv.height=Math.round(h*k);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);out=cv.toDataURL('image/jpeg',qy);if(out.length<190000)break;k*=.85}
  URL.revokeObjectURL(u);res(out)};im.onerror=()=>{URL.revokeObjectURL(u);rej()};im.src=u});
$('#slipIn').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('#payErr').textContent='';
  try{slipData=await shrink(f);$('#slipPrev').src=slipData;$('#slipPrev').hidden=false;$('#slipTxt').innerHTML='<span class="note">แตะเพื่อเปลี่ยนรูป</span>'}catch(_){$('#payErr').textContent='เปิดไฟล์รูปนี้ไม่ได้ ลองแนบเป็นไฟล์ JPG หรือ PNG'}};

$('#paySend').onclick=async()=>{if(!slipData){$('#payErr').textContent='กรุณาแนบสลิปการโอนก่อนแจ้งชำระเงิน';return}
  const b=$('#paySend');b.disabled=true;$('#payErr').textContent='กำลังส่ง…';await ready;
  let saved=false,res=null;
  if(SB){try{
    const blob=await (await fetch(slipData)).blob();const path=crypto.randomUUID()+'.jpg';
    const up=await SB.storage.from('slips').upload(path,blob,{contentType:'image/jpeg'});if(up.error)throw up.error;
    const r=await SB.rpc('place_order',{p_items:order.items.map(i=>({id:i.id,qty:i.qty})),p_customer:order.customer,p_slip:path});
    if(r.error){const m=String(r.error.message||'');if(/only \d+ left/.test(m)){const g=m.match(/product (\S+) only (\d+)/)||[];$('#payErr').textContent=`สินค้า ${g[1]||''} เหลือ ${g[2]||''} ชิ้น กรุณาแก้จำนวนในตะกร้าแล้วสั่งใหม่`;b.disabled=false;return}if(/sold out|not available/.test(m)){const id=(m.match(/product (\S+)/)||[])[1];$('#payErr').textContent=`สินค้า ${id||''} เพิ่งขายไปแล้ว กรุณาลบออกจากตะกร้าแล้วสั่งใหม่`;b.disabled=false;return}throw r.error}
    res=r.data;saved=true}catch(e){}}
  if(saved){order.id=res.id;order.items=res.items;order.total=res.total}
  else{const d=new Date();order.id=order.id||('AOC-'+String(d.getFullYear()+543).slice(2)+String(d.getMonth()+1).padStart(2,'0')+'-'+rid())}
  try{window.aocPixel&&aocPixel('Purchase',{value:order.total,currency:'THB',content_ids:order.items.map(i=>i.id),content_type:'product'})}catch(_){}
  const mine=store.get('aoc-orders',[]).filter(o=>o.id!==order.id);mine.unshift({id:order.id,ts:Date.now(),total:order.total,items:order.items,online:saved});store.set('aoc-orders',mine.slice(0,30));
  $('#doneOid').textContent=order.id;$('#payErr').textContent='';
  const msg=`แจ้งชำระเงิน Art of Chopper\nคำสั่งซื้อ ${order.id}\n${order.items.map(i=>`${i.id} ${TYPE[i.type]||''} x${i.qty} = ${baht(i.price*i.qty)}`).join('\n')}\nยอดโอน ${baht(order.total)}\n\nผู้รับ: ${order.customer.first} ${order.customer.last}\nโทร ${order.customer.phone}\nที่อยู่: ${order.customer.address} ${order.customer.zip}${order.customer.note?'\nหมายเหตุ: '+order.customer.note:''}`;
  const lineUrl='https://line.me/R/oaMessage/%40521vtynt/?'+encodeURIComponent(msg);
  if(saved){$('#doneMsg').textContent='ร้านได้รับสลิปแล้ว เมื่อตรวจสอบยอดเงินเข้าเรียบร้อย สถานะจะเปลี่ยนเป็น “ชำระเงินแล้ว” และเปิดใบเสร็จรับเงินได้ที่หน้าติดตามคำสั่งซื้อ เก็บหมายเลขคำสั่งซื้อนี้ไว้ใช้ติดตามสถานะการจัดส่ง';
    $('#doneActs').innerHTML=`<button class="btn solid" type="button" id="goTrack">ติดตามคำสั่งซื้อ</button><a class="btn" href="${LINE}" target="_blank" rel="noopener">ติดต่อร้านทาง LINE</a>`}
  else{$('#doneMsg').textContent='ระบบส่งคำสั่งซื้ออัตโนมัติไม่สำเร็จในขณะนี้ กรุณากดส่งรายละเอียดทาง LINE แล้วแนบรูปสลิปในแชท ร้านจะยืนยันกลับทาง LINE';
    $('#doneActs').innerHTML=`<a class="btn solid" href="${lineUrl}" target="_blank" rel="noopener">ส่งคำสั่งซื้อทาง LINE</a><button class="btn" type="button" id="copyMsg">คัดลอกข้อความ</button>`;
    $('#copyMsg').onclick=()=>navigator.clipboard?.writeText(msg).then(()=>toast('คัดลอกแล้ว'),()=>toast('คัดลอกไม่ได้'))}
  const oid=order.id;const gt=$('#goTrack');if(gt)gt.onclick=()=>{$('#dCo').close();openTrack(oid)};
  if(saved){cart=[];saveCart()}slipData=null;$('#slipIn').value='';$('#slipPrev').hidden=true;$('#slipTxt').innerHTML='<b>แนบสลิปการโอน</b><br><span class="note">รูปภาพจากแอปธนาคาร</span>';
  order=null;b.disabled=false;step(3);if(saved)toast('แจ้งชำระเงินเรียบร้อย')};

/* ---------- tracking ---------- */
const stIdx=s=>STATES.findIndex(x=>x[0]===s);
const badge=s=>s==='cancelled'?'<span class="badge s-cancelled">ยกเลิกแล้ว</span>':`<span class="badge s-${esc(s)}">${esc((STATES[stIdx(s)]||STATES[0])[1])}</span>`;
function timeline(st){if(st.state==='cancelled')return `<p>${badge('cancelled')}</p>${st.note?`<p class="note">${esc(st.note)}</p>`:''}`;
  const n=Math.max(0,stIdx(st.state));
  return `<ol class="tl">${STATES.map((s,i)=>`<li class="${i<=n?'on':''} ${i===n?'now':''}">${s[1]}${i===3&&st.tracking?`<small>${esc(st.carrier||'เลขพัสดุ')}: ${esc(st.tracking)}</small>`:(i===n&&s[2]?`<small>${s[2]}</small>`:'')}</li>`).join('')}</ol>${st.note?`<p class="note">หมายเหตุจากร้าน: ${esc(st.note)}</p>`:''}`}
async function lookup(oid){oid=oid.trim().toUpperCase();const out=$('#trOut');if(!oid){out.innerHTML='';return}
  out.innerHTML='<p class="note">กำลังตรวจสอบ…</p>';await ready;
  let st=null;if(SB){try{const r=await SB.rpc('track_order',{p_id:oid});if(r.data)st=r.data}catch(_){}}
  const mine=store.get('aoc-orders',[]).find(o=>o.id===oid)||null;
  if(!st){out.innerHTML=`<div class="ocard"><p style="margin:0">ไม่พบคำสั่งซื้อ ${esc(oid)}</p><p class="note" style="margin:6px 0 0">${mine&&!mine.online?'คำสั่งซื้อนี้ส่งทาง LINE สถานะจะแจ้งกลับในแชท LINE':'ตรวจสอบหมายเลขอีกครั้ง หรือสอบถามร้านทาง'} <a href="${LINE}" target="_blank" rel="noopener">LINE @521vtynt</a></p></div>`;return}
  const paid=['paid','shipped','delivered'].includes(st.state);
  out.innerHTML=`<div class="ocard"><div class="h"><span class="oid" style="font-size:22px">${esc(oid)}</span>${badge(st.state)}</div><p class="note" style="margin:6px 0 0">${(st.items||[]).map(i=>esc(i.id)+' × '+(+i.qty||1)).join(', ')} · ยอด ${baht(st.total)}</p>${timeline(st)}</div>`+
    (paid?`<div class="ocard rcbox"><b>ใบเสร็จรับเงิน</b><p class="note" style="margin:4px 0 10px">กรอกเบอร์โทรที่ใช้ตอนสั่งซื้อ เพื่อเปิดใบเสร็จและบันทึกเป็น PDF</p><form class="rcf" id="rcF" novalidate><input id="rcPh" inputmode="tel" autocomplete="tel" placeholder="เช่น 0812345678" aria-label="เบอร์โทรที่ใช้สั่งซื้อ"><button class="btn solid" type="submit">ดูใบเสร็จ</button></form><p class="note" id="rcErr" role="alert" style="color:var(--red);margin:6px 0 0"></p><div id="rcView"></div></div>`
      :(st.state!=='cancelled'?`<p class="note" style="margin:10px 2px 0">ใบเสร็จรับเงินจะเปิดดูได้ที่หน้านี้ หลังร้านตรวจสอบยอดเงินแล้ว</p>`:''));
  if(paid)$('#rcF').onsubmit=e=>{e.preventDefault();loadReceipt(oid,$('#rcPh').value)}}

/* ---------- online receipt (after the shop confirms payment; phone number required) ---------- */
function bahtText(n){n=Math.round((+n||0)*100)/100;const D=['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า'],U=['','สิบ','ร้อย','พัน','หมื่น','แสน'];
  const rd=x=>{if(!x)return '';let o='';const s=String(x);if(s.length>6)return rd(+s.slice(0,-6))+'ล้าน'+rd(+s.slice(-6));
    for(let i=0;i<s.length;i++){const d=+s[i],p=s.length-i-1;if(!d)continue;if(p===1&&d===1)o+='สิบ';else if(p===1&&d===2)o+='ยี่สิบ';else if(p===0&&d===1&&s.length>1)o+='เอ็ด';else o+=D[d]+U[p]}return o};
  const b=Math.floor(n),st=Math.round((n-b)*100);return (b?rd(b):'ศูนย์')+'บาท'+(st?rd(st)+'สตางค์':'ถ้วน')}
const n2=v=>(+v||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
async function loadReceipt(oid,phone){const err=$('#rcErr'),view=$('#rcView');err.textContent='';
  if(String(phone||'').replace(/\D/g,'').length<9){err.textContent='กรุณากรอกเบอร์โทรให้ครบ';return}
  let r=null;try{const x=await SB.rpc('order_receipt',{p_id:oid,p_phone:phone});r=x.data}catch(_){}
  if(!r){err.textContent='เบอร์โทรไม่ตรงกับคำสั่งซื้อนี้ ลองตรวจสอบอีกครั้ง หรือสอบถามร้านทาง LINE @521vtynt';return}
  const c=r.customer||{},items=r.items||[],dt=new Date(r.paid_at).toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric'});let k=0;
  const html=`<div class="rc"><div class="rc-h"><div><img src="media/logo-180.png" alt="" width="56" height="56"><div><b class="rc-n">Art of Chopper</b><div>30/7 ซ.จรัญสนิทวงศ์ 6 แขวงวัดท่าพระ เขตบางกอกใหญ่ กรุงเทพมหานคร 10600</div><div>โทร 088-099-7756 · www.artofchopper.com</div></div></div><div class="rc-t">ใบเสร็จรับเงิน<small>RECEIPT</small></div></div>
    <div class="rc-g"><div><small>ลูกค้า</small><b>${esc(c.first)} ${esc(c.last)}</b><div>${esc(c.address)} ${esc(c.zip)}</div><div>โทร ${esc(c.phone)}</div></div><div><div><small>เลขที่</small> ${esc(r.id)}</div><div><small>วันที่</small> ${dt}</div><div><small>ชำระโดย</small> โอนเงิน</div></div></div>
    <table class="rc-tb"><thead><tr><th>#</th><th>รายการ</th><th class="r">จำนวน</th><th class="r">ราคา/หน่วย</th><th class="r">จำนวนเงิน</th></tr></thead><tbody>
    ${items.map(i=>{const q=+i.qty||1,p=+i.price||0;return `<tr><td>${++k}</td><td>${esc(i.id)}${TYPE[i.type]?' · '+esc(TYPE[i.type]):''}</td><td class="r">${q}</td><td class="r">${n2(p)}</td><td class="r">${n2(p*q)}</td></tr>`}).join('')}
    ${+r.shipping?`<tr><td>${++k}</td><td>ค่าจัดส่ง</td><td class="r">1</td><td class="r">${n2(r.shipping)}</td><td class="r">${n2(r.shipping)}</td></tr>`:''}
    <tr class="rc-tot"><td colspan="4" class="r">รวมทั้งสิ้น (บาท)</td><td class="r">${n2(r.total)}</td></tr></tbody></table>
    <div class="rc-w">(${bahtText(r.total)})</div><p class="rc-f">ได้รับเงินตามรายการข้างต้นเรียบร้อยแล้ว ขอบคุณที่อุดหนุน Art of Chopper</p></div>`;
  view.innerHTML=html+`<div class="acts" style="margin-top:12px"><button class="btn solid" type="button" id="rcPrint">บันทึก PDF / พิมพ์</button></div>`;
  let pr=document.getElementById('rcPrintArea');if(!pr){pr=document.createElement('div');pr.id='rcPrintArea';document.body.appendChild(pr)}pr.innerHTML=html;
  $('#rcPrint').onclick=()=>{document.body.classList.add('rc-printing');try{print()}catch(_){}setTimeout(()=>document.body.classList.remove('rc-printing'),800)}}
$('#trForm').onsubmit=e=>{e.preventDefault();lookup($('#trIn').value)};
async function drawMine(){const list=store.get('aoc-orders',[]);
  $('#myOrders').innerHTML=list.length?`<h3 style="font-size:18px;font-weight:500;margin:22px 0 10px">คำสั่งซื้อของฉัน (ในเครื่องนี้)</h3>`+list.map(o=>`<button type="button" class="ocard" data-oid="${esc(o.id)}" style="display:block;width:100%;text-align:left;cursor:pointer;color:inherit"><div class="h"><b>${esc(o.id)}</b><span>${baht(o.total)}</span></div><span class="note">${new Date(+o.ts||0).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric'})} · แตะเพื่อดูสถานะ</span></button>`).join(''):''}
$('#myOrders').onclick=e=>{const b=e.target.closest('[data-oid]');if(b){$('#trIn').value=b.dataset.oid;lookup(b.dataset.oid)}};
function openTrack(oid){$('#trIn').value=oid||'';$('#trOut').innerHTML='';open($('#dTrack'));drawMine();if(oid)lookup(oid)}
$('#openTrack').onclick=()=>openTrack('');

/* deep link: shop.html#track=AOC-... */
const m=location.hash.match(/track=([A-Z0-9-]+)/i);if(m)openTrack(m[1]);else if(location.hash==='#track')openTrack();
/* size guide: helmets and gloves, with a "type your measurement" helper */
const szTab=k=>{$$('#szTabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sz===k));$('#sz-helmet').hidden=k!=='helmet';$('#sz-glove').hidden=k!=='glove'};
/* the S glove row shows only from a glove that is size S */
const openSize=(k,s)=>{$('#szGS').hidden=s!=='S';$('#szG').oninput();szTab(k);open($('#dSize'));$('#dSize .sheet').scrollTop=0};
$$('#szTabs button').forEach(b=>b.onclick=()=>szTab(b.dataset.sz));
$('#openSize').onclick=()=>openSize(fType==='glove'?'glove':'helmet');
$('#pdSz').onclick=()=>openSize(cur&&cur.type==='glove'?'glove':'helmet',cur&&cur.size);
[['#szH','#szHo','#sz-helmet',53],['#szG','#szGo','#sz-glove',19]].forEach(([i,o,s,min])=>{$(i).oninput=()=>{const v=parseFloat($(i).value),R=$$(s+' tbody tr').filter(r=>!r.hidden),lo=R[0].querySelector('th').textContent,mn=i==='#szG'&&lo==='M'?21:min;$$(s+' tbody tr').forEach(r=>r.classList.remove('on'));
  if(!(v>0)||v<+$(i).min){$(o).textContent='';return}
  const r=v<mn?null:R.find(r=>v<=+r.dataset.max);if(r){r.classList.add('on');const z=r.querySelector('th').textContent;$(o).textContent=i==='#szH'?(z==='L'?'ไซส์ L พอดีกับหมวกในร้าน':`ขนาดของคุณคือไซส์ ${z} แต่หมวกในร้านมีไซส์ L ทักถามร้านก่อนสั่งได้`):'ไซส์ที่แนะนำ '+z}
  else $(o).textContent=v<mn?`เล็กกว่าไซส์ ${lo} ทักถามร้านก่อนสั่งได้`:'ใหญ่กว่าไซส์ XL ทักถามร้านก่อนสั่งได้'}});
const route=()=>{const h=location.hash;const sm=h.match(/size=(helmet|glove)/);if(sm)openSize(sm[1]);const cm=h.match(/cat=(half|classic|bag|wallet|visor|glove|shade|cap|cup|promo)/);if(cm){const b=document.querySelector(`#fType button[data-k=${cm[1]}]`);if(b)b.click();setTimeout(()=>document.querySelector('.filters')?.scrollIntoView({behavior:'smooth'}),60)}
  if(/^#cups/.test(h))setTimeout(()=>document.querySelector('.cups')?.scrollIntoView({behavior:'smooth'}),60)};route();addEventListener('hashchange',route);
function route2(){const pm=location.hash.match(/p=([A-Z0-9]+)/i)||location.search.match(/[?&]p=([A-Z0-9]+)/i);if(pm&&byId[pm[1].toUpperCase()]&&!byId[pm[1].toUpperCase()].hidden&&!$('#dProd').open)showProd(pm[1].toUpperCase())}
const pm=location.hash.match(/p=([A-Z0-9]+)/i)||location.search.match(/[?&]p=([A-Z0-9]+)/i);if(pm&&byId[pm[1].toUpperCase()]&&!byId[pm[1].toUpperCase()].hidden)showProd(pm[1].toUpperCase());
})();
