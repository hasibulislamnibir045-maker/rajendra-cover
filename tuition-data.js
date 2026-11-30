/* =============================================================
   tuition-data.js — Tuition Hub Supabase ডাটা লেয়ার
   লগইন ও client: hubdb.js (পুরো সাইটে একটাই লগইন)।
   supabase/migrations/0004 চালানো থাকলে ready() = true;
   না থাকলে পুরনো টেবিল কুয়েরি দিয়ে চলে (ছবি আপলোড বন্ধ থাকে)।
   ============================================================= */
window.TuitionData = (function () {
  'use strict';
  var H = window.HUBDB;

  function sb() { return H.client(); }
  function unwrap(r) { if (r.error) throw r.error; return r.data; }
  /* RLS আটকালে update/delete চুপচাপ ০টা সারি বদলায় — সেটা ধরি */
  function mustChange(r) {
    var d = unwrap(r);
    if (!d || !d.length) throw new Error('পরিবর্তন হয়নি — এই কাজের অনুমতি নেই');
    return d;
  }
  function clean(s) { return String(s || '').replace(/[,()%*\\"']/g, ' ').trim(); }

  var readyP = null;
  function ready() {
    if (!readyP) {
      readyP = Promise.resolve().then(function () { return sb().rpc('tn_ready'); })
        .then(function (r) {
          if (!r.error) return r.data === 1;
          /* ফাংশন নেই = আপডেট হয়নি; অন্য সমস্যা (নেটওয়ার্ক) হলে পরে আবার দেখব */
          if (r.error.code !== 'PGRST202' && !/missing function|could not find/i.test(r.error.message || '')) readyP = null;
          return false;
        })
        .catch(function () { readyP = null; return false; });
    }
    return readyP;
  }

  /* ---------- posts ---------- */
  var COLS = ['id', 'title', 'category', 'class_level', 'subjects', 'medium', 'area', 'days', 'salary',
    'verified_only', 'description', 'address', 'status', 'created_at', 'created_by'];
  /* পুরনো ডাটাবেসে address কলাম না থাকলে সেটা বাদ দিয়ে আবার */
  async function selectPosts(build) {
    var r = await build(COLS.join(','));
    if (r.error && /address/.test(r.error.message || '')) {
      COLS = COLS.filter(function (c) { return c !== 'address'; });
      r = await build(COLS.join(','));
    }
    if (r.error) throw r.error;
    return r;
  }

  async function posts(f, offset, limit) {
    f = f || {};
    var r = await selectPosts(function (cols) {
      var q = sb().from('tuition_posts').select(cols, { count: 'exact' }).eq('status', 'approved');
      var term = clean(f.q);
      if (term) q = q.or(['title', 'subjects', 'area', 'class_level'].map(function (c) { return c + '.ilike.%' + term + '%'; }).join(','));
      if (f.category) q = q.eq('category', f.category);
      if (clean(f.classLevel)) q = q.ilike('class_level', '%' + clean(f.classLevel) + '%');
      if (clean(f.subject)) q = q.ilike('subjects', '%' + clean(f.subject) + '%');
      if (clean(f.area)) q = q.ilike('area', '%' + clean(f.area) + '%');
      if (+f.minSalary > 0) q = q.gte('salary', +f.minSalary);
      if (f.verifiedOnly) q = q.eq('verified_only', true);
      if (f.sort === 'salary-high') q = q.order('salary', { ascending: false });
      else if (f.sort === 'salary-low') q = q.order('salary', { ascending: true });
      else q = q.order('created_at', { ascending: false });
      var from = offset || 0;
      return q.range(from, from + (limit || 9) - 1);
    });
    return { rows: r.data || [], total: r.count == null ? (r.data || []).length : r.count };
  }
  async function post(id) {
    var r = await selectPosts(function (cols) { return sb().from('tuition_posts').select(cols).eq('id', id).maybeSingle(); });
    return r.data;
  }
  async function myPosts(uid) {
    var r = await selectPosts(function (cols) {
      return sb().from('tuition_posts').select(cols).eq('created_by', uid).order('created_at', { ascending: false });
    });
    return r.data || [];
  }
  async function applicantCounts(ids) {
    if (!ids.length || !(await ready())) return {};
    var r = await sb().rpc('tn_applicant_counts', { p_ids: ids });
    var map = {};
    (r.data || []).forEach(function (x) { map[x.post_id] = Number(x.total); });
    return map;
  }
  async function savePost(v, id, uid) {
    var row = {
      title: v.title, category: v.category, class_level: v.classLevel, subjects: v.subjects, medium: v.medium,
      area: v.area, days: v.days, salary: v.salary, verified_only: v.verifiedOnly, description: v.description,
      address: v.address, status: 'pending'
    };
    if (!id) row.created_by = uid;
    function send(col) {
      var p = Object.assign({}, row);
      p[col] = v.contact;
      var t = sb().from('tuition_posts');
      return id ? t.update(p).eq('id', id).select('id') : t.insert(p).select('id');
    }
    var r = await send('contact_phone');
    if (r.error && /contact_phone/.test(r.error.message || '')) r = await send('contact');
    return id ? mustChange(r) : unwrap(r);
  }
  async function setPostStatus(id, s) {
    return mustChange(await sb().from('tuition_posts').update({ status: s }).eq('id', id).select('id'));
  }
  async function deletePost(id) {
    return mustChange(await sb().from('tuition_posts').delete().eq('id', id).select('id'));
  }
  /* ফোন নম্বর: শুধু অ্যাডমিন ও পোস্টের মালিক */
  async function contact(id) {
    if (await ready()) {
      var d = unwrap(await sb().rpc('tn_post_contact', { p_id: id }));
      return (d && d[0]) || null;
    }
    var r = await sb().from('tuition_posts').select('title,address,contact_phone').eq('id', id).maybeSingle();
    if (r.error) r = await sb().from('tuition_posts').select('title,contact').eq('id', id).maybeSingle();
    var x = unwrap(r);
    return x && { title: x.title, address: x.address, contact: x.contact_phone || x.contact };
  }

  /* ---------- tutors ---------- */
  var TUTOR_OLD = 'id,full_name,institution,experience,subjects,areas,bio,featured,created_at';
  function photoUrl(path) {
    return path ? sb().storage.from('tutor-photos').getPublicUrl(path).data.publicUrl : '';
  }
  function withPhoto(t) { if (t) t.photoUrl = photoUrl(t.photo_path); return t; }
  async function tutors(o) {
    o = o || {};
    var rows;
    if (await ready()) {
      rows = unwrap(await sb().rpc('tn_tutors', { p_search: o.search || null, p_limit: o.limit || 24, p_offset: o.offset || 0, p_id: o.id || null }));
    } else {
      var q = sb().from('tutor_profiles').select(TUTOR_OLD).eq('verification_status', 'verified').eq('suspended', false);
      if (o.id) q = q.eq('id', o.id);
      var term = clean(o.search);
      if (term) q = q.or(['full_name', 'subjects', 'institution', 'areas'].map(function (c) { return c + '.ilike.%' + term + '%'; }).join(','));
      var from = o.offset || 0;
      rows = unwrap(await q.order('featured', { ascending: false }).order('created_at', { ascending: false }).range(from, from + (o.limit || 24) - 1));
    }
    return (rows || []).map(withPhoto);
  }
  async function myTutor(uid) {
    return withPhoto(unwrap(await sb().from('tutor_profiles').select('*').eq('user_id', uid).maybeSingle()));
  }
  async function upload(bucket, uid, name, blob, type) {
    var path = uid + '/' + name;
    unwrap(await sb().storage.from(bucket).upload(path, blob, { contentType: type, upsert: false }));
    return path;
  }
  async function saveTutor(uid, v, photo, doc) {
    var isReady = await ready();
    var old = await myTutor(uid);
    var row = {
      full_name: v.full_name, phone: v.phone, institution: v.institution, experience: +v.experience || 0,
      subjects: v.subjects, areas: v.areas, bio: v.bio
    };
    if (isReady) {
      row.department = v.department; row.class_levels = v.class_levels;
      row.teaching_mode = v.teaching_mode; row.expected_salary = v.expected_salary;
      if (photo) row.photo_path = await upload('tutor-photos', uid, 'photo-' + Date.now() + '.jpg', photo, 'image/jpeg');
    }
    if (doc) {
      var ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' }[doc.type] || 'jpg';
      row.document_path = await upload('tuition-docs', uid, 'doc-' + Date.now() + '.' + ext, doc, doc.type);
    }
    if (old) {
      if (old.verification_status === 'rejected') row.verification_status = 'pending';
      mustChange(await sb().from('tutor_profiles').update(row).eq('id', old.id).select('id'));
      if (row.photo_path && old.photo_path) {
        try { await sb().storage.from('tutor-photos').remove([old.photo_path]); } catch (e) { /* পুরনো ছবি থেকে গেলে ক্ষতি নেই */ }
      }
    } else {
      row.user_id = uid;
      unwrap(await sb().from('tutor_profiles').insert(row).select('id'));
    }
    return myTutor(uid);
  }

  /* ---------- applications ---------- */
  async function myApplications(tutor) {
    if (!tutor) return [];
    if (await ready()) return unwrap(await sb().rpc('tn_my_applications')) || [];
    var rows = unwrap(await sb().from('tuition_applications').select('*,tuition_posts(id,title,salary,category,status,area)')
      .eq('tutor_profile_id', tutor.id).order('created_at', { ascending: false }));
    return (rows || []).map(function (a) { a.post = a.tuition_posts || {}; return a; });
  }
  async function receivedApplications(uid) {
    var rows;
    if (await ready()) {
      rows = unwrap(await sb().rpc('tn_received_applications')) || [];
    } else {
      var mine = await myPosts(uid);
      if (!mine.length) return [];
      var byId = {};
      mine.forEach(function (p) { byId[p.id] = p; });
      rows = unwrap(await sb().from('tuition_applications')
        .select('*,tutor_profiles(id,full_name,institution,experience,subjects,verification_status)')
        .in('tuition_post_id', Object.keys(byId)).order('created_at', { ascending: false })) || [];
      rows.forEach(function (a) {
        a.post = byId[a.tuition_post_id] || {};
        a.tutor = a.tutor_profiles || {};
        a.tutor.verified = a.tutor.verification_status === 'verified';
      });
    }
    rows.forEach(function (a) { withPhoto(a.tutor); });
    return rows;
  }
  async function apply(postId, tutorId, message) {
    var r = await sb().from('tuition_applications')
      .insert({ tuition_post_id: postId, tutor_profile_id: tutorId, message: message || '', status: 'pending' });
    if (!r.error) return;
    if (r.error.code !== '23505' && !/duplicate|unique/i.test(r.error.message || '')) throw r.error;
    var old = unwrap(await sb().from('tuition_applications').select('id,status')
      .eq('tuition_post_id', postId).eq('tutor_profile_id', tutorId).maybeSingle());
    if (!old || old.status !== 'withdrawn') throw new Error('আপনি এই পোস্টে আগেই আবেদন করেছেন');
    mustChange(await sb().from('tuition_applications').update({ status: 'pending', message: message || '' }).eq('id', old.id).select('id'));
  }
  async function setApplication(id, s) {
    return mustChange(await sb().from('tuition_applications').update({ status: s }).eq('id', id).select('id'));
  }

  /* ---------- saved ---------- */
  async function savedIds(uid) {
    var r = await sb().from('saved_tuition_posts').select('tuition_post_id').eq('user_id', uid);
    var map = {};
    (r.data || []).forEach(function (x) { map[x.tuition_post_id] = true; });
    return map;
  }
  async function setSaved(uid, postId, on) {
    var t = sb().from('saved_tuition_posts');
    var r = on ? await t.insert({ user_id: uid, tuition_post_id: postId })
      : await t.delete().eq('user_id', uid).eq('tuition_post_id', postId);
    if (r.error && !(on && r.error.code === '23505')) throw r.error;
  }
  async function savedPosts(uid) {
    var ids = Object.keys(await savedIds(uid));
    if (!ids.length) return [];
    var r = await selectPosts(function (cols) { return sb().from('tuition_posts').select(cols).in('id', ids).order('created_at', { ascending: false }); });
    return r.data || [];
  }

  /* ---------- stats / notifications / reports ---------- */
  async function stats() {
    if (await ready()) return unwrap(await sb().rpc('tn_stats'));
    var r = await Promise.all([
      sb().from('tuition_posts').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
      sb().from('tutor_profiles').select('id', { count: 'exact', head: true }).eq('verification_status', 'verified')
    ]);
    return { posts: r[0].count || 0, tutors: r[1].count || 0, applications: null, matches: null };
  }
  async function notifications(uid) {
    return unwrap(await sb().from('tuition_notifications').select('*').eq('user_id', uid)
      .order('created_at', { ascending: false }).limit(25)) || [];
  }
  async function markAllRead(uid) {
    unwrap(await sb().from('tuition_notifications').update({ is_read: true }).eq('user_id', uid).eq('is_read', false));
  }
  async function report(uid, type, id, reason, details) {
    unwrap(await sb().from('tuition_reports').insert({ reporter_id: uid, target_type: type, target_id: id, reason: reason, details: details || null }));
  }

  /* ---------- admin ---------- */
  async function adminData() {
    var r = await Promise.all([
      sb().from('tutor_profiles').select('*').order('created_at', { ascending: true }).limit(500),
      selectPosts(function (cols) { return sb().from('tuition_posts').select(cols).eq('status', 'pending').order('created_at', { ascending: true }).limit(100); }),
      sb().from('tuition_reports').select('*').eq('status', 'open').order('created_at', { ascending: true }).limit(100),
      stats()
    ]);
    return { tutors: (unwrap(r[0]) || []).map(withPhoto), posts: r[1].data || [], reports: unwrap(r[2]) || [], stats: r[3] };
  }
  async function updateTutor(id, patch) {
    return mustChange(await sb().from('tutor_profiles').update(patch).eq('id', id).select('id'));
  }
  async function updateReport(id, s) {
    return mustChange(await sb().from('tuition_reports').update({ status: s }).eq('id', id).select('id'));
  }
  async function documentUrl(t) {
    var path = t.document_path;
    var bucket = sb().storage.from('tuition-docs');
    if (!path) {
      /* আগের আপলোডে পথ সেভ হতো না — টিউটরের ফোল্ডার থেকে খুঁজি */
      var files = unwrap(await bucket.list(t.user_id));
      if (files && files.length) path = t.user_id + '/' + files[files.length - 1].name;
    }
    if (!path) throw new Error('কোনো ডকুমেন্ট পাওয়া যায়নি');
    return unwrap(await bucket.createSignedUrl(path, 300)).signedUrl;
  }

  return {
    ready: ready, posts: posts, post: post, myPosts: myPosts, applicantCounts: applicantCounts, savePost: savePost,
    setPostStatus: setPostStatus, deletePost: deletePost, contact: contact,
    tutors: tutors, myTutor: myTutor, saveTutor: saveTutor,
    myApplications: myApplications, receivedApplications: receivedApplications, apply: apply, setApplication: setApplication,
    savedIds: savedIds, setSaved: setSaved, savedPosts: savedPosts,
    stats: stats, notifications: notifications, markAllRead: markAllRead, report: report,
    adminData: adminData, updateTutor: updateTutor, updateReport: updateReport, documentUrl: documentUrl
  };
})();
