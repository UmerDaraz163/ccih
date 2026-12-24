/* CCIH admin dashboard — vanilla JS, talks to ../api/admin.php */
(function () {
  'use strict';

  const API = '../api/admin.php';
  const state = { csrf: '', username: '', doctors: [], jobs: [], gallery: [], images: [], imageSlots: [], tab: 'doctors', editing: null };
  const TABS = ['doctors', 'jobs', 'gallery', 'images', 'settings'];

  const $ = (sel, root = document) => root.querySelector(sel);

  // Build DOM safely (never innerHTML with data).
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  // ── API ────────────────────────────────────────────────────────────────
  async function api(action, { body, form, method, query } = {}) {
    const opts = { method: method || (body || form ? 'POST' : 'GET'), credentials: 'same-origin', headers: {} };
    if (state.csrf) opts.headers['X-CSRF-Token'] = state.csrf;
    if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    if (form) opts.body = form;
    let res, data;
    try {
      const qs = new URLSearchParams({ action, ...(query || {}) });
      res = await fetch(`${API}?${qs}`, opts);
      data = await res.json();
    } catch (e) {
      throw new Error(res && res.status === 413 ? 'File is too large for the server' : 'Could not reach the server. Is PHP enabled for this site?');
    }
    if (res.status === 401 && action !== 'login') { showLogin('Your session expired. Please sign in again.'); throw new Error('Not logged in'); }
    if (!data.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  let toastTimer;
  function toast(msg, isError) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (isError ? ' toast--error' : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, isError ? 5000 : 2500);
  }

  // ── Auth ───────────────────────────────────────────────────────────────
  function showLogin(message) {
    state.csrf = '';
    $('#app-view').hidden = true;
    $('#drawer').hidden = true;
    $('#login-view').hidden = false;
    const err = $('#login-error');
    err.textContent = message || '';
    err.hidden = !message;
    $('#login-form [name=username]').focus();
  }

  async function enterApp(session) {
    state.csrf = session.csrf;
    state.username = session.username;
    $('#login-view').hidden = true;
    $('#app-view').hidden = false;
    $('#settings-username').value = session.username;
    const data = await api('list');
    state.doctors = data.doctors;
    state.jobs = data.jobs;
    state.gallery = data.gallery || [];
    state.images = data.images || [];
    state.imageSlots = data.imageSlots || [];
    const fromHash = location.hash.slice(1);
    switchTab(TABS.includes(fromHash) ? fromHash : 'doctors');
  }

  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const btn = f.querySelector('button');
    btn.disabled = true;
    try {
      const s = await api('login', { body: { username: f.username.value, password: f.password.value } });
      f.reset();
      await enterApp(s);
    } catch (err) {
      $('#login-error').textContent = err.message;
      $('#login-error').hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  $('#logout-btn').addEventListener('click', async () => {
    try { await api('logout', { method: 'POST' }); } catch { /* ignore */ }
    showLogin();
  });

  // ── Tabs ───────────────────────────────────────────────────────────────
  function switchTab(tab) {
    state.tab = tab;
    history.replaceState(null, '', '#' + tab);
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === tab));
    TABS.forEach((t) => { $('#tab-' + t).hidden = t !== tab; });
    if (tab === 'doctors') renderDoctors();
    if (tab === 'jobs') renderJobs();
    if (tab === 'gallery') renderGallery();
    if (tab === 'images') renderImages();
  }
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  // ── Image upload (shrinks big photos in the browser first) ───────────
  async function shrinkImage(file, maxDim) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file; // keep GIFs etc. as-is
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size < 600 * 1024) return file;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch {
      return file;
    }
  }

  async function uploadImage(file, kind, opts = {}) {
    const small = opts.noShrink ? file : await shrinkImage(file, kind === 'doctors' ? 900 : 1920);
    const fd = new FormData();
    fd.append('photo', small);
    const r = await api('upload', { form: fd, query: { kind } });
    return r.url;
  }

  async function moveItem(collection, index, dir, render) {
    const ids = state[collection].map((x) => x.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + dir, 0, moved);
    try {
      const r = await api('reorder', { body: { collection, ids } });
      state[collection] = r[collection];
      render();
    } catch (err) { toast(err.message, true); }
  }

  // ── Doctors ────────────────────────────────────────────────────────────
  const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b));

  function thumb(photo, fallback) {
    if (!photo) return h('div', { class: 'row__thumb' }, fallback);
    const img = h('img', { class: 'row__thumb', src: photo, alt: '', loading: 'lazy' });
    img.addEventListener('error', () => img.replaceWith(h('div', { class: 'row__thumb' }, fallback)));
    return img;
  }

  function renderDoctors() {
    const q = $('#doctor-search').value.trim().toLowerCase();
    const branch = $('#doctor-branch-filter').value;

    const sel = $('#doctor-branch-filter');
    const branches = uniq(state.doctors.map((d) => d.branch));
    sel.replaceChildren(h('option', { value: '' }, 'All branches'), ...branches.map((b) => h('option', { value: b }, b)));
    sel.value = branches.includes(branch) ? branch : '';

    const list = state.doctors.filter((d) => {
      if (sel.value && d.branch !== sel.value) return false;
      if (!q) return true;
      return [d.name, d.spec, d.branch].some((v) => String(v || '').toLowerCase().includes(q));
    });
    $('#doctor-count').textContent = list.length === state.doctors.length ? `(${list.length})` : `(${list.length} of ${state.doctors.length})`;

    const box = $('#doctor-list');
    if (!list.length) { box.replaceChildren(h('div', { class: 'empty' }, state.doctors.length ? 'No doctors match your search.' : 'No doctors yet.')); return; }
    box.replaceChildren(...list.map((d) => h('div', { class: 'row' },
      thumb(d.photo, '👨‍⚕️'),
      h('div', { class: 'row__main' },
        h('div', { class: 'row__title' }, d.name, d.featured ? h('span', { class: 'badge' }, 'Featured') : null, !d.photo ? h('span', { class: 'badge badge--muted' }, 'No photo') : null),
        h('div', { class: 'row__meta' }, [d.spec, d.branch].filter(Boolean).join(' · ') || '—'),
      ),
      h('div', { class: 'row__side' }, d.fee ? `Fee ${d.fee}` : ''),
      h('div', { class: 'row__actions' },
        h('button', { class: 'btn btn--sm', onclick: () => openDoctor(d) }, 'Edit'),
        h('button', { class: 'btn btn--sm btn--danger', onclick: () => removeItem('doctors', d.id, d.name) }, 'Delete'),
      ),
    )));
  }
  $('#doctor-search').addEventListener('input', renderDoctors);
  $('#doctor-branch-filter').addEventListener('change', renderDoctors);
  $('#add-doctor').addEventListener('click', () => openDoctor(null));

  function datalist(id, values) {
    return h('datalist', { id }, values.map((v) => h('option', { value: v })));
  }

  function openDoctor(doc) {
    const d = doc || { name: '', spec: '', branch: '', opdDays: '', time: '', fee: '', photo: null, featured: false, bio: '', certification: '' };
    let photo = d.photo || null;

    const preview = h('div', { class: 'photo-field__preview' });
    const removeBtn = h('button', { type: 'button', class: 'btn btn--sm btn--danger' }, 'Remove photo');
    const fileInput = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', hidden: true });
    const uploadBtn = h('button', { type: 'button', class: 'btn btn--sm' }, 'Upload photo');
    function paintPhoto() {
      preview.replaceChildren(photo ? h('img', { src: photo, alt: '' }) : '👨‍⚕️');
      removeBtn.hidden = !photo;
      uploadBtn.textContent = photo ? 'Replace photo' : 'Upload photo';
    }
    uploadBtn.addEventListener('click', () => fileInput.click());
    removeBtn.addEventListener('click', () => { photo = null; paintPhoto(); });
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      if (!file) return;
      uploadBtn.disabled = true;
      uploadBtn.textContent = 'Uploading…';
      try {
        photo = await uploadImage(file, 'doctors');
        toast('Photo uploaded. Click Save to apply it.');
      } catch (err) {
        toast(err.message, true);
      } finally {
        uploadBtn.disabled = false;
        fileInput.value = '';
        paintPhoto();
      }
    });
    paintPhoto();

    const field = (label, name, extra = {}) => h('label', null, label, h('input', { name, value: d[name] || '', ...extra }));

    openEditor({
      title: doc ? `Edit ${d.name}` : 'Add doctor',
      collection: 'doctors',
      body: [
        h('div', { class: 'photo-field' }, preview, h('div', { class: 'photo-field__actions' }, uploadBtn, removeBtn, fileInput,
          h('span', { class: 'hint' }, 'JPG, PNG or WEBP, under 5 MB. A square photo looks best.'))),
        field('Full name *', 'name', { required: true, placeholder: 'e.g. DR. AHMED KHAN' }),
        h('div', { class: 'grid-2' },
          field('Specialty', 'spec', { list: 'dl-spec', placeholder: 'e.g. CARDIOLOGIST' }),
          field('Branch', 'branch', { list: 'dl-branch', placeholder: 'e.g. CCIH Islamabad' })),
        h('div', { class: 'grid-2' },
          field('OPD days', 'opdDays', { list: 'dl-days', placeholder: 'e.g. MONDAY TO SATURDAY' }),
          field('Timing', 'time', { placeholder: 'e.g. 05.00 PM TO 08.00 PM' })),
        h('div', { class: 'grid-2' },
          field('Consultation fee', 'fee', { placeholder: 'e.g. 2500/-' }),
          h('label', { class: 'check', style: 'align-self:end;height:36px' }, h('input', { type: 'checkbox', name: 'featured', checked: !!d.featured }), 'Featured (shown first)')),
        h('label', null, 'Biography', h('textarea', { name: 'bio', rows: 6 }, d.bio || '')),
        h('label', null, 'Qualifications / certification', h('textarea', { name: 'certification', rows: 3 }, d.certification || '')),
        datalist('dl-spec', uniq(state.doctors.map((x) => x.spec))),
        datalist('dl-branch', uniq(state.doctors.map((x) => x.branch))),
        datalist('dl-days', uniq(state.doctors.map((x) => x.opdDays))),
      ],
      collect(f) {
        return {
          id: doc ? doc.id : null,
          name: f.name.value, spec: f.spec.value, branch: f.branch.value,
          opdDays: f.opdDays.value, time: f.time.value, fee: f.fee.value,
          featured: f.featured.checked, bio: f.bio.value, certification: f.certification.value,
          photo,
        };
      },
      validate: (item) => (item.name.trim() ? '' : 'Name is required.'),
    });
  }

  // ── Jobs ───────────────────────────────────────────────────────────────
  function renderJobs() {
    $('#job-count').textContent = `(${state.jobs.length})`;
    const box = $('#job-list');
    if (!state.jobs.length) { box.replaceChildren(h('div', { class: 'empty' }, 'No job listings.')); return; }
    box.replaceChildren(...state.jobs.map((j, i) => h('div', { class: 'row' },
      h('div', { class: 'row__actions' },
        h('button', { class: 'icon-btn', title: 'Move up', 'aria-label': 'Move up', disabled: i === 0, onclick: () => moveJob(i, -1) }, '↑'),
        h('button', { class: 'icon-btn', title: 'Move down', 'aria-label': 'Move down', disabled: i === state.jobs.length - 1, onclick: () => moveJob(i, 1) }, '↓'),
      ),
      h('div', { class: 'row__main' },
        h('div', { class: 'row__title' }, j.title),
        h('div', { class: 'row__meta' }, [j.department, j.location, j.type].filter(Boolean).join(' · ')),
      ),
      h('div', { class: 'row__actions' },
        h('button', { class: 'btn btn--sm', onclick: () => openJob(j) }, 'Edit'),
        h('button', { class: 'btn btn--sm btn--danger', onclick: () => removeItem('jobs', j.id, j.title) }, 'Delete'),
      ),
    )));
  }
  $('#add-job').addEventListener('click', () => openJob(null));

  const moveJob = (index, dir) => moveItem('jobs', index, dir, renderJobs);

  function openJob(job) {
    const j = job || { title: '', location: 'Islamabad', department: '', type: 'Full-Time', overview: '', responsibilities: [], education: [], skills: [], traits: [], kpis: [], eligibilityCriteria: { educationKeywords: [] } };
    const ec = j.eligibilityCriteria || {};
    const text = (label, name, value, extra = {}) => h('label', null, label, h('input', { name, value: value || '', ...extra }));
    const lines = (label, name, rows = 5) => h('label', null,
      h('span', null, label, ' ', h('span', { class: 'hint' }, '— one item per line')),
      h('textarea', { name, rows }, (j[name] || []).join('\n')));
    const num = (label, name) => h('label', null, label, h('input', { name, type: 'number', min: 0, max: 200, value: ec[name] ?? '' }));

    openEditor({
      title: job ? `Edit ${j.title}` : 'Add job',
      collection: 'jobs',
      body: [
        text('Job title *', 'title', j.title, { required: true }),
        h('div', { class: 'grid-2' },
          text('Department', 'department', j.department, { list: 'dl-dept' }),
          text('Location', 'location', j.location, { list: 'dl-loc' })),
        h('div', { class: 'grid-2' },
          h('label', null, 'Type', h('select', { name: 'type' },
            uniq(['Full-Time', 'Part-Time', 'Contract', 'Internship', j.type].concat(state.jobs.map((x) => x.type)))
              .map((t) => h('option', { value: t }, t)))),
          h('div')),
        h('label', null, 'Overview', h('textarea', { name: 'overview', rows: 5 }, j.overview || '')),
        lines('Key responsibilities', 'responsibilities', 6),
        lines('Education & experience', 'education'),
        lines('Skills (optional)', 'skills', 4),
        lines('Personal traits (optional)', 'traits', 3),
        lines('KPIs', 'kpis', 4),
        h('div', { class: 'section-label' }, 'Automatic eligibility check on the application form'),
        h('div', { class: 'grid-4' },
          num('Min. experience (yrs)', 'minYearsExperience'),
          num('Max. experience (yrs)', 'maxYearsExperience'),
          num('Min. age', 'minAge'),
          num('Max. age', 'maxAge')),
        h('label', null,
          h('span', null, 'Required education keywords ', h('span', { class: 'hint' }, '— comma separated; applicant must match at least one. Leave empty to skip.')),
          h('input', { name: 'educationKeywords', value: (ec.educationKeywords || []).join(', ') })),
        datalist('dl-dept', uniq(state.jobs.map((x) => x.department))),
        datalist('dl-loc', uniq(state.jobs.map((x) => x.location))),
      ],
      collect(f) {
        return {
          id: job ? job.id : '',
          title: f.title.value, department: f.department.value, location: f.location.value, type: f.type.value,
          overview: f.overview.value,
          responsibilities: f.responsibilities.value, education: f.education.value,
          skills: f.skills.value, traits: f.traits.value, kpis: f.kpis.value,
          eligibilityCriteria: {
            minYearsExperience: f.minYearsExperience.value, maxYearsExperience: f.maxYearsExperience.value,
            minAge: f.minAge.value, maxAge: f.maxAge.value,
            educationKeywords: f.educationKeywords.value,
          },
        };
      },
      validate: (item) => (item.title.trim() ? '' : 'Job title is required.'),
    });
  }

  // ── Gallery ────────────────────────────────────────────────────────────
  const freshIds = new Set(); // photos added in this session → "NEW" badge
  let movedId = null;

  function renderGallery() {
    const list = state.gallery;
    $('#gallery-count').textContent = `(${list.length})`;
    const grid = $('#gallery-grid');
    if (!list.length) {
      grid.replaceChildren(h('div', { class: 'gallery-empty' }, 'No photos yet — the Hospital Tour page will say "Photos coming soon". Click "+ Add photos" or drop images here.'));
      return;
    }
    grid.replaceChildren(...list.map((p, i) => {
      const caption = h('input', { value: p.alt || '', placeholder: 'No caption', maxlength: 150, 'aria-label': `Caption for photo ${i + 1}` });
      const saveCaption = async () => {
        const alt = caption.value.trim();
        if (alt === (p.alt || '')) return;
        try {
          const r = await api('save', { body: { collection: 'gallery', item: { id: p.id, src: p.src, alt } } });
          state.gallery = r.gallery;
          p.alt = alt;
          toast(`Caption of photo #${i + 1} saved.`);
        } catch (err) { toast(err.message, true); }
      };
      caption.addEventListener('change', saveCaption);
      caption.addEventListener('keydown', (e) => { if (e.key === 'Enter') caption.blur(); });
      const move = (dir) => { movedId = p.id; moveItem('gallery', i, dir, renderGallery); };
      const isNew = freshIds.has(p.id);
      return h('div', { class: 'gcard' + (isNew ? ' is-new' : '') + (movedId === p.id ? ' is-moved' : ''), 'data-id': p.id },
        h('a', { class: 'gcard__img', href: p.src, target: '_blank', rel: 'noopener', title: 'Open full size' },
          h('img', { src: p.src, alt: p.alt || '', loading: 'lazy' }),
          h('span', { class: 'gcard__num', title: `Position ${i + 1} on the page` }, String(i + 1)),
          isNew ? h('span', { class: 'gcard__new' }, 'NEW') : null),
        h('div', { class: 'gcard__body' },
          h('label', null, h('span', { class: 'gcard__label' }, 'Caption under photo'), caption),
          h('div', { class: 'gcard__pos' }, `Position ${i + 1} of ${list.length} on the page`),
          h('div', { class: 'gcard__bar' },
            h('button', { class: 'btn btn--sm', title: 'Move one place earlier', disabled: i === 0, onclick: () => move(-1) }, '◀ Earlier'),
            h('button', { class: 'btn btn--sm', title: 'Move one place later', disabled: i === list.length - 1, onclick: () => move(1) }, 'Later ▶'),
            h('span', { class: 'spacer' }),
            h('button', { class: 'btn btn--sm btn--danger', onclick: () => removeItem('gallery', p.id, p.alt || `photo #${i + 1}`) }, 'Delete'),
          ),
        ),
      );
    }));
    movedId = null;
  }

  async function addGalleryPhotos(files) {
    const images = [...files].filter((f) => f.type.startsWith('image/'));
    if (!images.length) { toast('Please choose image files (JPG, PNG, WEBP or GIF).', true); return; }
    const btn = $('#add-photos');
    const progress = $('#gallery-progress');
    btn.disabled = true;
    progress.hidden = false;
    const firstPos = state.gallery.length + 1;
    let added = 0;
    let firstNewId = null;
    const failed = [];
    for (const [n, file] of images.entries()) {
      progress.textContent = `Uploading ${n + 1} of ${images.length}…`;
      try {
        const src = await uploadImage(file, 'gallery');
        const alt = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
        const r = await api('save', { body: { collection: 'gallery', item: { src, alt: /^(img|image|dsc|photo|whatsapp|screenshot|pxl)\b|^\d/i.test(alt) ? '' : alt } } });
        state.gallery = r.gallery;
        freshIds.add(r.item.id);
        if (firstNewId === null) firstNewId = r.item.id;
        added++;
        renderGallery();
      } catch (err) {
        failed.push(`${file.name}: ${err.message}`);
      }
    }
    btn.disabled = false;
    progress.hidden = true;
    if (firstNewId !== null) {
      const card = document.querySelector(`.gcard[data-id="${firstNewId}"]`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const where = added === 1 ? `at position ${firstPos}` : `at positions ${firstPos}–${firstPos + added - 1}`;
    if (failed.length) toast(`${added} added ${where}, ${failed.length} failed — ${failed[0]}`, true);
    else toast(`${added} photo${added === 1 ? '' : 's'} added ${where} (marked NEW) — live on the website now.`);
  }

  $('#add-photos').addEventListener('click', () => $('#gallery-files').click());
  $('#gallery-files').addEventListener('change', (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) addGalleryPhotos(files);
  });
  const grid = $('#gallery-grid');
  grid.addEventListener('dragover', (e) => { e.preventDefault(); grid.classList.add('is-dragover'); });
  grid.addEventListener('dragleave', (e) => { if (!grid.contains(e.relatedTarget)) grid.classList.remove('is-dragover'); });
  grid.addEventListener('drop', (e) => {
    e.preventDefault();
    grid.classList.remove('is-dragover');
    if (e.dataTransfer.files.length && !$('#add-photos').disabled) addGalleryPhotos(e.dataTransfer.files);
  });

  // ── Site images ────────────────────────────────────────────────────────
  function renderImages() {
    const q = $('#images-search').value.trim().toLowerCase();
    const filter = $('#images-filter').value;
    const replaced = Object.fromEntries(state.images.map((x) => [x.id, x.src]));
    const slots = state.imageSlots.filter((s) => {
      if (filter === 'changed' && !replaced[s.key]) return false;
      if (filter === 'original' && replaced[s.key]) return false;
      return !q || [s.label, s.usedOn, s.group].some((v) => String(v || '').toLowerCase().includes(q));
    });
    const nChanged = state.imageSlots.filter((s) => replaced[s.key]).length;
    $('#images-count').textContent = `(${state.imageSlots.length} pictures · ${nChanged} replaced)`;

    const box = $('#images-groups');
    if (!state.imageSlots.length) { box.replaceChildren(h('div', { class: 'empty list' }, 'Image list not found. Re-upload the latest build.')); return; }
    if (!slots.length) { box.replaceChildren(h('div', { class: 'empty list' }, 'No pictures match.')); return; }

    const groups = [];
    for (const s of slots) {
      let g = groups.find((x) => x.name === s.group);
      if (!g) groups.push((g = { name: s.group, page: s.page, items: [] }));
      g.items.push(s);
    }
    box.replaceChildren(...groups.map((g) => h('section', { class: 'igroup' },
      h('div', { class: 'igroup__head' },
        h('h3', null, g.name, ' ', h('span', { class: 'count' }, `(${g.items.length})`)),
        g.page ? h('a', { class: 'btn btn--sm', href: `../#${g.page}`, target: '_blank', rel: 'noopener' }, g.name === 'Whole site' ? 'Open website ↗' : 'Open this page ↗') : null),
      h('div', { class: 'igrid' }, g.items.map((s) => imageCard(s, replaced[s.key]))),
    )));
  }

  function imageCard(slot, replacedSrc) {
    const current = replacedSrc || slot.default;
    const isLogo = slot.key === 'logo';
    const file = h('input', { type: 'file', accept: isLogo ? 'image/png,image/webp,image/jpeg,image/gif' : 'image/jpeg,image/png,image/webp,image/gif', hidden: true });
    const imgBox = h('a', { class: 'icard__img' + (isLogo ? ' icard__img--contain' : ''), href: current, target: '_blank', rel: 'noopener', title: 'Open full size' },
      h('img', { src: current, alt: '', loading: 'lazy' }),
      h('span', { class: 'icard__badge' + (replacedSrc ? ' icard__badge--changed' : '') }, replacedSrc ? 'Replaced' : 'Original'));
    const replaceBtn = h('button', { class: 'btn btn--sm btn--primary', onclick: () => file.click() }, 'Replace');
    file.addEventListener('change', async () => {
      const f = file.files[0];
      file.value = '';
      if (!f) return;
      replaceBtn.disabled = true;
      imgBox.append(h('div', { class: 'icard__busy' }, 'Uploading…'));
      try {
        const src = await uploadImage(f, 'site', { noShrink: isLogo });
        const r = await api('save', { body: { collection: 'images', item: { id: slot.key, src } } });
        state.images = r.images;
        renderImages();
        toast(`"${slot.label}" replaced — live on the website now.`);
      } catch (err) {
        toast(err.message, true);
        renderImages();
      }
    });
    const resetBtn = replacedSrc ? h('button', {
      class: 'btn btn--sm',
      onclick: async () => {
        if (!confirm(`Put the original picture back for "${slot.label}"?`)) return;
        try {
          const r = await api('delete', { body: { collection: 'images', id: slot.key } });
          state.images = r.images;
          renderImages();
          toast('Original picture restored.');
        } catch (err) { toast(err.message, true); }
      },
    }, 'Reset to original') : null;

    return h('div', { class: 'icard' + (replacedSrc ? ' is-changed' : '') },
      imgBox,
      h('div', { class: 'icard__body' },
        h('div', { class: 'icard__label' }, slot.label),
        h('div', { class: 'icard__where' }, '📍 ', slot.usedOn),
        slot.hint ? h('div', { class: 'icard__hint' }, 'Best: ', slot.hint) : null),
      h('div', { class: 'icard__bar' }, replaceBtn, resetBtn, file),
    );
  }
  $('#images-search').addEventListener('input', renderImages);
  $('#images-filter').addEventListener('change', renderImages);

  // ── Shared editor drawer ───────────────────────────────────────────────
  let dirty = false;
  function openEditor(cfg) {
    state.editing = cfg;
    dirty = false;
    $('#editor-title').textContent = cfg.title;
    $('#editor-body').replaceChildren(...cfg.body);
    $('#editor-error').hidden = true;
    $('#drawer').hidden = false;
    const first = $('#editor-body input:not([type=file]):not([type=checkbox])');
    if (first) first.focus();
  }
  function closeEditor(force) {
    if (!force && dirty && !confirm('Discard unsaved changes?')) return;
    $('#drawer').hidden = true;
    state.editing = null;
  }
  $('#editor').addEventListener('input', () => { dirty = true; });
  document.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', () => closeEditor()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#drawer').hidden) closeEditor(); });

  $('#editor').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cfg = state.editing;
    if (!cfg) return;
    const item = cfg.collect(e.currentTarget.elements);
    const problem = cfg.validate(item);
    const err = $('#editor-error');
    if (problem) { err.textContent = problem; err.hidden = false; return; }
    const btn = $('#editor-save');
    btn.disabled = true;
    try {
      const r = await api('save', { body: { collection: cfg.collection, item } });
      state[cfg.collection] = r[cfg.collection];
      closeEditor(true);
      cfg.collection === 'doctors' ? renderDoctors() : renderJobs();
      toast('Saved — live on the website now.');
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  async function removeItem(collection, id, label) {
    if (!confirm(`Delete "${label}"? This removes it from the website.`)) return;
    try {
      const r = await api('delete', { body: { collection, id } });
      state[collection] = r[collection];
      ({ doctors: renderDoctors, jobs: renderJobs, gallery: renderGallery, images: renderImages })[collection]();
      toast('Deleted.');
    } catch (err) { toast(err.message, true); }
  }

  // ── Settings ───────────────────────────────────────────────────────────
  $('#password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    if (f.new.value !== f.confirm.value) { toast('New passwords do not match', true); return; }
    try {
      const r = await api('password', { body: { username: f.username.value, current: f.current.value, new: f.new.value } });
      f.current.value = f.new.value = f.confirm.value = '';
      f.username.value = r.username;
      toast('Login updated.');
    } catch (err) { toast(err.message, true); }
  });

  function download(name, data) {
    const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }
  $('#download-doctors').addEventListener('click', () => download('doctors.json', state.doctors));
  $('#download-jobs').addEventListener('click', () => download('jobs.json', state.jobs));
  $('#download-gallery').addEventListener('click', () => download('gallery.json', state.gallery));
  $('#download-images').addEventListener('click', () => download('images.json', state.images));

  // ── Boot ───────────────────────────────────────────────────────────────
  api('me')
    .then((s) => {
      if (s.loggedIn) return enterApp(s);
      showLogin();
      if (s.localDev) {
        $('#local-hint').hidden = false;
        $('#login-form [name=username]').value = 'admin';
        $('#login-form [name=password]').value = 'admin123';
      }
    })
    .catch((err) => showLogin(err.message));
})();
