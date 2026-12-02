/* ===== Honours 1st Year GPA Calculator (NU) =====
   index.html এ hub-loader.js এর পরে যোগ করুন:  <script src="gpa.js?v=1"></script>
   এটি আগের 'calc' (Academic Calculator) ভিউ বদলে দেয়; Percentage ও Attendance আগের মতোই থাকে। */
(function(){
 /* ---- Grade scale (NU) ---- */
 const GP={'A+':4,'A':3.75,'A-':3.5,'B+':3.25,'B':3,'B-':2.75,'C+':2.5,'C':2.25,'D':2,'F':0};
 /* ---- Credit table: কোড => ক্রেডিট ----
    NU-এর অফিসিয়াল সিলেবাস দেখে এখানে যোগ করুন, যেমন: '8211051':4
    এখানে না থাকলে ছাত্র নিজে ক্রেডিট দেবে, সেটা ডিভাইসে সেভ হয়ে পরেরবার নিজে বসবে। */
 const NUC={};
 const DEF_CR=4;
 const store=()=>{try{return JSON.parse(localStorage.getItem('rsh_cr'))||{}}catch(e){return{}}};
 const saveCr=(c,v)=>{try{const s=store();s[c]=v;localStorage.setItem('rsh_cr',JSON.stringify(s))}catch(e){}};
 const crOf=c=>NUC[c]!==undefined?NUC[c]:(store()[c]!==undefined?store()[c]:DEF_CR);
 const known=c=>NUC[c]!==undefined||store()[c]!==undefined;
 let rows=[];/* {c,g,cr,f} */

 const opts=g=>Object.keys(GP).map(k=>`<option${k===g?' selected':''}>${k}</option>`).join('');

 function parse(){
  const t=document.getElementById('g1t').value.toUpperCase(),re=/(?<!\d)(\d{7})(?!\d)[\s:|,\-–]*(A\+|A-|A|B\+|B-|B|C\+|C-|C|D|F)(?![A-Z0-9+\-])/g;
  let m,n=0;
  while((m=re.exec(t))){if(rows.some(r=>r.c===m[1]))continue;rows.push({c:m[1],g:m[2],cr:crOf(m[1]),f:0});n++}
  document.getElementById('g1m').textContent=n?n+'টি সাবজেক্ট যোগ হয়েছে':'কোড ও গ্রেড খুঁজে পাওয়া যায়নি, নিচে হাতে যোগ করুন';
  draw()}

 function add(){rows.push({c:'',g:'A',cr:DEF_CR,f:0});draw()}

 function draw(){
  document.getElementById('g1r').innerHTML=rows.map((r,i)=>`<div class="mini" style="grid-template-columns:1.5fr 1fr .8fr 34px 34px;align-items:center">
   <input value="${r.c}" placeholder="কোর্স কোড" inputmode="numeric" maxlength="7" onchange="gpa1.set(${i},'c',this.value)">
   <select onchange="gpa1.set(${i},'g',this.value)">${opts(r.g)}</select>
   <input type="number" step="0.5" value="${r.cr}" title="ক্রেডিট" style="${r.c&&!known(r.c)?'border-color:#f0a830':''}" onchange="gpa1.set(${i},'cr',this.value)">
   <label title="৪র্থ বিষয়" style="margin:0;text-align:center;font-size:10px">৪র্থ<input type="checkbox" style="width:auto" ${r.f?'checked':''} onchange="gpa1.set(${i},'f',this.checked)"></label>
   <button class="ib" onclick="gpa1.del(${i})">✕</button></div>`).join('');
  calc()}

 function calc(){
  const o=document.getElementById('g1o');
  if(!rows.length){o.innerHTML='কোড ও গ্রেড দিন';return}
  const main=rows.filter(r=>!r.f&&r.cr>0),fth=rows.filter(r=>r.f&&r.cr>0);
  const cr=main.reduce((a,r)=>a+ +r.cr,0);
  if(!cr){o.innerHTML='ক্রেডিট দিন';return}
  let pts=main.reduce((a,r)=>a+GP[r.g]*r.cr,0);
  const failed=main.filter(r=>r.g==='F');
  /* ৪র্থ বিষয়: গ্রেড পয়েন্ট থেকে ২.০০ বাদ দিয়ে বাকি অংশ যোগ হয় (F হলে কিছু না) */
  const extra=fth.reduce((a,r)=>a+Math.max(0,GP[r.g]-2)*r.cr,0);
  const gpa=Math.min(4,(pts+extra)/cr);
  const unk=rows.filter(r=>r.c&&!known(r.c)).length;
  o.innerHTML=(failed.length?`⚠️ ${failed.length}টি বিষয়ে F আছে: ${failed.map(r=>r.c).join(', ')}<br>`:'')
   +`GPA = <span style="font-size:22px">${gpa.toFixed(2)}</span> <small>(মোট ক্রেডিট ${cr}${extra?', ৪র্থ বিষয়ের যোগ '+(extra/cr).toFixed(2):''})</small>`
   +(unk?`<div style="font-size:12px;font-weight:400;color:#f0a830;margin-top:4px">কমলা ঘরের ক্রেডিট অনুমানে ${DEF_CR} ধরা হয়েছে, সিলেবাস দেখে ঠিক করুন</div>`:'')}

 window.gpa1={
  set(i,k,v){const r=rows[i];if(k==='cr'){r.cr=+v||0;if(r.c)saveCr(r.c,r.cr)}else if(k==='c'){r.c=v.trim();r.cr=crOf(r.c)}else if(k==='f')r.f=v?1:0;else r[k]=v;if(k==='c')draw();else calc()},
  del(i){rows.splice(i,1);draw()},parse,add,
  clear(){rows=[];document.getElementById('g1t').value='';document.getElementById('g1m').textContent='';draw()}};

 const html=`<p style="color:var(--muted);font-size:13px;margin:4px 0 8px">NU রেজাল্ট পেজের কোড ও গ্রেড কপি করে নিচে পেস্ট করুন। Honours ১ম বর্ষ।</p>
 <div class="two"><div>
 <h3>GPA Calculator</h3>
 <textarea id="g1t" placeholder="যেমন:&#10;8211051 C+&#10;8211053 C+&#10;8211055 B-"></textarea>
 <div class="r"><button class="btn pr" onclick="gpa1.parse()">কোড ও গ্রেড পড়ুন</button><button class="btn gh" onclick="gpa1.clear()">মুছুন</button></div>
 <div style="font-size:12px;color:var(--gold);margin-top:6px" id="g1m"></div>
 <div id="g1r" style="margin-top:8px"></div>
 <button class="btn gh" onclick="gpa1.add()">+ বিষয় যোগ করুন</button>
 <div class="res" id="g1o"></div>
 <p style="color:var(--muted);font-size:11px;margin-top:6px">গ্রেড পয়েন্ট: A+ 4.00, A 3.75, A- 3.50, B+ 3.25, B 3.00, B- 2.75, C+ 2.50, C 2.25, D 2.00, F 0</p></div>
 <div><h3>Percentage</h3><div class="r"><div><label>প্রাপ্ত নম্বর</label><input id="pco" type="number" oninput="pcC()"></div><div><label>মোট নম্বর</label><input id="pct" type="number" oninput="pcC()"></div></div><div class="res" id="pcr">—</div>
 <h3>Attendance</h3><div class="r"><div><label>উপস্থিত ক্লাস</label><input id="ata" type="number" oninput="atC()"></div><div><label>মোট ক্লাস</label><input id="att" type="number" oninput="atC()"></div></div><div class="res" id="atr">—</div></div></div>`;

 if(typeof VW!=='undefined')VW.calc=['Academic Calculator',html,()=>{rows=[];draw()}];
})();
