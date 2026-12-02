/* ===== Rajendra Student Hub - NU Honours 1st Year GPA Calculator v4 =====
   index.html এ hub-loader.js এর পরে শুধু এই লাইনটি রাখুন:
   <script src="gpa.js?v=4"></script>
   শুধু Academic Calculator (openV('calc')) বদলায়, সাইটের বাকি কিছু ছোঁয় না। */
(function(){
 const GP={'A+':4,'A':3.75,'A-':3.5,'B+':3.25,'B':3,'B-':2.75,'C+':2.5,'C':2.25,'D':2,'F':0};
 const GR=Object.keys(GP);
 const MIN_ROWS=8;            /* কমপক্ষে ৮টি বিষয়ের ঘর থাকবে */
 const SITE='Rajendra Student Hub';

 /* ===== GPA Engine ===== */
 const r2=v=>(Math.round((v+1e-9)*100)/100).toFixed(2);
 function compute(main){
  const tc=main.reduce((a,r)=>a+r.cr,0);
  if(!main.length||tc<=0)return null;
  const pts=main.reduce((a,r)=>a+GP[r.g]*r.cr,0);
  const gpa=Math.min(4,pts/tc);
  const fails=main.filter(r=>r.g==='F');
  const dist={};main.forEach(r=>dist[r.g]=(dist[r.g]||0)+1);
  return{gpa,pts,tc,fails,dist,n:main.length};
 }
 if(typeof document==='undefined'){module.exports={compute,GP,r2};return}
 window.NUGPA={compute,GP,r2};

 /* ===== GPA অনুযায়ী অভিনন্দন বার্তা ===== */
 function tier(gpa,failed){
  if(failed)return{e:'💪',t:'হাল ছাড়বেন না!',m:'এবার কিছু বিষয়ে সফল হতে পারেননি, কিন্তু এটাই শেষ নয়। নতুন উদ্যমে আবার চেষ্টা করুন, সফলতা আসবেই ইনশাআল্লাহ।',a:'#3b4a6b',b:'#6b7fa8',k:'#3b4a6b'};
  if(gpa>=3.75)return{e:'🏆',t:'অভিনন্দন! অসাধারণ সাফল্য',m:'অবিশ্বাস্য ফলাফল! আপনার পরিশ্রম, নিষ্ঠা আর একাগ্রতার সত্যিই কোনো তুলনা নেই। এই উজ্জ্বল ধারা ধরে রাখুন, আপনি অনেক দূর যাবেন।',a:'#b8860b',b:'#f0c24b',k:'#8a6508'};
  if(gpa>=3.5)return{e:'🎉',t:'অভিনন্দন! চমৎকার ফলাফল',m:'দারুণ করেছেন! আপনার কঠোর পরিশ্রমের ফল আজ চোখে পড়ার মতো। আরও এগিয়ে যান, আরও বড় সাফল্য অপেক্ষা করছে।',a:'#0f6b3a',b:'#2fbf7a',k:'#0f6b3a'};
  if(gpa>=3.25)return{e:'🌟',t:'অভিনন্দন! খুব ভালো করেছেন',m:'চমৎকার ফলাফল! আপনার প্রচেষ্টা সফল হয়েছে। একটু একটু করে আরও ভালোর দিকে এগিয়ে যান।',a:'#0b6e8a',b:'#34b6d4',k:'#0b6e8a'};
  if(gpa>=3.0)return{e:'👏',t:'অভিনন্দন! ভালো ফলাফল',m:'সুন্দর ফলাফল! নিজের পরিশ্রমের জন্য গর্ব করুন। পরের ধাপে আরও মনোযোগ দিলে আরও উজ্জ্বল ফল আসবে।',a:'#5b3fa0',b:'#9a7be0',k:'#5b3fa0'};
  if(gpa>=2.5)return{e:'🙌',t:'অভিনন্দন! সফলভাবে উত্তীর্ণ',m:'আপনি সফলভাবে উত্তীর্ণ হয়েছেন, এটাই বড় অর্জন। সামনে আরও ভালো করার সুযোগ আছে, লেগে থাকুন।',a:'#b5541c',b:'#f08a4b',k:'#b5541c'};
  if(gpa>=2.0)return{e:'🌱',t:'অভিনন্দন! উত্তীর্ণ হয়েছেন',m:'উত্তীর্ণ হওয়ার জন্য অভিনন্দন! শুরুটা হয়ে গেছে, এবার নিয়মিত পড়াশোনায় ফলাফল আরও সুন্দর হবে।',a:'#2a7a5a',b:'#6fcf9f',k:'#2a7a5a'};
  return{e:'💪',t:'মনোবল হারাবেন না',m:'এই ফলাফলটাই শেষ কথা নয়। ভুলগুলো থেকে শিখে নতুন করে শুরু করুন, আপনি পারবেন।',a:'#3b4a6b',b:'#6b7fa8',k:'#3b4a6b'};
 }

 /* ===== UI ===== */
 const $=i=>document.getElementById(i);
 const opts=()=>'<option value="">গ্রেড</option>'+GR.map(k=>`<option>${k}</option>`).join('');
 let shown=false,last=null;

 function rowHTML(n){return `<div class="g2row"><span class="g2n">${n}</span><div class="g2sel"><select class="g">${opts()}</select></div><input class="cr" type="number" step="0.5" min="0" inputmode="decimal" placeholder="ক্রেডিট (যেমন 4)"><button type="button" class="g2x" aria-label="মুছুন" onclick="gpa2.del(this)">✕</button></div>`}
 function renum(){document.querySelectorAll('#g2rows .g2row .g2n').forEach((s,i)=>s.textContent=i+1)}
 function add(){const rs=$('g2rows');rs.insertAdjacentHTML('beforeend',rowHTML(rs.children.length+1))}
 function del(b){
  const rs=$('g2rows'),row=b.parentNode;
  if(rs.children.length<=MIN_ROWS){row.querySelectorAll('input,select').forEach(x=>x.value='');row.classList.remove('g2ok');return run(false)}
  row.remove();renum();run(false)}

 /* ---- ইনপুট পড়া ও যাচাই ---- */
 function read(){
  const errs=[],main=[];
  document.querySelectorAll('.g2bad').forEach(x=>x.classList.remove('g2bad'));
  document.querySelectorAll('#g2rows .g2row').forEach((row,i)=>{
   const g=row.querySelector('.g'),cr=row.querySelector('.cr');
   const gv=g.value,cv=cr.value.trim();
   row.classList.toggle('g2ok',!!(gv&&cv&&+cv>0));
   if(!gv&&!cv)return;
   const label='বিষয় '+(i+1);let ok=true;
   if(!gv){g.parentNode.classList.add('g2bad');errs.push(label+': গ্রেড বাছাই করুন');ok=false}
   if(!cv){cr.classList.add('g2bad');errs.push(label+': ক্রেডিট দিন');ok=false}
   else if(!(+cv>0)||+cv>20){cr.classList.add('g2bad');errs.push(label+': ক্রেডিট ০-এর বেশি ও সঠিক সংখ্যা হতে হবে');ok=false}
   if(ok)main.push({no:i+1,g:gv,cr:+cv});
  });
  if(!main.length&&!errs.length)errs.push('অন্তত একটি বিষয়ের গ্রেড ও ক্রেডিট দিন');
  return{errs,main}}

 /* ---- রান / রেন্ডার ---- */
 function run(btn){
  const d=read(),box=$('g2err');
  if(d.errs.length){
   box.innerHTML='<b>⚠️ কিছু তথ্য ঠিক করুন</b><ul>'+d.errs.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
   box.style.display=btn===true?'block':'none';
   if(btn===true){$('g2res').style.display='none';shown=false}
   else if(shown)$('g2res').style.display='none';
   return}
  box.style.display='none';
  if(btn===true)shown=true;
  if(!shown)return;
  const r=compute(d.main);last={d,r};show(d,r);
 }

 function show(d,r){
  const failed=r.fails.length>0,T=tier(r.gpa,failed),deg=r.gpa/4*360;
  const gd=GR.filter(k=>r.dist[k]).map(k=>{const n=r.dist[k];return `<div class="g2d"><b>${k}</b><div><i style="width:${n/d.main.length*100}%;background:linear-gradient(90deg,${T.a},${T.b})"></i></div><span>${n}</span></div>`}).join('');
  const tr=d.main.map(x=>`<tr><td>বিষয় ${x.no}</td><td>${x.g}</td><td>${x.cr}</td><td>${GP[x.g].toFixed(2)}</td><td>${r2(GP[x.g]*x.cr)}</td></tr>`).join('');
  const R=$('g2res');R.style.display='block';
  R.innerHTML=`<div class="g2cong" style="background:linear-gradient(135deg,${T.a},${T.b})">
    <div class="g2emo">${T.e}</div>
    <div class="g2ct">${T.t}</div>
    <div class="g2ring" style="background:conic-gradient(#fff ${deg}deg,rgba(255,255,255,.25) 0)"><span style="color:${T.k}">${r2(r.gpa)}</span></div>
    <div class="g2cl">আপনার GPA</div>
    <p>${T.m}</p>
    ${failed?`<div class="g2fl">অকৃতকার্য বিষয়: ${r.fails.map(x=>'বিষয় '+x.no).join(', ')}</div>`:''}
   </div>
   <div class="g2st"><div><b>${r.n}</b><span>মোট বিষয়</span></div><div><b>${r.tc}</b><span>মোট ক্রেডিট</span></div><div><b>${r2(r.pts)}</b><span>মোট পয়েন্ট</span></div></div>
   <h4>গ্রেড বিন্যাস</h4>${gd}
   <h4>বিষয়ভিত্তিক ফলাফল</h4><div class="g2tw"><table><tr><th>বিষয়</th><th>গ্রেড</th><th>ক্রেডিট</th><th>GP</th><th>পয়েন্ট</th></tr>${tr}</table></div>
   <div class="g2act"><button type="button" onclick="gpa2.pdf()">⬇ কার্ড ডাউনলোড</button><button type="button" onclick="gpa2.share()">↗ শেয়ার</button><button type="button" onclick="gpa2.edit()">✎ এডিট</button></div>`;
 }

 function summaryText(){const {r}=last,T=tier(r.gpa,r.fails.length>0);return `${T.e} আমার NU Honours ১ম বর্ষ GPA: ${r2(r.gpa)}\n${T.t}\n${SITE}`}

 const api={
  add,del,
  calc(){run(true);if(shown)setTimeout(()=>$('g2res').scrollIntoView({behavior:'smooth',block:'start'}),50)},
  reset(){
   $('g2rows').innerHTML='';for(let i=0;i<MIN_ROWS;i++)add();
   shown=false;last=null;$('g2res').style.display='none';$('g2err').style.display='none';
  },
  edit(){$('g2form').scrollIntoView({behavior:'smooth',block:'start'})},
  async share(){if(!last)return;const t=summaryText();try{if(navigator.share){await navigator.share({title:'আমার GPA',text:t})}else{await navigator.clipboard.writeText(t);alert('ফলাফল কপি হয়েছে, এখন যেকোনো জায়গায় পেস্ট করতে পারবেন')}}catch(x){}},
  /* ---- সুন্দর অভিনন্দন কার্ড (PDF) ---- */
  pdf(){
   if(!last)return;const {r}=last,failed=r.fails.length>0,T=tier(r.gpa,failed);
   const F='font-family:SolaimanBN,Inter,sans-serif;';
   const html=`<div style="${F}padding:34px;background:#fbf7ec;color:#14301f">
    <div style="border-radius:30px;overflow:hidden;background:linear-gradient(160deg,${T.a},${T.b});padding:6px;box-shadow:0 10px 30px rgba(0,0,0,.18)">
     <div style="border:2px dashed rgba(255,255,255,.6);border-radius:26px;padding:54px 40px 44px;text-align:center;color:#fff">
      <div style="font-size:84px;line-height:1.1">${T.e}</div>
      <div style="${F}font-weight:700;font-size:38px;margin-top:14px;line-height:1.35">${T.t}</div>
      <div style="width:90px;height:4px;background:rgba(255,255,255,.7);border-radius:4px;margin:22px auto"></div>
      <div style="font-size:18px;opacity:.95">আপনার Honours ১ম বর্ষ GPA</div>
      <div style="display:inline-block;margin:18px 0 8px;background:#fff;color:${T.k};border-radius:50%;width:210px;height:210px;line-height:210px;font:700 72px Inter,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.2)">${r2(r.gpa)}</div>
      <div style="font-size:19px;line-height:1.85;max-width:560px;margin:22px auto 0;padding:0 6px">${T.m}</div>
      ${failed?`<div style="margin-top:18px;font-size:15px;background:rgba(0,0,0,.18);display:inline-block;padding:8px 18px;border-radius:30px">অকৃতকার্য বিষয়: ${r.fails.map(x=>'বিষয় '+x.no).join(', ')}</div>`:''}
      <div style="margin-top:42px;font:700 20px SolaimanBN,Inter,sans-serif;letter-spacing:.5px">${SITE}</div>
     </div>
    </div></div>`;
   if(typeof pdfOf==='function')pdfOf(html,'GPA_Card');else alert('PDF টুল লোড হয়নি, পেজ রিফ্রেশ করুন')}
 };
 window.gpa2=api;

 /* ---- Percentage ও Attendance ---- */
 const bar=(p,t,col,m)=>`${t}<div class="g2bar"><i style="width:${Math.max(0,Math.min(100,p))}%;background:${col}"></i>${m?`<u style="left:${m}%"></u>`:''}</div>`;
 window.pcC=function(){const o=+$('pco').value,t=+$('pct').value;if(!t){$('pcr').textContent='—';return}const p=o/t*100;$('pcr').innerHTML=bar(p,'Percentage = '+p.toFixed(2)+'%','#0f9d62')};
 window.atC=function(){const a=+$('ata').value,t=+$('att').value;if(!t){$('atr').textContent='—';return}const p=a/t*100,ok=p>=75,need=ok?0:Math.ceil((0.75*t-a)/0.25);
  $('atr').innerHTML=bar(p,'Attendance = '+p.toFixed(2)+'% '+(ok?'✅ পরীক্ষার যোগ্য':'⚠️ ৭৫% এর কম'),ok?'#0f9d62':'#e0932a',75)+(ok?'':`<div class="g2sm">টানা আরও ${need}টি ক্লাসে উপস্থিত থাকলে ৭৫% হবে</div>`)};

 /* ---- স্টাইল ---- */
 const st=document.createElement('style');st.textContent=`
 .g2{background:#fbf7ec;color:#14301f;border-radius:20px;padding:14px;max-width:760px;margin:0 auto;font-family:SolaimanBN,Inter,sans-serif}
 .g2 *{box-sizing:border-box}
 .g2 input,.g2 select{background:#fff;color:#14301f;border:1.5px solid #cfe3d6;border-radius:14px;padding:12px;font:inherit;font-size:14px;width:100%;outline:none;transition:.2s;height:46px;margin:0}
 .g2 input:focus,.g2 select:focus{border-color:#0f9d62;box-shadow:0 0 0 3px rgba(15,157,98,.18)}
 .g2 .g2bad,.g2 .g2bad select{border-color:#d64545!important;background:#fff4f4}
 .g2ann{background:linear-gradient(135deg,#0f6b3a,#14a35f);color:#fff;border-radius:18px;padding:16px 18px;margin-bottom:14px;box-shadow:0 8px 24px rgba(15,107,58,.25);position:relative;overflow:hidden}
 .g2ann:before{content:"";position:absolute;right:-30px;top:-30px;width:110px;height:110px;border-radius:50%;background:rgba(255,255,255,.12)}
 .g2ann h3{font-size:15px;margin:0 0 8px;color:#f3d98a;text-transform:none;letter-spacing:0}.g2ann h3:before{display:none}
 .g2ann p{font-size:13.5px;line-height:1.75;margin:0 0 8px}.g2ann p:last-child{margin:0;color:#f3d98a;font-weight:700}
 .g2card{background:#fff;border:1px solid #d7e9de;border-radius:20px;padding:16px;margin-bottom:14px;box-shadow:0 4px 18px rgba(15,107,58,.08)}
 .g2card h3{color:#0f6b3a;font-size:17px;text-transform:none;letter-spacing:0;margin:0 0 4px}.g2card h3:before{display:none}
 .g2hint{font-size:12.5px;color:#5a7565;margin-bottom:12px;line-height:1.6}
 .g2hd{display:grid;grid-template-columns:30px 1fr 1fr 38px;gap:8px;font-size:11.5px;color:#5a7565;padding:0 0 2px;font-weight:700}
 .g2row{display:grid;grid-template-columns:30px 1fr 1fr 38px;gap:8px;align-items:center;margin-top:8px;padding:8px;border-radius:16px;background:#f7fbf8;border:1.5px solid transparent;transition:.2s}
 .g2row.g2ok{background:#ecf8f1;border-color:#bfe3cf}
 .g2n{font:700 13px Inter,sans-serif;color:#fff;background:linear-gradient(135deg,#14a35f,#0f6b3a);width:28px;height:28px;border-radius:50%;display:grid;place-items:center}
 .g2sel{position:relative}
 .g2sel:after{content:"▾";position:absolute;right:12px;top:50%;transform:translateY(-50%);pointer-events:none;color:#0f6b3a;font-size:13px}
 .g2sel select{appearance:none;-webkit-appearance:none;padding-right:28px}
 .g2x{border:0;background:#fde8e8;color:#c23a3a;border-radius:12px;height:38px;width:38px;cursor:pointer;font-size:14px}
 .g2add{width:100%;margin-top:12px;padding:13px;border-radius:14px;border:2px dashed #0f9d62;background:#f1faf5;color:#0f6b3a;font:700 14px inherit;cursor:pointer}
 .g2err{display:none;background:#fff1f1;border:1.5px solid #f0b4b4;color:#a62b2b;border-radius:14px;padding:12px 14px;margin-bottom:12px;font-size:13px}
 .g2err ul{margin:6px 0 0 18px}
 .g2btns{display:grid;grid-template-columns:2fr 1fr;gap:10px;margin-bottom:14px}
 .g2btns button{padding:15px;border-radius:16px;border:0;font:700 15px inherit;cursor:pointer}
 .g2go{background:linear-gradient(135deg,#14a35f,#0f6b3a);color:#fff;box-shadow:0 6px 18px rgba(15,107,58,.3)}
 .g2rs{background:#fff;color:#0f6b3a;border:1.5px solid #cfe3d6!important}
 #g2res{display:none;background:#fff;border:1px solid #d7e9de;border-radius:22px;padding:14px;margin-bottom:14px;box-shadow:0 8px 28px rgba(15,107,58,.12);animation:g2in .45s ease both}
 .g2cong{border-radius:20px;padding:24px 18px;text-align:center;color:#fff;box-shadow:0 8px 22px rgba(0,0,0,.15)}
 .g2emo{font-size:48px;line-height:1}
 .g2ct{font:700 20px SolaimanBN,Inter,sans-serif;margin:8px 0 14px;line-height:1.4}
 .g2ring{width:128px;height:128px;border-radius:50%;display:grid;place-items:center;margin:0 auto}
 .g2ring span{width:102px;height:102px;border-radius:50%;background:#fff;display:grid;place-items:center;font:700 32px Inter,sans-serif}
 .g2cl{font-size:13px;margin-top:8px;opacity:.95}
 .g2cong p{font-size:13.5px;line-height:1.8;margin:10px 4px 0}
 .g2fl{margin-top:12px;display:inline-block;background:rgba(0,0,0,.2);padding:6px 14px;border-radius:20px;font-size:12.5px}
 .g2sm{font-size:12.5px;color:#5a7565;margin-top:4px}
 .g2st{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0}
 .g2st div{background:#f1faf5;border-radius:14px;padding:12px 4px;text-align:center}.g2st b{display:block;font:700 19px Inter,sans-serif;color:#0f6b3a}.g2st span{font-size:11px;color:#5a7565}
 #g2res h4{font-size:13.5px;color:#0f6b3a;margin:14px 0 6px}
 .g2d{display:grid;grid-template-columns:34px 1fr 24px;gap:8px;align-items:center;font-size:12px;margin:5px 0}
 .g2d div{height:9px;background:#e4efe8;border-radius:9px;overflow:hidden}.g2d i{display:block;height:100%;border-radius:9px}
 .g2tw{overflow-x:auto}.g2tw table{width:100%;border-collapse:collapse;font-size:13px;text-align:center}
 .g2tw th{background:#e6f4ec;color:#0f6b3a;padding:8px 6px}.g2tw td{padding:8px 6px;border-bottom:1px solid #e4efe8}
 .g2act{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:8px;margin-top:16px}
 .g2act button{padding:12px 4px;border-radius:14px;border:1.5px solid #0f9d62;background:#f1faf5;color:#0f6b3a;font:700 13px inherit;cursor:pointer}
 .g2act button:first-child{background:linear-gradient(135deg,#14a35f,#0f6b3a);color:#fff;border:0}
 .g2bar{height:8px;background:#e4efe8;border-radius:9px;margin-top:6px;position:relative}.g2bar i{display:block;height:100%;border-radius:9px}.g2bar u{position:absolute;top:-3px;width:2px;height:14px;background:#14301f;opacity:.6}
 .g2more summary{cursor:pointer;font-weight:700;color:#0f6b3a;font-size:14px}
 .g2more .r{margin-top:8px}.g2more label{color:#5a7565;font-size:12px}.g2more .res{background:#f1faf5;border:1px solid #d7e9de;color:#14301f;border-radius:12px;padding:10px;margin-top:8px}
 @keyframes g2in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
 @media(max-width:560px){.g2{padding:10px}.g2row,.g2hd{grid-template-columns:28px 1fr 1fr 36px;gap:6px}.g2x{width:36px}.g2ring{width:112px;height:112px}.g2ring span{width:88px;height:88px;font-size:28px}.g2act{grid-template-columns:1fr 1fr}.g2act button:first-child{grid-column:1/-1}}
 @media(prefers-reduced-motion:reduce){.g2 *{animation:none!important;transition:none!important}}`;
 document.head.appendChild(st);

 const html=`<div class="g2">
 <div class="g2ann"><h3>📢 গুরুত্বপূর্ণ ঘোষণা</h3>
  <p>প্রিয় শিক্ষার্থীরা,</p>
  <p>জাতীয় বিশ্ববিদ্যালয়ের অনার্স ১ম বর্ষের প্রকাশিত ফলাফলের সঙ্গে সামঞ্জস্য রেখে ক্যালকুলেটরটি আপডেট করার কাজ চলছে।</p>
  <p>আমাদের সঙ্গে থাকার জন্য ধন্যবাদ।</p></div>
 <div id="g2form">
 <div class="g2card"><h3>🎓 Honours ১ম বর্ষ GPA Calculator</h3><div class="g2hint">আপনার NU রেজাল্ট শিট দেখে প্রতিটি বিষয়ের গ্রেড ও ক্রেডিট দিন। ব্যবহার না করা ঘর খালি রাখুন।</div>
  <div class="g2hd"><span></span><span>গ্রেড</span><span>ক্রেডিট</span><span></span></div>
  <div id="g2rows"></div><button type="button" class="g2add" onclick="gpa2.add()">+ বিষয় যোগ করুন</button></div>
 <div class="g2err" id="g2err"></div>
 <div class="g2btns"><button type="button" class="g2go" onclick="gpa2.calc()">GPA হিসাব করুন</button><button type="button" class="g2rs" onclick="gpa2.reset()">↺ রিসেট</button></div></div>
 <div id="g2res"></div>
 <div class="g2card g2more"><details><summary>Percentage ও Attendance ক্যালকুলেটর</summary>
  <div class="r"><div><label>প্রাপ্ত নম্বর</label><input id="pco" type="number" oninput="pcC()"></div><div><label>মোট নম্বর</label><input id="pct" type="number" oninput="pcC()"></div></div><div class="res" id="pcr">—</div>
  <div class="r"><div><label>উপস্থিত ক্লাস</label><input id="ata" type="number" oninput="atC()"></div><div><label>মোট ক্লাস</label><input id="att" type="number" oninput="atC()"></div></div><div class="res" id="atr">—</div></details></div></div>`;

 VW.calc=['Academic Calculator',html,()=>{
  $('g2rows').innerHTML='';for(let i=0;i<MIN_ROWS;i++)add();shown=false;last=null;
  const f=$('g2form'),h=()=>run(false);f.addEventListener('input',h);f.addEventListener('change',h)}];
})();
