/* Scanner app: /scanner — camera QR scan, duplicate-safe, offline queue */
(function () {
  var $ = TR.$, esc = TR.esc;
  TR.route(/^\/scanner$/, function (m, app, alive) {
    if (TR.need(app)) return;
    return TR.sb.from('tr_scanners').select('*').eq('user_id', TR.user.id).eq('active', true).then(TR.ok).then(function (mine) {
      var q = TR.isEmb() ? TR.q('tr_tours').select('id,title,embassy_id').in('status', ['published', 'completed']).order('dep_date', { ascending: false }) : TR.q('tr_tours').select('id,title,embassy_id').in('id', mine.map(function (s) { return s.tour_id; }).concat(((TR.roles && TR.roles.tours) || []).filter(function (x) { return x.role !== 'finance'; }).map(function (x) { return x.tour; })).concat(['00000000-0000-0000-0000-000000000000']));
      return q.then(TR.ok).then(function (tours) {
        if (!alive()) return;
        tours = tours.filter(function (t) { return TR.isMain() || mine.some(function (s) { return s.tour_id === t.id; }) || TR.tourRoles(t.id).some(function (r) { return r !== 'finance'; }) || (TR.roles.embassies || []).indexOf(t.embassy_id) >= 0; });
        if (!tours.length) { app.innerHTML = '<div class="tr-narrow"><div class="tr-card"><h2>Scanner</h2><p class="tr-mut">You are not assigned as a scanner manager for any tour.</p></div></div>'; return; }
        var tid = sessionStorage.getItem('tr_stour'); if (!tours.some(function (t) { return t.id === tid; })) tid = tours[0].id;
        var stages = [], sid = null, qk = 'tr_offq', scanner = null, busy = false, last = {}, recent = [], cam = null, running = false;
        var queue = function () { try { return JSON.parse(localStorage.getItem(qk) || '[]'); } catch (e) { return []; } }, saveQ = function (a) { try { localStorage.setItem(qk, JSON.stringify(a)); } catch (e) {} };
        var token = function (txt) { var i = String(txt).indexOf('/verify/'); return i >= 0 ? decodeURIComponent(String(txt).slice(i + 8).split(/[?#]/)[0]) : String(txt).trim(); };
        var shell = function () {
          app.innerHTML = '<div class="tr-wrap" style="max-width:560px"><div class="tr-eyebrow">Scanner Manager</div><h1>QR Scanner</h1><div class="tr-card"><label class="tr-f"><span>Tour</span><select id="sct">' + tours.map(function (t) { return '<option value="' + t.id + '"' + (t.id === tid ? ' selected' : '') + '>' + esc(t.title) + '</option>'; }).join('') + '</select></label><label class="tr-f"><span>Checkpoint</span><select id="scs"></select></label><div class="tr-row"><span id="net" class="tr-pill ok">Online</span><span id="qn" class="tr-pill warn" hidden></span><button class="tr-btn sm" id="sync" hidden>Sync now</button></div></div>' +
            '<div class="sc-view"><div id="rd"></div></div><div class="tr-row"><button class="tr-btn pri" id="sst">Start camera</button><button class="tr-btn" id="ssp" hidden>Stop</button></div><div class="tr-card" style="margin-top:10px"><label class="tr-f"><span>Manual entry (paste QR link / token)</span><div class="tr-row"><input class="tr-in" id="mt" style="flex:1"><button class="tr-btn" id="mg">Check</button></div></label></div><div id="res"></div><h4>Recent scans</h4><div id="rec"></div></div>';
        };
        var paintNet = function () { var on = navigator.onLine, q2 = queue().length; $('#net').className = 'tr-pill ' + (on ? 'ok' : 'bad'); $('#net').textContent = on ? 'Online' : 'Offline'; $('#qn').hidden = !q2; $('#qn').textContent = q2 + ' PENDING OFFLINE'; $('#sync').hidden = !q2 || !on; };
        var card = function (r) {
          var cls = r.result === 'ok' ? 'ok' : (r.result === 'duplicate' || r.result === 'pending') ? 'dup' : 'fail', ttl = { ok: '✔ VERIFIED', duplicate: '⚠ ALREADY SCANNED', failed: '✖ FAILED', pending: '⏳ PENDING OFFLINE' }[r.result];
          $('#res').innerHTML = '<div class="sc-res ' + cls + '"><b>' + ttl + '</b>' + (r.name ? '<div class="nm">' + esc(r.name) + '</div>' : '') + '<div class="tr-sm">' + [r.passport, r.checkpoint, r.reason].filter(Boolean).map(esc).join(' · ') + '</div></div>';
          recent.unshift({ r: r, at: new Date() }); recent = recent.slice(0, 12);
          $('#rec').innerHTML = recent.map(function (x) { return '<div class="tr-sm" style="padding:4px 0;border-bottom:1px solid var(--line)">' + x.at.toLocaleTimeString() + ' — <b>' + x.r.result + '</b> ' + esc(x.r.name || x.r.reason || '') + '</div>'; }).join('');
          try { if (navigator.vibrate) navigator.vibrate(r.result === 'ok' ? 60 : [80, 60, 80]); } catch (e) {}
        };
        var scan = function (txt) {
          var tk = token(txt), now = Date.now(); if (!tk || !sid) { if (!sid) TR.toast('চেকপয়েন্ট বাছুন', true); return; }
          if (last.t === tk && now - last.at < 4000) return; last = { t: tk, at: now };
          var cl = new Date().toISOString();
          if (!navigator.onLine) { var a = queue(); a.push({ tk: tk, sid: sid, at: cl }); saveQ(a); card({ result: 'pending', reason: 'Saved on this device — will sync when online' }); return paintNet(); }
          TR.rpc('tr_scan', { p_token: tk, p_stage: sid, p_client_at: cl, p_offline: false }).then(card).catch(function (e) {
            if (/fetch|network|Failed/i.test(String(e && e.message))) { var a = queue(); a.push({ tk: tk, sid: sid, at: cl }); saveQ(a); card({ result: 'pending', reason: 'Network lost — saved offline' }); paintNet(); } else card({ result: 'failed', reason: (e && e.message) || 'Error' });
          });
        };
        var sync = function () {
          var a = queue(); if (!a.length || !navigator.onLine) return Promise.resolve();
          var rest = [], chain = Promise.resolve(), ok = 0;
          a.forEach(function (x) { chain = chain.then(function () { return TR.rpc('tr_scan', { p_token: x.tk, p_stage: x.sid, p_client_at: x.at, p_offline: true }).then(function () { ok++; }).catch(function (e) { if (/fetch|network|Failed/i.test(String(e && e.message))) rest.push(x); }); }); });
          return chain.then(function () { saveQ(rest); paintNet(); if (ok) TR.toast(ok + ' offline scans synced'); });
        };
        var stop = function () { running = false; if (cam) { var c = cam; cam = null; try { c.stop().then(function () { c.clear(); }).catch(function () {}); } catch (e) {} } var a = $('#sst'), b = $('#ssp'); if (a) { a.hidden = false; b.hidden = true; } };
        var start = function () {
          if (!window.Html5Qrcode) return TR.toast('ক্যামেরা লাইব্রেরি লোড হয়নি — ম্যানুয়াল এন্ট্রি ব্যবহার করুন', true);
          cam = new Html5Qrcode('rd'); running = true; $('#sst').hidden = true; $('#ssp').hidden = false;
          cam.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 230, height: 230 } }, scan, function () {}).catch(function (e) { stop(); TR.toast('ক্যামেরা চালু করা যায়নি: ' + ((e && e.message) || e), true); });
        };
        var loadTour = function () {
          sessionStorage.setItem('tr_stour', tid); scanner = mine.filter(function (s) { return s.tour_id === tid; })[0];
          return TR.q('tr_stages').select('*').eq('tour_id', tid).eq('kind', 'checkpoint').eq('enabled', true).order('position').then(TR.ok).then(function (st) {
            stages = scanner && scanner.stage_id ? st.filter(function (s) { return s.id === scanner.stage_id; }) : st; var saved = sessionStorage.getItem('tr_scp');
            sid = stages.some(function (s) { return s.id === saved; }) ? saved : (stages[0] && stages[0].id) || null;
            $('#scs').innerHTML = stages.length ? stages.map(function (s) { return '<option value="' + s.id + '"' + (s.id === sid ? ' selected' : '') + '>' + esc(s.icon + ' ' + s.name) + '</option>'; }).join('') : '<option value="">No checkpoints configured</option>';
            if (scanner) TR.rpc('tr_heartbeat', { p_tour: tid, p_device: (navigator.userAgent || '').slice(0, 60) }).catch(function () {});
          });
        };
        shell(); paintNet(); loadTour().then(function () { return sync(); });
        $('#sct').onchange = function () { tid = this.value; stop(); loadTour(); };
        $('#scs').onchange = function () { sid = this.value; sessionStorage.setItem('tr_scp', sid); };
        $('#sst').onclick = start; $('#ssp').onclick = stop; $('#sync').onclick = sync;
        $('#mg').onclick = function () { var v = $('#mt').value; if (v) { last = {}; scan(v); $('#mt').value = ''; } };
        var hb = setInterval(function () { if (scanner && navigator.onLine) TR.rpc('tr_heartbeat', { p_tour: tid }).catch(function () {}); }, 20000), on = function () { paintNet(); sync(); }, off = paintNet;
        window.addEventListener('online', on); window.addEventListener('offline', off);
        TR.cleanups.push(function () { clearInterval(hb); window.removeEventListener('online', on); window.removeEventListener('offline', off); stop(); });
      });
    });
  });
})();
