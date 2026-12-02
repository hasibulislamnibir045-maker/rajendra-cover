/* ===== Universal NU Honours 1st Year GPA Calculator v3 =====
   index.html এ hub-loader.js এর পরে শুধু এই লাইনটি রাখুন (nudata.js আর লাগবে না, বাদ দিন):
   <script src="gpa.js?v=3"></script>
   শুধু Academic Calculator (openV('calc')) বদলায়, সাইটের বাকি কিছু ছোঁয় না। */
(function(){
 const GP={'A+':4,'A':3.75,'A-':3.5,'B+':3.25,'B':3,'B-':2.75,'C+':2.5,'C':2.25,'D':2,'F':0};
 const GR=Object.keys(GP);
 /* ক্রেডিট ইনপুট চালু (SHOW_CREDIT=true): GPA = Σ(ক্রেডিট × পয়েন্ট) ÷ মূল বিষয়ের মোট ক্রেডিট।
    ৪র্থ বিষয়: (GP − ২.০০, ০-এর নিচে নয়) × ওই বিষয়ের ক্রেডিট মূল যোগফলে যোগ হয়। */
 const SHOW_CREDIT=true;
 /* ৪র্থ/Optional বিষয়: এখন বন্ধ। সব বিষয় সাধারণ বিষয় হিসেবে গণনা হয়। ভবিষ্যতে লাগলে true করুন। */
 const SHOW_FOURTH=false;

 /* ===== ৪র্থ বিষয়ের নিয়ম: এক জায়গায় আলাদা রাখা আছে =====
    এখন ব্যবহৃত নিয়ম: ৪র্থ বিষয়ের GP থেকে ২.০০ বাদ দিয়ে যা থাকে, তার × ক্রেডিট মূল পয়েন্টে যোগ হয়;
    ভাগ হয় শুধু মূল বিষয়ের মোট ক্রেডিট দিয়ে; GPA সর্বোচ্চ ৪.০০।
    এটি NU-এর অফিসিয়াল Honours ১ম বর্ষের নিয়মের সাথে মিলিয়ে যাচাই করা হয়নি।
    যাচাই করে নিয়ম আলাদা হলে শুধু extra() ফাংশন বদলালেই হবে। */
 const FOURTH={
  verified:false,
  text:'৪র্থ বিষয়ের GP থেকে ২.০০ বাদ দিয়ে বাকি অংশ মূল পয়েন্টে যোগ হয় (২.০০ বা তার কম হলে কিছুই যোগ হয় না)',
  extra:(gp,cr)=>Math.max(0,gp-2)*cr
 };

 /* ===== GPA Engine (পিউর ফাংশন, আলাদাভাবে টেস্ট করা যায়) ===== */
 const r2=v=>(Math.round((v+1e-9)*100)/100).toFixed(2);
 function compute(main,fourth){
  const tc=main.reduce((a,r)=>a+r.cr,0);
  if(!main.length||tc<=0)return null;
  const pts=main.reduce((a,r)=>a+GP[r.g]*r.cr,0),base=pts/tc;
  let extra=0;
  if(fourth&&fourth.g!=='F')extra=FOURTH.extra(GP[fourth.g],fourth.cr);
  const gpa=Math.min(4,(pts+extra)/tc);
  const fails=main.filter(r=>r.g==='F');
  const dist={};main.concat(fourth?[fourth]:[]).forEach(r=>dist[r.g]=(dist[r.g]||0)+1);
  return{gpa,base,pts,extra,tc,fails,dist,n:main.length,fourthCredit:fourth?fourth.cr:0};
 }
 if(typeof document==='undefined'){module.exports={compute,GP,FOURTH,r2};return}
 window.NUGPA={compute,GP,FOURTH,r2};

 /* ===== UI ===== */
 const $=i=>document.getElementById(i);
 const e=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const opts=()=>'<option value="">গ্রেড</option>'+GR.map(k=>`<option>${k}</option>`).join('');
 let shown=false,last=null;

 function rowHTML(n){return `<div class="g2row${SHOW_CREDIT?'':' g2nc'}"><span class="g2n">${n}</span><input class="c" placeholder="কোর্স কোড" inputmode="numeric" maxlength="10"><select class="g">${opts()}</select>${SHOW_CREDIT?'<label class="crw"><small>ক্রেডিট</small><input class="cr" type="number" step="0.5" min="0" inputmode="decimal" placeholder="যেমন 4"></label>':''}<button type="button" class="g2x" aria-label="মুছুন" onclick="gpa2.del(this)">✕</button></div>`}
 function renum(){document.querySelectorAll('#g2rows .g2row .g2n').forEach((s,i)=>s.textContent=i+1)}
 function add(){$('g2rows').insertAdjacentHTML('beforeend',rowHTML($('g2rows').children.length+1));}
 function del(b){const rs=$('g2rows');if(rs.children.length<=1){b.parentNode.querySelectorAll('input,select').forEach(x=>x.value='');return run(false)}b.parentNode.remove();renum();run(false)}

 /* ---- ইনপুট পড়া ও যাচাই ---- */
 function read(){
  const errs=[],main=[];let fourth=null;
  document.querySelectorAll('.g2bad').forEach(x=>x.classList.remove('g2bad'));
  const bad=(el)=>el.classList.add('g2bad');
  const chk=(code,g,cr,label)=>{
   const c=code.value.trim(),gv=g.value,crs=SHOW_CREDIT?cr.value.trim():'1';
   if(!c&&!gv&&(!SHOW_CREDIT||!cr.value.trim()))return 'empty';
   let ok=true;
   if(!gv){bad(g);errs.push(label+': গ্রেড বাছাই করুন');ok=false}
   if(!crs){bad(cr);errs.push(label+': ক্রেডিট দিন');ok=false}
   else if(!(+crs>0)||+crs>20){bad(cr);errs.push(label+': ক্রেডিট ০-এর বেশি ও সঠিক সংখ্যা হতে হবে');ok=false}
   if(!c&&(gv||crs)){/* কোড ঐচ্ছিক, শুধু টেবিলে দেখানোর জন্য */}
   return ok?{code:c||'—',g:gv,cr:+crs}:'err'};
  document.querySelectorAll('#g2rows .g2row').forEach((row,i)=>{
   const x=chk(row.querySelector('.c'),row.querySelector('.g'),row.querySelector('.cr'),'বিষয় '+(i+1));
   if(x&&x!=='empty'&&x!=='err')main.push(x)});
  if(SHOW_FOURTH){const f=chk($('g2fc'),$('g2fg'),$('g2fr'),'৪র্থ বিষয়');
   if(f&&f!=='empty'&&f!=='err')fourth=f}
  if(!main.length&&!errs.length)errs.push('অন্তত একটি বিষয়ের গ্রেড ও ক্রেডিট দিন');
  return{errs,main,fourth}}

 /* ---- রান / রেন্ডার ---- */
 function run(btn){
  const d=read(),box=$('g2err');
  if(d.errs.length){
   box.innerHTML='<b>⚠️ কিছু তথ্য ঠিক করুন</b><ul>'+d.errs.map(x=>'<li>'+e(x)+'</li>').join('')+'</ul>';box.style.display=btn===true?'block':'none';
   if(btn!==true&&shown)$('g2res').style.display='none';
   if(btn===true){$('g2res').style.display='none';shown=false}return}
  box.style.display='none';
  if(btn===true)shown=true;
  if(!shown)return;
  const r=compute(d.main,d.fourth);last={d,r};show(d,r);
 }

 const THEAD=SHOW_CREDIT?'<th>কোড</th><th>গ্রেড</th><th>ক্রেডিট</th><th>GP</th><th>পয়েন্ট</th>':'<th>কোড</th><th>গ্রেড</th><th>GP</th>';
 const cells=(x,extra)=>SHOW_CREDIT?`<td>${x.cr}</td><td>${GP[x.g].toFixed(2)}</td><td>${extra===undefined?r2(GP[x.g]*x.cr):'+'+r2(extra)}</td>`:`<td>${GP[x.g].toFixed(2)}${extra===undefined?'':` <small>(+${r2(extra)})</small>`}</td>`;
 function show(d,r){
  const bad=r.fails.length>0,col=bad?'#d64545':'#0f9d62',deg=r.gpa/4*360;
  const gd=GR.filter(k=>r.dist[k]).map(k=>{const n=r.dist[k];return `<div class="g2d"><b>${k}</b><div><i style="width:${n/(d.main.length+(d.fourth?1:0))*100}%"></i></div><span>${n}</span></div>`}).join('');
  const tr=d.main.map(x=>`<tr><td>${e(x.code)}</td><td>${x.g}</td>${cells(x)}</tr>`).join('')
   +(d.fourth?`<tr class="g2f"><td>${e(d.fourth.code)} <small>(৪র্থ)</small></td><td>${d.fourth.g}</td>${cells(d.fourth,r.extra)}</tr>`:'');
  const fs=d.fourth?`<div class="g2sum g2fs"><b>৪র্থ বিষয়:</b> ${e(d.fourth.code)} · গ্রেড ${d.fourth.g}${SHOW_CREDIT?' · ক্রেডিট '+d.fourth.cr:''} · GP ${GP[d.fourth.g].toFixed(2)}<br>${r.extra?`মূল পয়েন্টে যোগ হয়েছে <b>${r2(r.extra)}</b>`:'অতিরিক্ত পয়েন্ট যোগ হয়নি'}<br><small>নিয়ম: ${FOURTH.text}${FOURTH.verified?'':' (NU-র অফিসিয়াল নিয়মের সাথে মিলিয়ে নিন)'}</small></div>`:`<div class="g2sum">৪র্থ বিষয়: নেই</div>`;
  const R=$('g2res');R.style.display='block';
  R.innerHTML=`<div class="g2rh"><div class="g2ring" style="background:conic-gradient(${col} ${deg}deg,#dcebe2 0)"><span style="color:${col}">${r2(r.gpa)}</span></div>
   <div><div class="g2big" style="color:${col}">${bad?'অকৃতকার্য বিষয় আছে':'আপনার GPA'}</div>
   ${r.extra?`<div class="g2sm">৪র্থ বিষয় ছাড়া GPA: <b>${r2(r.base)}</b></div>`:''}
   ${bad?`<div class="g2sm" style="color:#d64545">F: ${r.fails.map(x=>e(x.code)).join(', ')}</div>`:''}</div></div>
   <div class="g2st"><div><b>${r.n}</b><span>মোট বিষয়</span></div>${SHOW_CREDIT?`<div><b>${r.tc}</b><span>মোট ক্রেডিট</span></div><div><b>${r2(r.pts)}</b><span>মূল পয়েন্ট</span></div>`:`<div><b>${r2(r.base)}</b><span>৪র্থ ছাড়া GPA</span></div><div><b>${r.extra?'+'+r2(r.extra/r.tc):'০'}</b><span>৪র্থ থেকে যোগ</span></div>`}</div>
   <div class="g2sum"><b>মূল বিষয়:</b> ${r.n}টি${SHOW_CREDIT?' · ক্রেডিট '+r.tc:''} · GPA (৪র্থ ছাড়া) ${r2(r.base)}</div>${fs}
   <h4>গ্রেড বিন্যাস</h4>${gd}
   <h4>বিষয়ভিত্তিক ফলাফল</h4><div class="g2tw"><table><tr>${THEAD}</tr>${tr}</table></div>${SHOW_CREDIT?'':'<div class="g2sum" style="margin-top:10px;font-size:12px">ℹ️ ক্রেডিট ধরা হয়নি, সব বিষয় সমান গুরুত্বে ধরে গড় করা হয়েছে। বিষয়ভেদে ক্রেডিট আলাদা হলে চূড়ান্ত ফল সামান্য ভিন্ন হতে পারে। ক্রেডিটসহ নির্ভুল সংস্করণ পরের আপডেটে আসছে।</div>'}
   <div class="g2act"><button type="button" onclick="gpa2.pdf()">⬇ PDF</button><button type="button" onclick="gpa2.share()">↗ শেয়ার</button><button type="button" onclick="gpa2.edit()">✎ এডিট</button></div>`;
  if(arguments.length&&last&&!R.dataset.sc){R.dataset.sc=1;}
 }

 function summaryText(){const {d,r}=last;return `আমার NU Honours ১ম বর্ষ GPA: ${r2(r.gpa)} (বিষয় ${r.n}টি${SHOW_CREDIT?', ক্রেডিট '+r.tc:''}${d.fourth?', ৪র্থ বিষয়সহ':''})\nRajendra Student Hub`}
 const api={
  add,del,calc(){run(true);if(shown)setTimeout(()=>$('g2res').scrollIntoView({behavior:'smooth',block:'start'}),50)},
  reset(){document.querySelectorAll('#g2form input,#g2form select').forEach(x=>x.value='');$('g2rows').innerHTML='';for(let i=0;i<5;i++)add();shown=false;last=null;$('g2res').style.display='none';$('g2err').style.display='none';document.querySelectorAll('.g2bad').forEach(x=>x.classList.remove('g2bad'))},
  edit(){$('g2form').scrollIntoView({behavior:'smooth',block:'start'})},
  async share(){if(!last)return;const t=summaryText();try{if(navigator.share){await navigator.share({title:'আমার GPA',text:t})}else{await navigator.clipboard.writeText(t);alert('ফলাফল কপি হয়েছে, এখন যেকোনো জায়গায় পেস্ট করতে পারবেন')}}catch(x){}},
  pdf(){if(!last)return;const {d,r}=last,c='#0f6b3a';
   const rows=d.main.map(x=>`<tr><td>${e(x.code)}</td><td>${x.g}</td>${cells(x)}</tr>`).join('')+(d.fourth?`<tr><td>${e(d.fourth.code)} (৪র্থ)</td><td>${d.fourth.g}</td>${cells(d.fourth,r.extra)}</tr>`:'');
   const th=`style="border:1px solid #bbb;padding:7px;background:#e6f4ec"`;
   const html=`<div style="padding:50px 56px;font:15px/1.6 SolaimanBN,Inter,sans-serif;color:#111"><div style="border-left:8px solid ${c};padding-left:14px"><div style="font:700 26px SolaimanBN,Inter;color:${c}">NU Honours ১ম বর্ষ GPA ফলাফল</div><div style="font-size:13px;color:#555">Rajendra Student Hub</div></div>
   <div style="margin:26px 0;text-align:center"><div style="font:700 56px SolaimanBN,Inter;color:${r.fails.length?'#d64545':c}">${r2(r.gpa)}</div><div>${r.fails.length?'অকৃতকার্য বিষয় আছে':'GPA'}</div>${r.extra?`<div style="font-size:13px;color:#555">৪র্থ বিষয় ছাড়া GPA: ${r2(r.base)}</div>`:''}</div>
   <p>মোট বিষয়: <b>${r.n}</b>${SHOW_CREDIT?` &nbsp;|&nbsp; মোট ক্রেডিট: <b>${r.tc}</b> &nbsp;|&nbsp; মূল পয়েন্ট: <b>${r2(r.pts)}</b>`:' &nbsp;|&nbsp; সব বিষয় সমান গুরুত্বে ধরা হয়েছে (ক্রেডিট ছাড়া গড়)'}</p>
   <table style="width:100%;border-collapse:collapse;margin-top:14px;text-align:center"><tr>${THEAD.replace(/<th>/g,'<th '+th+'>')}</tr>${rows.replace(/<td>/g,'<td style="border:1px solid #bbb;padding:7px">')}</table>
   ${d.fourth?`<p style="font-size:12px;color:#555;margin-top:10px">৪র্থ বিষয়ের নিয়ম: ${FOURTH.text}${FOURTH.verified?'':' (অফিসিয়াল নিয়মের সাথে মিলিয়ে নিন)'}</p>`:''}
   <p style="font-size:11px;color:#777;margin-top:20px">এটি শিক্ষার্থীর নিজের দেওয়া তথ্যের ভিত্তিতে তৈরি অনানুষ্ঠানিক হিসাব। অফিসিয়াল ফলাফল NU-র প্রকাশিত রেজাল্টই চূড়ান্ত।</p></div>`;
   if(typeof pdfOf==='function')pdfOf(html,'GPA_Result');else alert('PDF টুল লোড হয়নি, পেজ রিফ্রেশ করুন')}
 };
 window.gpa2=api;

 /* ---- Percentage ও Attendance (আগের মতোই থাকল, ছোট করে) ---- */
 const bar=(p,t,col,m)=>`${t}<div class="g2bar"><i style="width:${Math.max(0,Math.min(100,p))}%;background:${col}"></i>${m?`<u style="left:${m}%"></u>`:''}</div>`;
 window.pcC=function(){const o=+$('pco').value,t=+$('pct').value;if(!t){$('pcr').textContent='—';return}const p=o/t*100;$('pcr').innerHTML=bar(p,'Percentage = '+p.toFixed(2)+'%','#0f9d62')};
 window.atC=function(){const a=+$('ata').value,t=+$('att').value;if(!t){$('atr').textContent='—';return}const p=a/t*100,ok=p>=75,need=ok?0:Math.ceil((0.75*t-a)/0.25);
  $('atr').innerHTML=bar(p,'Attendance = '+p.toFixed(2)+'% '+(ok?'✅ পরীক্ষার যোগ্য':'⚠️ ৭৫% এর কম'),ok?'#0f9d62':'#e0932a',75)+(ok?'':`<div class="g2sm">টানা আরও ${need}টি ক্লাসে উপস্থিত থাকলে ৭৫% হবে</div>`)};

 /* ---- স্টাইল ---- */
 const st=document.createElement('style');st.textContent=`
 .g2{background:#fbf7ec;color:#14301f;border-radius:18px;padding:14px;max-width:760px;margin:0 auto;font-family:SolaimanBN,Inter,sans-serif}
 .g2 *{box-sizing:border-box}
 .g2 input,.g2 select,.g2 textarea{background:#fff;color:#14301f;border:1.5px solid #cfe3d6;border-radius:12px;padding:10px 11px;font:inherit;font-size:14px;width:100%;outline:none;transition:.2s}
 .g2 input:focus,.g2 select:focus{border-color:#0f9d62;box-shadow:0 0 0 3px rgba(15,157,98,.18)}
 .g2 .g2bad{border-color:#d64545!important;background:#fff4f4}
 .g2ann{background:linear-gradient(135deg,#0f6b3a,#14a35f);color:#fff;border-radius:16px;padding:16px 18px;margin-bottom:14px;box-shadow:0 8px 24px rgba(15,107,58,.25);position:relative;overflow:hidden;animation:g2in .5s ease both}
 .g2ann:before{content:"";position:absolute;right:-30px;top:-30px;width:110px;height:110px;border-radius:50%;background:rgba(255,255,255,.12)}
 .g2ann h3{font-size:15px;margin:0 0 8px;color:#f3d98a;display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0}
 .g2ann h3:before{display:none}
 .g2ann p{font-size:13.5px;line-height:1.75;margin:0 0 8px}.g2ann p:last-child{margin:0;color:#f3d98a;font-weight:700}
 .g2card{background:#fff;border:1px solid #d7e9de;border-radius:16px;padding:14px;margin-bottom:14px;box-shadow:0 4px 16px rgba(15,107,58,.07)}
 .g2card h3{color:#0f6b3a;font-size:15px;text-transform:none;letter-spacing:0;margin:0 0 4px}.g2card h3:before{display:none}
 .g2hint{font-size:12.5px;color:#5a7565;margin-bottom:10px;line-height:1.6}
 .g2row{display:grid;grid-template-columns:24px 1.2fr 1fr 1.1fr 34px;gap:7px;align-items:center;margin-top:8px;animation:g2in .3s ease both}
 .g2n{font:700 12px Inter;color:#fff;background:#0f9d62;width:22px;height:22px;border-radius:50%;display:grid;place-items:center}
 .crw{display:flex;align-items:center;gap:6px;margin:0}.crw small{font-size:11px;color:#5a7565;white-space:nowrap}
 .g2x{border:0;background:#fde8e8;color:#c23a3a;border-radius:10px;height:38px;cursor:pointer;font-size:14px}
 .g2add{width:100%;margin-top:10px;padding:11px;border-radius:12px;border:2px dashed #0f9d62;background:#f1faf5;color:#0f6b3a;font:700 14px inherit;cursor:pointer}
 .g2fc{background:linear-gradient(135deg,#fff8dc,#e9f7ee);border:2px solid #d4a937;border-radius:16px;padding:14px;margin-bottom:14px;box-shadow:0 6px 20px rgba(212,169,55,.22)}
 .g2fc h3{color:#8a6a10;font-size:16px;margin:0 0 4px;text-transform:none;letter-spacing:0}.g2fc h3:before{display:none}
 .g2fr{display:grid;grid-template-columns:1.2fr 1fr .9fr;gap:7px;margin-top:8px}
 .g2err{display:none;background:#fff1f1;border:1.5px solid #f0b4b4;color:#a62b2b;border-radius:14px;padding:12px 14px;margin-bottom:12px;font-size:13px;animation:g2in .3s ease both}
 .g2err ul{margin:6px 0 0 18px}
 .g2btns{display:grid;grid-template-columns:2fr 1fr;gap:10px;margin-bottom:14px}
 .g2btns button{padding:14px;border-radius:14px;border:0;font:700 15px inherit;cursor:pointer}
 .g2go{background:linear-gradient(135deg,#14a35f,#0f6b3a);color:#fff;box-shadow:0 6px 18px rgba(15,107,58,.3)}.g2rs{background:#fff;color:#0f6b3a;border:1.5px solid #cfe3d6!important}
 #g2res{display:none;background:#fff;border:1px solid #d7e9de;border-radius:18px;padding:16px;margin-bottom:14px;box-shadow:0 8px 28px rgba(15,107,58,.12);animation:g2in .45s ease both}
 .g2rh{display:flex;align-items:center;gap:16px}
 .g2ring{width:120px;height:120px;border-radius:50%;display:grid;place-items:center;flex:none}
 .g2ring span{width:94px;height:94px;border-radius:50%;background:#fff;display:grid;place-items:center;font:700 30px Inter,sans-serif}
 .g2big{font:700 18px SolaimanBN,Inter}.g2sm{font-size:12.5px;color:#5a7565;margin-top:4px}
 .g2st{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0}
 .g2st div{background:#f1faf5;border-radius:12px;padding:10px 4px;text-align:center}.g2st b{display:block;font:700 18px Inter;color:#0f6b3a}.g2st span{font-size:11px;color:#5a7565}
 .g2sum{background:#f6f9f7;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.7;margin-bottom:8px}
 .g2fs{background:#fff8dc;border:1px solid #e6cf84}
 #g2res h4{font-size:13px;color:#0f6b3a;margin:14px 0 6px}
 .g2d{display:grid;grid-template-columns:34px 1fr 24px;gap:8px;align-items:center;font-size:12px;margin:4px 0}
 .g2d div{height:9px;background:#e4efe8;border-radius:9px;overflow:hidden}.g2d i{display:block;height:100%;background:linear-gradient(90deg,#14a35f,#7fd9a8);border-radius:9px}
 .g2tw{overflow-x:auto}.g2tw table{width:100%;border-collapse:collapse;font-size:13px;text-align:center}
 .g2tw th{background:#e6f4ec;color:#0f6b3a;padding:8px 6px}.g2tw td{padding:8px 6px;border-bottom:1px solid #e4efe8}.g2tw tr.g2f td{background:#fff8dc}
 .g2act{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
 .g2act button{padding:11px 4px;border-radius:12px;border:1.5px solid #0f9d62;background:#f1faf5;color:#0f6b3a;font:700 13px inherit;cursor:pointer}
 .g2bar{height:8px;background:#e4efe8;border-radius:9px;margin-top:6px;position:relative}.g2bar i{display:block;height:100%;border-radius:9px}.g2bar u{position:absolute;top:-3px;width:2px;height:14px;background:#14301f;opacity:.6}
 .g2more summary{cursor:pointer;font-weight:700;color:#0f6b3a;font-size:14px}
 .g2more .r{margin-top:8px}.g2more label{color:#5a7565;font-size:12px}.g2more .res{background:#f1faf5;border:1px solid #d7e9de;color:#14301f;border-radius:12px;padding:10px;margin-top:8px}
 @keyframes g2in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
 @media(max-width:560px){.g2{padding:10px}.g2row{grid-template-columns:22px 1fr 1fr 34px;grid-template-areas:"n c g x" ". r r ."}.g2row .g2n{grid-area:n}.g2row .c{grid-area:c}.g2row .g{grid-area:g}.g2row .crw{grid-area:r}.g2row .g2x{grid-area:x}
  .g2fr{grid-template-columns:1fr 1fr}.g2fr .cr2{grid-column:1/-1}.g2ring{width:100px;height:100px}.g2ring span{width:78px;height:78px;font-size:26px}}
 .g2row.g2nc{grid-template-columns:24px 1.3fr 1fr 34px}
 @media(max-width:560px){.g2row.g2nc{grid-template-columns:22px 1fr 1fr 34px;grid-template-areas:"n c g x"}.g2fr[style]{grid-template-columns:1fr 1fr!important}}
 @media(prefers-reduced-motion:reduce){.g2 *{animation:none!important;transition:none!important}}`;
 document.head.appendChild(st);

 const html=`<div class="g2">
 <div class="g2ann"><h3>📢 গুরুত্বপূর্ণ ঘোষণা</h3>
  <p>প্রিয় শিক্ষার্থীরা,</p>
  <p>আমাদের ওয়েবসাইটের উন্নয়ন ও কিছু গুরুত্বপূর্ণ কাজ এখনো চলমান থাকায় Academic Calculator-টি সময়মতো আপডেট করা সম্ভব হয়নি। সাময়িক এই অসুবিধার জন্য আমরা আন্তরিকভাবে দুঃখিত।</p>
  <p>জাতীয় বিশ্ববিদ্যালয়ের অনার্স ১ম বর্ষের প্রকাশিত ফলাফলের সঙ্গে সামঞ্জস্য রেখে ক্যালকুলেটরটি আপডেট করার কাজ চলছে।</p>
  <p>খুব শিগগিরই আপনাদের জন্য আরও সহজ ও কার্যকর GPA Calculator নিয়ে ফিরে আসব।</p>
  <p>আমাদের সঙ্গে থাকার জন্য ধন্যবাদ।</p></div>
 <div id="g2form">
 <div class="g2card"><h3>🎓 Honours ১ম বর্ষ GPA Calculator</h3><div class="g2hint">${SHOW_CREDIT?'আপনার NU রেজাল্ট শিট দেখে প্রতিটি বিষয়ের কোড, গ্রেড ও ক্রেডিট দিন।':'আপনার NU রেজাল্ট শিট দেখে প্রতিটি বিষয়ের কোড ও গ্রেড দিন। ক্রেডিট দিতে হবে না।'}</div>
  <div id="g2rows"></div><button type="button" class="g2add" onclick="gpa2.add()">+ বিষয় যোগ করুন</button></div>
 ${SHOW_FOURTH?` <div class="g2fc"><h3>⭐ ৪র্থ বিষয় / Optional Subject</h3><div class="g2hint">আপনার রেজাল্ট শিটে ৪র্থ বিষয় থাকলে এখানে তথ্য দিন। না থাকলে খালি রাখুন।</div>
  <div class="g2fr"${SHOW_CREDIT?'':' style="grid-template-columns:1.2fr 1fr"'}><input id="g2fc" placeholder="কোর্স কোড" inputmode="numeric" maxlength="10"><select id="g2fg">${opts()}</select>${SHOW_CREDIT?'<input id="g2fr" class="cr2" type="number" step="0.5" min="0" inputmode="decimal" placeholder="ক্রেডিট">':''}</div></div>`:''}
 <div class="g2err" id="g2err"></div>
 <div class="g2btns"><button type="button" class="g2go" onclick="gpa2.calc()">GPA হিসাব করুন</button><button type="button" class="g2rs" onclick="gpa2.reset()">↺ রিসেট</button></div></div>
 <div id="g2res"></div>
 <div class="g2card g2more"><details><summary>Percentage ও Attendance ক্যালকুলেটর</summary>
  <div class="r"><div><label>প্রাপ্ত নম্বর</label><input id="pco" type="number" oninput="pcC()"></div><div><label>মোট নম্বর</label><input id="pct" type="number" oninput="pcC()"></div></div><div class="res" id="pcr">—</div>
  <div class="r"><div><label>উপস্থিত ক্লাস</label><input id="ata" type="number" oninput="atC()"></div><div><label>মোট ক্লাস</label><input id="att" type="number" oninput="atC()"></div></div><div class="res" id="atr">—</div></details></div></div>`;

 VW.calc=['Academic Calculator',html,()=>{
  $('g2rows').innerHTML='';for(let i=0;i<5;i++)add();shown=false;last=null;
  const f=$('g2form'),h=()=>run(false);f.addEventListener('input',h);f.addEventListener('change',h)}];
})();
