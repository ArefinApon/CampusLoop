/* ==========================================================================
   CampusLoop UI
   Hash routes: #home  #login  #browse  #listing-<id>  #post  #messages[-<id>]  #profile[-<id>]
   ========================================================================== */
(function () {
  'use strict';

  const S = window.Store;
  const app = document.getElementById('app');
  const toasts = document.getElementById('toasts');
  let me = null;

  /* ---------------------------------------------------------------- helpers */
  const $ = (sel, root = document) => root.querySelector(sel);
  let wantJoin = false;
  let pendingHash = '';
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '৳' + Number(n).toLocaleString('en-IN');
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const TYPE_LABEL = { 'Sell': 'For sale', 'Lend': 'To lend', 'Borrow Request': 'Wanted' };
  const typeClass = (t) => t === 'Borrow Request' ? 't-Borrow' : 't-' + t;
  const firstName = (u) => u.full_name.split(' ')[0];

  function timeAgo(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    const d = Math.floor(s / 86400);
    return d === 1 ? 'yesterday' : d + ' days ago';
  }
  function fmtDate(str) {
    const d = str.length <= 10 ? new Date(str + 'T00:00:00') : new Date(str);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const fmtTime = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const dayKey = (iso) => new Date(iso).toDateString();
  function dayLabel(iso) {
    const d = new Date(iso), t = new Date();
    if (d.toDateString() === t.toDateString()) return 'Today';
    t.setDate(t.getDate() - 1);
    if (d.toDateString() === t.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  function toast(msg) {
    while (toasts.children.length >= 2) toasts.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    toasts.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'
  };
  const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
  const LOGO = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M25 10.5A10 10 0 1 0 25 21.5"/><circle cx="25.5" cy="16" r="2.6" fill="currentColor" stroke="none"/></svg>';

  function avatar(u, cls = '') {
    const initials = u.full_name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    return `<span class="avatar ${cls}" aria-hidden="true">${esc(initials)}</span>`;
  }

  /* Placeholder pictures for listings that have no uploaded photo (one per category). */
  const ART_BG = { 1: ['#EEF3F0', '#DCE6E0'], 2: ['#EEF3F0', '#DCE6E0'], 3: ['#EEF3F0', '#DCE6E0'], 4: ['#EEF3F0', '#DCE6E0'], 5: ['#EEF3F0', '#DCE6E0'], 6: ['#EEF3F0', '#DCE6E0'] };
  const ART_FG = {
    1: '<rect x="-92" y="36" width="184" height="34" rx="5" fill="#fff" stroke="#14221C" stroke-width="4"/><rect x="-78" y="-2" width="164" height="34" rx="5" fill="#0D6B51" stroke="#14221C" stroke-width="4"/><rect x="-86" y="-40" width="150" height="34" rx="5" fill="#fff" stroke="#14221C" stroke-width="4"/><path d="M-60 -23h70M-50 15h60M-70 53h80" stroke="#14221C" stroke-width="4" stroke-linecap="round" opacity=".5"/>',
    2: '<path d="M-48 -78L-20 -88 0 -56 20 -88 48 -78 82 -34 56 -10 46 -30V84H-46V-30L-56 -10-82 -34Z" fill="#fff" stroke="#14221C" stroke-width="4" stroke-linejoin="round"/><path d="M-20 -88L0 -40 20 -88M0 -40V84" stroke="#14221C" stroke-width="4" fill="none"/><rect x="14" y="20" width="26" height="26" rx="3" fill="none" stroke="#14221C" stroke-width="4"/><rect x="-40" y="20" width="26" height="26" rx="3" fill="none" stroke="#14221C" stroke-width="4"/>',
    3: '<g transform="rotate(-35)"><rect x="-100" y="-14" width="160" height="28" rx="3" fill="#BFE3D4" stroke="#14221C" stroke-width="4"/><path d="M60 -14L100 0 60 14Z" fill="#fff" stroke="#14221C" stroke-width="4" stroke-linejoin="round"/><rect x="-100" y="-14" width="26" height="28" fill="#fff" stroke="#14221C" stroke-width="4"/></g><g transform="rotate(35)"><rect x="-96" y="-18" width="192" height="36" rx="4" fill="#fff" stroke="#14221C" stroke-width="4"/><path d="M-70 -18v14M-50 -18v22M-30 -18v14M-10 -18v22M10 -18v14M30 -18v22M50 -18v14M70 -18v22" stroke="#14221C" stroke-width="3"/></g>',
    4: '<rect x="-62" y="-90" width="124" height="176" rx="14" fill="#fff" stroke="#14221C" stroke-width="4"/><rect x="-44" y="-72" width="88" height="40" rx="6" fill="#0D6B51" stroke="#14221C" stroke-width="4"/><g fill="#14221C" opacity=".75"><circle cx="-30" cy="-6" r="7"/><circle cx="0" cy="-6" r="7"/><circle cx="30" cy="-6" r="7"/><circle cx="-30" cy="26" r="7"/><circle cx="0" cy="26" r="7"/><circle cx="30" cy="26" r="7"/><circle cx="-30" cy="58" r="7"/><circle cx="0" cy="58" r="7"/><circle cx="30" cy="58" r="7" fill="#0D6B51"/></g>',
    5: '<rect x="-110" y="-62" width="220" height="124" rx="10" fill="#0D6B51" stroke="#14221C" stroke-width="4"/><rect x="-26" y="-30" width="56" height="56" rx="6" fill="#14221C"/><g stroke="#14221C" stroke-width="5" stroke-linecap="round"><path d="M-14 -40v-14M2 -40v-14M18 -40v-14M-14 36v14M2 36v14M18 36v14"/></g><circle cx="-78" cy="-34" r="8" fill="#BFE3D4" stroke="#14221C" stroke-width="3"/><circle cx="-78" cy="-8" r="8" fill="#fff" stroke="#14221C" stroke-width="3"/><circle cx="-78" cy="18" r="8" fill="#0D6B51" stroke="#14221C" stroke-width="3"/><path d="M60 -30h36M60 -10h36M60 10h36" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
    6: '<path d="M-90 -30L0 -76 90 -30V50L0 96-90 50Z" fill="#fff" stroke="#14221C" stroke-width="4" stroke-linejoin="round"/><path d="M-90 -30L0 16 90 -30M0 16V96" fill="none" stroke="#14221C" stroke-width="4"/><path d="M-44 -54L46 -8" stroke="#14221C" stroke-width="4" opacity=".4"/>'
  };
  const artCache = {};
  function art(catId) {
    const id = ART_BG[catId] ? catId : 6;
    if (artCache[id]) return artCache[id];
    const [a, b] = ART_BG[id];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><g transform="translate(200 150)">${ART_FG[id]}</g><text x="388" y="290" font-family="sans-serif" font-size="11" text-anchor="end" fill="#14221C" opacity=".4">sample picture</text></svg>`;
    return (artCache[id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  }
  const photoOf = (l) => (l.photo_url && l.photo_url.startsWith('data:image/')) ? l.photo_url : art(l.category_id);

  const discount = (l) => {
    if (l.post_type !== 'Sell' || !l.market_price || l.asked_price == null || l.asked_price >= l.market_price) return null;
    const save = l.market_price - l.asked_price;
    return { save, pct: Math.round(save / l.market_price * 100) };
  };

  function priceHTML(l) {
    if (l.post_type === 'Sell') {
      if (!l.asked_price) return `<div class="price"><span class="now">Free</span>${l.market_price ? `<span class="was"><span class="sr">Market price </span>${money(l.market_price)}</span>` : ''}</div>`;
      const d = discount(l);
      return `<div class="price"><span class="now">${money(l.asked_price)}</span>${l.market_price ? `<span class="was"><span class="sr">Market price </span>${money(l.market_price)}</span>` : ''}${d ? `<span class="badge off">−${d.pct}%</span>` : ''}</div>`;
    }
    if (l.post_type === 'Lend') {
      return `<div class="price"><span class="now">${l.asked_price ? money(l.asked_price) : 'Free'}</span><span class="tag">${l.asked_price ? 'fee · ' : 'to borrow · '}${plural(l.borrow_period_days, 'day')}</span></div>`;
    }
    return `<div class="price"><span class="now" style="font-size:1rem">${l.asked_price ? 'Offers ' + money(l.asked_price) : 'Wants to borrow'}</span><span class="tag">${plural(l.borrow_period_days, 'day')}</span></div>`;
  }

  function cardHTML(l) {
    const owner = S.user(l.owner_id), cat = S.category(l.category_id);
    return `<a class="card ${l.availability_status === 'Unavailable' ? 'dim' : ''}" href="#listing-${l.listing_id}">
      <div class="thumb"><img src="${photoOf(l)}" alt="" loading="lazy">
        <span class="badge ${typeClass(l.post_type)}">${TYPE_LABEL[l.post_type]}</span>
        ${l.availability_status !== 'Available' ? `<span class="pill s-${l.availability_status}">${l.availability_status}</span>` : ''}
      </div>
      <div class="card-body"><h3>${esc(l.title)}</h3>
        <p class="meta">${esc(cat ? cat.category_name : 'Other')} · ${esc(owner ? firstName(owner) : 'Unknown')} · ${timeAgo(l.posted_date)}</p>
        ${priceHTML(l)}</div></a>`;
  }

  /* ---------------------------------------------------------------- theme */
  function currentTheme() {
    const t = document.documentElement.getAttribute('data-theme');
    if (t) return t;
    return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function initTheme() {
    try { const t = localStorage.getItem('campusloop.theme'); if (t) document.documentElement.setAttribute('data-theme', t); } catch (e) { /* ignore */ }
  }
  function toggleTheme() {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('campusloop.theme', next); } catch (e) { /* ignore */ }
    const b = $('[data-action="theme"]');
    if (b) b.innerHTML = ico(next === 'dark' ? 'sun' : 'moon');
  }

  /* ---------------------------------------------------------------- shell */
  function shell(active, html) {
    const unread = S.unreadCount(me.user_id);
    app.innerHTML = `
      <header class="top"><div class="wrap top-in">
        <a class="brand" href="#home" aria-label="CampusLoop home">${LOGO}<span>CampusLoop</span></a>
        <nav class="nav" aria-label="Main">
          <a href="#home" class="${active === 'home' ? 'on' : ''}" ${active === 'home' ? 'aria-current="page"' : ''}>${ico('home')}<span>Home</span></a>
          <a href="#browse" class="${active === 'browse' ? 'on' : ''}" ${active === 'browse' ? 'aria-current="page"' : ''}>${ico('grid')}<span>Browse</span></a>
          <a href="#post" class="${active === 'post' ? 'on' : ''}">${ico('plus')}<span>Post</span></a>
          <a href="#messages" class="${active === 'messages' ? 'on' : ''}">${ico('chat')}<span>Messages</span><b class="dot" id="navUnread" ${unread ? '' : 'hidden'}>${unread}</b></a>
          <a href="#profile" class="${active === 'profile' ? 'on' : ''}">${ico('user')}<span>Profile</span></a>
        </nav>
        <div class="top-end">
          <button class="icon-btn" data-action="theme" aria-label="Switch light or dark theme">${ico(currentTheme() === 'dark' ? 'sun' : 'moon')}</button>
          <button class="btn btn-ghost btn-sm" data-action="logout">${ico('logout')}<span class="logout-label">Log out</span></button>
        </div>
      </div></header>
      <main class="wrap page" id="main">${html || ''}</main>
      <footer class="foot"><div class="wrap">
        <span>CampusLoop · CSE311L Database Systems Lab project</span>
        <span>Demo data lives in this browser. <button class="link-btn" data-action="reset">Reset demo data</button></span>
      </div></footer>`;
    $('[data-action="theme"]').addEventListener('click', toggleTheme);
    $('[data-action="logout"]').addEventListener('click', () => { S.logout(); me = null; toast('Logged out'); location.hash = 'home'; render(); });
    $('[data-action="reset"]').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Click again to confirm'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'Reset demo data'; }, 3500); return; }
      await S.reset(); me = null; toast('Demo data restored'); location.hash = 'home'; render();
    });
    return $('#main');
  }
  function refreshBadge() {
    const n = me ? S.unreadCount(me.user_id) : 0, b = $('#navUnread');
    if (b) { b.textContent = n; b.hidden = !n; }
  }

  /* Clear a field's error message as soon as the person edits that field. */
  function clearErrorsOnEdit(form) {
    const handler = (e) => {
      const f = e.target.closest('.field'); if (!f) return;
      f.classList.remove('bad');
      const err = f.querySelector('.err'); if (err) err.textContent = '';
    };
    form.addEventListener('input', handler); form.addEventListener('change', handler);
  }


  /* ---------------------------------------------------------------- home */
  function homeBody() {
    const cats = S.categories();
    const latest = S.listings().slice().sort((x, y) => String(y.posted_date).localeCompare(String(x.posted_date))).slice(0, 8);
    const joined = me ? '' : `<a class="btn btn-ghost" href="#login" data-join>Create account</a>`;
    const main = me ? `<a class="btn btn-primary" href="#browse">Browse listings</a><a class="btn btn-ghost" href="#post">Post an item</a>` : `<a class="btn btn-primary" href="#login">Sign in</a>${joined}`;
    return `
      <section class="h-hero"><div class="wrap h-hero-in">
        <div>
          <p class="eyebrow">Student marketplace</p>
          <h1>Borrow it, buy it,<br>pass it on.</h1>
          <p class="lede">CampusLoop is where students on campus lend, borrow and resell books, lab gear and gadgets, with the market price right next to the asking price.</p>
          <div class="h-cta">${main}</div>
        </div>
        <div class="h-card" aria-hidden="true">
          <p class="h-card-label">Example listing</p>
          <h3>Engineering Mathematics</h3>
          <div class="h-price"><b>৳450</b><s>৳900</s><span class="badge off">−50%</span></div>
          <div class="h-bar"><span style="width:50%"></span></div>
          <p class="muted">Asking price vs market price, worked out for you.</p>
        </div>
      </div></section>

      <section class="h-sec" id="how"><div class="wrap">
        <p class="eyebrow">How it works</p>
        <h2>Three simple steps</h2>
        <div class="steps">
          <div class="step"><span class="n">01</span><h3>Join with your student ID</h3><p class="muted">Make an account with your name, student ID and phone number.</p></div>
          <div class="step"><span class="n">02</span><h3>Browse or post</h3><p class="muted">Search and filter by category, type and price, or post an item to sell, lend or borrow.</p></div>
          <div class="step"><span class="n">03</span><h3>Chat and meet</h3><p class="muted">Message the poster in the app and agree on the details before you meet.</p></div>
        </div>
      </div></section>

      <section class="h-sec h-alt" id="listings"><div class="wrap">
        <div class="h-head"><div><p class="eyebrow">Latest</p><h2>Fresh on campus</h2></div><a class="btn btn-ghost btn-sm" href="#browse">View all</a></div>
        <div class="grid">${latest.map(cardHTML).join('')}</div>
      </div></section>

      <section class="h-sec" id="cats"><div class="wrap">
        <p class="eyebrow">Categories</p><h2>What you can find</h2>
        <div class="chips">${cats.map(c => `<a class="chip" href="#browse" data-cat="${c.category_id}">${esc(c.category_name)}</a>`).join('')}</div>
      </div></section>

      <section class="h-sec"><div class="wrap"><div class="cta-band">
        <div><h2>Ready to start?</h2><p class="muted">${me ? 'Post something you no longer need, or find what you are looking for.' : 'Sign in with a demo student, or create your own account.'}</p></div>
        <div class="h-cta">${main}</div>
      </div></div></section>`;
  }
  function homeView() {
    if (me) { const m = shell('home', homeBody()); m.className = ''; wireHome(); return; }
    app.innerHTML = `
      <header class="top"><div class="wrap top-in">
        <a class="brand" href="#home" aria-label="CampusLoop home">${LOGO}<span>CampusLoop</span></a>
        <nav class="nav home-nav" aria-label="Main">
          <a href="#home" class="on" aria-current="page">Home</a><a href="#how">How it works</a><a href="#listings">Listings</a><a href="#cats">Categories</a>
        </nav>
        <div class="top-end">
          <button class="icon-btn" data-action="theme" aria-label="Switch light or dark theme">${ico(currentTheme() === 'dark' ? 'sun' : 'moon')}</button>
          <a class="btn btn-ghost btn-sm" href="#login">Sign in</a>
          <a class="btn btn-primary btn-sm" href="#login" data-join>Join</a>
        </div>
      </div></header>
      <main id="main">${homeBody()}</main>
      <footer class="foot"><div class="wrap"><span>CampusLoop · CSE311L Database Systems Lab project</span><span>Demo data lives in this browser.</span></div></footer>`;
    $('[data-action="theme"]').addEventListener('click', toggleTheme);
    wireHome();
  }
  function wireHome() {
    $$('[data-cat]').forEach(a => a.addEventListener('click', () => { F.cat = a.dataset.cat; }));
    $$('[data-join]').forEach(a => a.addEventListener('click', () => { wantJoin = true; }));
    $$('a[href="#how"], a[href="#cats"], a[href="#listings"]').forEach(a => a.addEventListener('click', (e) => {
      e.preventDefault(); const t = document.getElementById(a.getAttribute('href').slice(1)); if (t) t.scrollIntoView({ behavior: 'smooth' });
    }));
  }

  /* ---------------------------------------------------------------- login */
  function loginView() {
    app.innerHTML = `
      <div class="auth">
        <section class="auth-side">
          <a class="brand" href="#home">${LOGO}<span>CampusLoop</span></a>
          <h1>Borrow it, buy it, pass it on.</h1>
          <ul>
            <li><b>Borrow</b><span>Need a multimeter or a lab coat for a few days? Ask, or find one posted by a student.</span></li>
            <li><b>Buy</b><span>Second-hand books and gear, with the market price shown next to what the seller asks.</span></li>
            <li><b>Chat</b><span>Message the person who posted it and sort out the details before you meet.</span></li>
          </ul>
        </section>
        <section class="auth-main">
          <div class="auth-card">
            <div class="tabs" role="tablist">
              <button role="tab" id="tabIn" aria-selected="true">Sign in</button>
              <button role="tab" id="tabUp" aria-selected="false">Create account</button>
            </div>
            <form class="form" id="formIn" novalidate style="margin:0">
              <div class="field" id="f-sid"><label for="sid">Student ID</label><input class="input" id="sid" inputmode="numeric" autocomplete="username" maxlength="10" placeholder="10-digit student ID"><span class="err" id="e-sid"></span></div>
              <div class="field" id="f-pw"><label for="pw">Password</label><input class="input" id="pw" type="password" autocomplete="current-password"><span class="err" id="e-pw"></span></div>
              <button class="btn btn-primary" type="submit">Sign in</button>
            </form>
            <form class="form" id="formUp" novalidate hidden style="margin:0">
              <div class="field" id="f-usid"><label for="usid">Student ID</label><input class="input" id="usid" inputmode="numeric" maxlength="10" placeholder="10-digit student ID"><span class="err" id="e-usid"></span></div>
              <div class="field" id="f-uname"><label for="uname">Full name</label><input class="input" id="uname" autocomplete="name"><span class="err" id="e-uname"></span></div>
              <div class="field" id="f-uphone"><label for="uphone">Phone number</label><input class="input" id="uphone" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX"><span class="err" id="e-uphone"></span></div>
              <div class="two">
                <div class="field" id="f-upw"><label for="upw">Password</label><input class="input" id="upw" type="password" autocomplete="new-password"><span class="err" id="e-upw"></span></div>
                <div class="field" id="f-upw2"><label for="upw2">Confirm password</label><input class="input" id="upw2" type="password" autocomplete="new-password"><span class="err" id="e-upw2"></span></div>
              </div>
              <button class="btn btn-primary" type="submit">Create account</button>
            </form>
            <div class="note" id="demoBox">
              <p style="margin-bottom:8px"><b>Try a demo student</b> (password <span class="num">demo123</span>)</p>
              <div class="demo">${S.users().map(u => `<button type="button" data-sid="${u.student_id}">${esc(firstName(u))}</button>`).join('')}</div>
            </div>
          </div>
        </section>
      </div>`;

    const setTab = (up) => {
      $('#tabIn').setAttribute('aria-selected', String(!up)); $('#tabUp').setAttribute('aria-selected', String(up));
      $('#formIn').hidden = up; $('#formUp').hidden = !up; $('#demoBox').hidden = up;
    };
    $('#tabIn').onclick = () => setTab(false); $('#tabUp').onclick = () => setTab(true);
    $$('.demo button').forEach(b => b.onclick = () => { $('#sid').value = b.dataset.sid; $('#pw').value = 'demo123'; $('#pw').focus(); });

    const setErr = (id, msg) => { const f = $('#f-' + id), e = $('#e-' + id); if (!f) return; f.classList.toggle('bad', !!msg); e.textContent = msg || ''; };
    clearErrorsOnEdit($('#formIn')); clearErrorsOnEdit($('#formUp'));

    $('#formIn').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const sid = $('#sid').value.trim(), pw = $('#pw').value;
      setErr('sid', /^\d{10}$/.test(sid) ? '' : 'Enter your 10-digit student ID.');
      setErr('pw', pw ? '' : 'Enter your password.');
      if (!/^\d{10}$/.test(sid) || !pw) return;
      const r = await S.login(sid, pw);
      if (!r.ok) { setErr(r.error.startsWith('No account') ? 'sid' : 'pw', r.error); return; }
      me = r.user; toast('Welcome back, ' + firstName(me)); location.hash = pendingHash ? pendingHash.replace(/^#/, '') : 'home'; pendingHash = ''; render();
    });

    $('#formUp').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const v = { sid: $('#usid').value.trim(), name: $('#uname').value.trim().replace(/\s+/g, ' '), phone: $('#uphone').value.replace(/[\s-]/g, ''), pw: $('#upw').value, pw2: $('#upw2').value };
      const errs = {
        usid: /^\d{10}$/.test(v.sid) ? '' : 'Student ID must be 10 digits.',
        uname: v.name.length >= 3 ? '' : 'Enter your full name.',
        uphone: /^(\+?88)?01\d{9}$/.test(v.phone) ? '' : 'Enter a Bangladeshi mobile number, like 01712345678.',
        upw: v.pw.length >= 6 ? '' : 'Use at least 6 characters.',
        upw2: v.pw === v.pw2 ? '' : 'Passwords do not match.'
      };
      Object.keys(errs).forEach(k => setErr(k, errs[k]));
      if (Object.values(errs).some(Boolean)) return;
      const r = await S.register({ student_id: v.sid, full_name: v.name, phone: v.phone.replace(/^\+?88/, ''), password: v.pw });
      if (!r.ok) { setErr('usid', r.error); return; }
      me = r.user; toast('Account created. Welcome, ' + firstName(me)); location.hash = pendingHash ? pendingHash.replace(/^#/, '') : 'home'; pendingHash = ''; render();
    });
  }

  /* ---------------------------------------------------------------- browse */
  const F = { q: '', type: 'all', cat: 'all', cond: 'all', min: '', max: '', avail: false, sort: 'new' };

  function filtered() {
    const q = F.q.trim().toLowerCase();
    const min = F.min === '' ? null : Number(F.min), max = F.max === '' ? null : Number(F.max);
    let rows = S.listings().filter(l => {
      if (F.type !== 'all' && l.post_type !== F.type) return false;
      if (F.cat !== 'all' && l.category_id !== Number(F.cat)) return false;
      if (F.cond !== 'all' && l.item_condition !== F.cond) return false;
      if (F.avail && l.availability_status !== 'Available') return false;
      const price = l.asked_price || 0;
      if (min !== null && price < min) return false;
      if (max !== null && price > max) return false;
      if (q) {
        const hay = (l.title + ' ' + l.description + ' ' + (S.category(l.category_id) || {}).category_name + ' ' + (S.user(l.owner_id) || {}).full_name).toLowerCase();
        if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
      }
      return true;
    });
    const by = {
      new: (a, b) => new Date(b.posted_date) - new Date(a.posted_date),
      low: (a, b) => (a.asked_price || 0) - (b.asked_price || 0),
      high: (a, b) => (b.asked_price || 0) - (a.asked_price || 0),
      disc: (a, b) => ((discount(b) || { pct: -1 }).pct) - ((discount(a) || { pct: -1 }).pct)
    };
    return rows.sort(by[F.sort]);
  }

  function browseView() {
    const all = S.listings();
    const count = (t) => t === 'all' ? all.length : all.filter(l => l.post_type === t).length;
    const main = shell('browse', `
      <section class="hero">
        <div><h1>Browse listings</h1><p>Second-hand books and gear, short-term loans and requests from students on your campus.</p></div>
        <div class="search"><label class="sr" for="q">Search listings</label>${ico('search')}<input class="input" id="q" type="search" placeholder="Search lab coat, calculus, multimeter…" value="${esc(F.q)}"></div>
      </section>
      <div class="seg" role="group" aria-label="Listing type">
        ${[['all', 'All'], ['Sell', 'For sale'], ['Lend', 'To lend'], ['Borrow Request', 'Wanted']].map(([v, n]) => `<button type="button" data-type="${v}" aria-pressed="${F.type === v}">${n} <small>${count(v)}</small></button>`).join('')}
      </div>
      <div class="browse">
        <aside class="filters" id="filters" aria-label="Filters">
          <h2>Filters</h2>
          <div class="field"><label for="fcat">Category</label><select class="input" id="fcat"><option value="all">All categories</option>${S.categories().map(c => `<option value="${c.category_id}">${esc(c.category_name)}</option>`).join('')}</select></div>
          <div class="field"><label for="fcond">Condition</label><select class="input" id="fcond"><option value="all">Any condition</option>${['New', 'Like New', 'Good', 'Fair', 'Poor'].map(c => `<option>${c}</option>`).join('')}</select></div>
          <div class="field"><span class="label">Price (৳)</span><div class="range"><input class="input num" id="fmin" type="number" min="0" inputmode="numeric" placeholder="Min" aria-label="Minimum price"><input class="input num" id="fmax" type="number" min="0" inputmode="numeric" placeholder="Max" aria-label="Maximum price"></div></div>
          <label class="check"><input type="checkbox" id="favail"> Available only</label>
          <button class="btn btn-ghost btn-sm" id="fclear" type="button">Clear filters</button>
        </aside>
        <section>
          <div class="results-head">
            <p id="count" class="muted" aria-live="polite"></p>
            <div style="display:flex;gap:8px;align-items:center">
              <button class="btn btn-ghost btn-sm filter-toggle" id="ftoggle" type="button">${ico('filter')} Filters</button>
              <label class="sr" for="sort">Sort by</label>
              <select class="input" id="sort"><option value="new">Newest first</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="disc">Biggest discount</option></select>
            </div>
          </div>
          <div class="grid" id="grid"></div>
        </section>
      </div>`);
    $('#fcat').value = F.cat; $('#fcond').value = F.cond; $('#fmin').value = F.min; $('#fmax').value = F.max;
    $('#favail').checked = F.avail; $('#sort').value = F.sort;

    const draw = () => {
      const rows = filtered();
      $('#count').textContent = rows.length === 1 ? '1 listing' : rows.length + ' listings';
      $('#grid').innerHTML = rows.length ? rows.map(cardHTML).join('') : `
        <div class="empty"><h3>Nothing matches yet</h3><p class="muted">Try fewer filters, or post a request and let someone on campus find you.</p>
        <div class="actions"><button class="btn btn-ghost" data-act="clear" type="button">Clear filters</button><a class="btn btn-primary" href="#post">Post a request</a></div></div>`;
      const c = $('[data-act="clear"]'); if (c) c.onclick = clear;
    };
    const clear = () => {
      Object.assign(F, { q: '', type: 'all', cat: 'all', cond: 'all', min: '', max: '', avail: false, sort: 'new' });
      browseView();
    };
    $('#q').addEventListener('input', e => { F.q = e.target.value; draw(); });
    $$('.seg button').forEach(b => b.addEventListener('click', () => { F.type = b.dataset.type; $$('.seg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
    [['#fcat', 'cat'], ['#fcond', 'cond'], ['#fmin', 'min'], ['#fmax', 'max'], ['#sort', 'sort']].forEach(([sel, key]) => $(sel).addEventListener('input', e => { F[key] = e.target.value; draw(); }));
    $('#favail').addEventListener('change', e => { F.avail = e.target.checked; draw(); });
    $('#fclear').addEventListener('click', clear);
    $('#ftoggle').addEventListener('click', () => $('#filters').classList.toggle('open'));
    draw();
  }

  /* ---------------------------------------------------------------- listing detail */
  function listingView(id) {
    const l = S.listing(id);
    if (!l) {
      shell('browse', `<div class="empty"><h3>This listing is gone</h3><p class="muted">The owner may have removed it.</p><a class="btn btn-primary" href="#browse">Back to browse</a></div>`);
      return;
    }
    const owner = S.user(l.owner_id), cat = S.category(l.category_id), mine = l.owner_id === me.user_id;
    const d = discount(l);

    let pricePanel;
    if (l.post_type === 'Sell' && l.market_price && l.asked_price != null) {
      const askPct = Math.max(4, Math.min(100, Math.round(l.asked_price / Math.max(l.market_price, l.asked_price) * 100)));
      const mktPct = Math.max(4, Math.round(l.market_price / Math.max(l.market_price, l.asked_price) * 100));
      pricePanel = `<div class="panel compare" aria-label="Price comparison">
        <div class="row"><span>Market price</span><div class="bar"><i class="m" style="width:${mktPct}%"></i></div><span class="val">${money(l.market_price)}</span></div>
        <div class="row"><span>Asking price</span><div class="bar"><i class="a" style="width:${askPct}%"></i></div><span class="val">${l.asked_price ? money(l.asked_price) : 'Free'}</span></div>
        ${d ? `<div class="save"><span>You save ${money(d.save)}</span><span>${d.pct}% off</span></div>` : `<p class="muted" style="margin-top:6px;font-size:.9rem">The asking price is not below the market price.</p>`}
      </div>`;
    } else if (l.post_type === 'Sell') {
      pricePanel = `<div class="panel"><div class="big-price">${l.asked_price ? money(l.asked_price) : 'Free'}</div><p class="muted" style="margin-top:4px">The seller did not add a market price.</p></div>`;
    } else if (l.post_type === 'Lend') {
      pricePanel = `<div class="panel"><div class="big-price">${l.asked_price ? money(l.asked_price) : 'Free to borrow'}</div>
        <p class="muted" style="margin-top:4px">${l.asked_price ? 'Borrowing fee · ' : ''}Up to ${plural(l.borrow_period_days, 'day')}${l.return_date ? ' · due back ' + fmtDate(l.return_date) : ''}</p>
        ${l.market_price ? `<p class="muted" style="margin-top:2px">Item value ${money(l.market_price)}</p>` : ''}</div>`;
    } else {
      pricePanel = `<div class="panel"><div class="big-price" style="font-size:1.5rem">Wants to borrow for ${plural(l.borrow_period_days, 'day')}</div>
        <p class="muted" style="margin-top:4px">${l.asked_price ? 'Offering ' + money(l.asked_price) : 'No payment offered'}${l.return_date ? ' · needed back by ' + fmtDate(l.return_date) : ''}</p></div>`;
    }

    const cta = { 'Sell': 'Message seller', 'Lend': 'Ask to borrow', 'Borrow Request': 'Offer to lend' }[l.post_type];
    const actions = mine ? `
      <div class="panel owner-box"><div class="label">This is your listing</div>
        <div class="actions">
          <label class="sr" for="status">Availability</label>
          <select class="input" id="status">${['Available', 'Reserved', 'Unavailable'].map(s => `<option ${s === l.availability_status ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <button class="btn btn-danger btn-sm" id="del" type="button">${ico('trash')} Delete</button>
          <a class="btn btn-ghost btn-sm" href="#messages">Messages</a>
        </div></div>` : `
      <div class="actions"><button class="btn btn-primary" id="chat" type="button" ${l.availability_status === 'Unavailable' ? 'disabled' : ''}>${ico('chat')} ${cta}</button>
        ${l.availability_status === 'Unavailable' ? '<span class="muted">No longer available</span>' : (l.availability_status === 'Reserved' ? '<span class="muted">Reserved, but you can still ask</span>' : '')}</div>`;

    shell('browse', `
      <a class="back" href="#browse">${ico('back')} Back to browse</a>
      <article class="detail">
        <div class="gallery"><img src="${photoOf(l)}" alt="${esc(l.title)}"></div>
        <div class="info">
          <div class="tags"><span class="badge ${typeClass(l.post_type)}">${TYPE_LABEL[l.post_type]}</span><span class="pill s-${l.availability_status}">${l.availability_status}</span></div>
          <h1>${esc(l.title)}</h1>
          ${pricePanel}
          <dl class="facts">
            ${l.item_condition ? `<div><dt>Condition</dt><dd>${esc(l.item_condition)}</dd></div>` : ''}
            <div><dt>Category</dt><dd>${esc(cat ? cat.category_name : 'Other')}</dd></div>
            ${l.borrow_period_days ? `<div><dt>Borrow period</dt><dd>${plural(l.borrow_period_days, 'day')}</dd></div>` : ''}
            ${l.return_date ? `<div><dt>Return date</dt><dd>${fmtDate(l.return_date)}</dd></div>` : ''}
            <div><dt>Posted</dt><dd>${timeAgo(l.posted_date)}</dd></div>
          </dl>
          <div class="panel person">${avatar(owner)}<div class="who"><a href="#profile-${owner.user_id}">${esc(owner.full_name)}</a><div class="muted num" style="font-size:.9rem">Student ID ${esc(owner.student_id)}</div></div></div>
          ${actions}
        </div>
      </article>
      <section class="desc"><h2>Description</h2><p>${esc(l.description)}</p></section>`);

    if (mine) {
      $('#status').addEventListener('change', async e => {
        try {
          await S.updateListing(l.listing_id, { availability_status: e.target.value });
          toast('Marked as ' + e.target.value.toLowerCase());
          listingView(id);
        } catch (err) { toast(err.message || 'Update failed'); }
      });
      $('#del').addEventListener('click', async e => {
        const b = e.currentTarget;
        if (!b.classList.contains('armed')) { b.classList.add('armed'); b.lastChild.textContent = ' Click again to delete'; setTimeout(() => { b.classList.remove('armed'); b.lastChild.textContent = ' Delete'; }, 3500); return; }
        try {
          await S.deleteListing(l.listing_id);
          toast('Listing deleted');
          location.hash = 'profile';
        } catch (err) { toast(err.message || 'Delete failed'); }
      });
    } else {
      $('#chat').addEventListener('click', async () => {
        try {
          const c = await S.startConversation(l.listing_id, me.user_id);
          location.hash = 'messages-' + c.conversation_id;
        } catch (err) { toast(err.message || 'Could not start chat'); }
      });
    }
  }

  /* ---------------------------------------------------------------- post */
  function resizeImage(file) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) return reject(new Error('Choose an image file (JPG, PNG or WebP).'));
      if (file.size > 10 * 1024 * 1024) return reject(new Error('That image is over 10 MB. Choose a smaller one.'));
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('Could not read that file.'));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not open that image.'));
        img.onload = () => {
          const max = 900, k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.78));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function postView() {
    const today = new Date().toISOString().slice(0, 10);
    shell('post', `
      <div class="form-page">
        <h1>Post a listing</h1>
        <p class="muted">Sell something, lend it out, or ask to borrow what you need.</p>
        <form class="form" id="pf" novalidate>
          <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="label" style="margin-bottom:8px">What are you posting?</legend>
            <div class="types">
              <label><input type="radio" name="ptype" value="Sell" checked><b>Sell</b><span>Second-hand items, or give them away free</span></label>
              <label><input type="radio" name="ptype" value="Lend"><b>Lend</b><span>Let someone borrow it for a few days</span></label>
              <label><input type="radio" name="ptype" value="Borrow Request"><b>Request</b><span>Ask the campus to lend you something</span></label>
            </div></fieldset>
          <div class="field" id="f-title"><label for="title">Title</label><input class="input" id="title" maxlength="80" placeholder="e.g. Casio fx-991EX calculator"><span class="err" id="e-title"></span></div>
          <div class="two">
            <div class="field" id="f-cat"><label for="cat">Category</label><select class="input" id="cat"><option value="">Choose…</option>${S.categories().map(c => `<option value="${c.category_id}">${esc(c.category_name)}</option>`).join('')}</select><span class="err" id="e-cat"></span></div>
            <div class="field" id="f-cond"><label for="cond">Condition</label><select class="input" id="cond"><option value="">Choose…</option>${['New', 'Like New', 'Good', 'Fair', 'Poor'].map(c => `<option>${c}</option>`).join('')}</select><span class="err" id="e-cond"></span></div>
          </div>
          <div class="field" id="f-desc"><label for="desc">Description</label><textarea class="input" id="desc" maxlength="600" placeholder="Edition, size, what is included, where you can meet…"></textarea><span class="hint"><span id="dcount">0</span>/600</span><span class="err" id="e-desc"></span></div>
          <div class="field"><span class="label" id="photoLabel">Photo</span>
            <label class="drop" id="drop" for="photo"><span id="dropPrev" class="ph">${ico('image')}</span><span><b id="dropMain">Add a photo</b><br><span class="muted" id="dropSub">Drag one here or tap to choose. Optional, but listings with photos get more replies.</span></span></label>
            <input class="sr" type="file" id="photo" accept="image/*"><button class="link-btn" id="rmPhoto" type="button" hidden style="align-self:flex-start">Remove photo</button><span class="err" id="e-photo"></span></div>
          <div class="two">
            <div class="field" id="f-ask"><label for="ask" id="askLabel">Your asking price (৳)</label><input class="input num" id="ask" type="number" min="0" inputmode="numeric" placeholder="0"><span class="hint" id="askHint">Enter 0 to give it away.</span><span class="err" id="e-ask"></span></div>
            <div class="field" id="f-mkt"><label for="mkt" id="mktLabel">Market price (৳)</label><input class="input num" id="mkt" type="number" min="0" inputmode="numeric" placeholder="What it costs new"><span class="hint" id="mktHint">Buyers see this next to your price.</span><span class="err" id="e-mkt"></span></div>
          </div>
          <div id="priceNote" class="note" hidden></div>
          <div class="two" id="loanRow" hidden>
            <div class="field" id="f-days"><label for="days">Borrow period (days)</label><input class="input num" id="days" type="number" min="1" max="60" inputmode="numeric" placeholder="e.g. 3"><span class="err" id="e-days"></span></div>
            <div class="field" id="f-ret"><label for="ret">Return date</label><input class="input" id="ret" type="date" min="${today}"><span class="hint">Optional. Fill it in once you agree on a date.</span><span class="err" id="e-ret"></span></div>
          </div>
          <div class="form-actions"><button class="btn btn-primary" type="submit">Post listing</button><a class="btn btn-ghost" href="#browse">Cancel</a></div>
        </form>
      </div>`);

    clearErrorsOnEdit($('#pf'));
    let photo = null;
    const type = () => $('input[name="ptype"]:checked').value;
    const setErr = (id, msg) => { const f = $('#f-' + id), e = $('#e-' + id); if (f) f.classList.toggle('bad', !!msg); if (e) e.textContent = msg || ''; };

    function syncType() {
      const t = type();
      $('#f-cond').hidden = t === 'Borrow Request';
      $('#loanRow').hidden = t === 'Sell';
      $('#f-mkt').hidden = t === 'Borrow Request';
      $('#photoLabel').textContent = t === 'Borrow Request' ? 'Photo (optional)' : 'Photo';
      $('#askLabel').textContent = { 'Sell': 'Your asking price (৳)', 'Lend': 'Borrowing fee (৳)', 'Borrow Request': 'What you can offer (৳)' }[t];
      $('#askHint').textContent = { 'Sell': 'Enter 0 to give it away.', 'Lend': 'Enter 0 to lend for free.', 'Borrow Request': 'Optional. Leave 0 if you are not offering payment.' }[t];
      $('#mktLabel').textContent = t === 'Sell' ? 'Market price (৳)' : 'Item value (৳)';
      $('#mktHint').textContent = t === 'Sell' ? 'Buyers see this next to your price.' : 'Optional. What the item costs new.';
      $('#title').placeholder = { 'Sell': 'e.g. Casio fx-991EX calculator', 'Lend': 'e.g. Digital multimeter', 'Borrow Request': 'e.g. Need a lab coat (L) for one week' }[t];
      priceNote();
    }
    function priceNote() {
      const n = $('#priceNote'), rawA = $('#ask').value, rawM = $('#mkt').value;
      n.hidden = true; n.className = 'note';
      if (type() !== 'Sell' || rawA === '' || rawM === '' || Number(rawM) <= 0) return;
      const a = Number(rawA), m = Number(rawM);
      n.hidden = false;
      if (a === 0) { n.textContent = 'This will show as Free, next to a market price of ' + money(m) + '.'; n.classList.add('good'); }
      else if (a < m) { n.textContent = 'Buyers will see ' + money(m - a) + ' off (' + Math.round((m - a) / m * 100) + '%).'; n.classList.add('good'); }
      else { n.textContent = 'Your price is not below the market price, so no discount will show.'; n.classList.add('warn'); }
    }
    $$('input[name="ptype"]').forEach(r => r.addEventListener('change', syncType));
    $('#ask').addEventListener('input', priceNote); $('#mkt').addEventListener('input', priceNote);
    $('#desc').addEventListener('input', e => { $('#dcount').textContent = e.target.value.length; });
    syncType();

    async function takeFile(file) {
      setErr('photo', '');
      if (!file) return;
      try {
        photo = await resizeImage(file);
        $('#dropPrev').outerHTML = `<img id="dropPrev" src="${photo}" alt="Selected photo preview">`;
        $('#dropMain').textContent = 'Photo added'; $('#dropSub').textContent = 'Tap to choose a different one.'; $('#rmPhoto').hidden = false;
      } catch (err) { photo = null; setErr('photo', err.message); }
    }
    $('#photo').addEventListener('change', e => takeFile(e.target.files[0]));
    const drop = $('#drop');
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => takeFile(e.dataTransfer.files[0]));
    $('#rmPhoto').addEventListener('click', () => {
      photo = null; $('#photo').value = '';
      $('#dropPrev').outerHTML = `<span id="dropPrev" class="ph">${ico('image')}</span>`;
      $('#dropMain').textContent = 'Add a photo'; $('#dropSub').textContent = 'Drag one here or tap to choose.'; $('#rmPhoto').hidden = true;
    });

    $('#pf').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const t = type(), v = {
        title: $('#title').value.trim().replace(/\s+/g, ' '), cat: $('#cat').value, cond: $('#cond').value, desc: $('#desc').value.trim(),
        ask: $('#ask').value, mkt: $('#mkt').value, days: $('#days').value, ret: $('#ret').value
      };
      const errs = {
        title: v.title.length >= 3 ? '' : 'Give your listing a title.',
        cat: v.cat ? '' : 'Choose a category.',
        cond: t === 'Borrow Request' || v.cond ? '' : 'Choose the condition.',
        desc: v.desc.length >= 10 ? '' : 'Add a short description (at least 10 characters).',
        ask: (v.ask !== '' && Number(v.ask) >= 0) || (t !== 'Sell' && v.ask === '') ? '' : (t === 'Sell' ? 'Enter a price, or 0 to give it away.' : 'Price cannot be negative.'),
        mkt: v.mkt === '' || Number(v.mkt) >= 0 ? '' : 'Price cannot be negative.',
        days: t === 'Sell' || (Number.isInteger(Number(v.days)) && Number(v.days) >= 1 && Number(v.days) <= 60 && v.days !== '') ? '' : 'Enter a borrow period from 1 to 60 days.',
        ret: !v.ret || v.ret >= today ? '' : 'Pick a date that is not in the past.'
      };
      Object.keys(errs).forEach(k => setErr(k, errs[k]));
      const firstBad = Object.keys(errs).find(k => errs[k]);
      if (firstBad) { const el = $('#f-' + firstBad); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); const i = $('input,select,textarea', el); if (i) i.focus({ preventScroll: true }); return; }
      try {
        const l = await S.addListing({
          category_id: Number(v.cat), title: v.title, description: v.desc, photo_url: photo, post_type: t,
          item_condition: t === 'Borrow Request' ? null : v.cond,
          asked_price: v.ask === '' ? 0 : Number(v.ask),
          market_price: t !== 'Borrow Request' && v.mkt !== '' ? Number(v.mkt) : null,
          borrow_period_days: t === 'Sell' ? null : Number(v.days),
          return_date: t !== 'Sell' && v.ret ? v.ret : null
        });
        toast('Your listing is live');
        location.hash = 'listing-' + l.listing_id;
      } catch (err) {
        toast(err.message || 'Could not post listing');
      }
    });
  }

  /* ---------------------------------------------------------------- messages */
  function otherOf(conv) {
    const l = S.listing(conv.listing_id);
    if (!l) return { full_name: 'Unknown', user_id: 0 };
    return S.user(conv.user_id === me.user_id ? l.owner_id : conv.user_id) || { full_name: 'Unknown', user_id: 0 };
  }
  function convRowHTML(c, activeId, lastMsg) {
    const l = S.listing(c.listing_id) || { title: 'Listing' };
    const other = otherOf(c);
    const last = lastMsg || null;
    const unread = 0;
    return `<a class="conv ${c.conversation_id === activeId ? 'on' : ''}" href="#messages-${c.conversation_id}">${avatar(other, 'sm')}
      <span class="txt"><span class="top-line"><b>${esc(other.full_name)}</b><small>${last ? timeAgo(last.sent_at) : ''}</small></span>
      <span class="item" style="display:block">${esc(l.title)}</span>
      <span class="last ${unread ? 'new' : ''}" style="display:block">${last ? (last.sender_id === me.user_id ? 'You: ' : '') + esc(last.message_text) : 'No messages yet'}</span></span>
      ${unread ? `<b class="dot">${unread}</b>` : ''}</a>`;
  }
  async function messagesView(convId) {
    shell('messages', `
      <h1 style="font-size:clamp(1.6rem,3.6vw,2.1rem);margin-bottom:16px">Messages</h1>
      <div class="chat" id="chat">
        <div class="convs" id="convs"><div class="thread-empty"><p>Loading…</p></div></div>
        <div class="thread" id="thread"><div class="thread-empty"><p>Loading…</p></div></div>
      </div>
      <p class="muted" style="margin-top:12px;font-size:.88rem">Messages are stored in MySQL. Log out and sign in as another demo student to see the other side of a chat.</p>`);

    let convs = [];
    try {
      convs = await S.conversationsFor(me.user_id);
    } catch (err) {
      $('#convs').innerHTML = `<div class="thread-empty"><p>${esc(err.message || 'Could not load conversations')}</p></div>`;
      return;
    }

    let active = convId ? (convs.find(c => c.conversation_id === convId) || null) : null;
    if (!active && !convId && convs.length && window.innerWidth > 720) active = convs[0];

    const lastByConv = {};
    await Promise.all(convs.map(async c => {
      try {
        const ms = await S.messages(c.conversation_id);
        if (ms.length) lastByConv[c.conversation_id] = ms[ms.length - 1];
      } catch (_) { /* ignore */ }
    }));

    const drawList = () => {
      $('#convs').innerHTML = convs.length
        ? convs.map(c => convRowHTML(c, active && active.conversation_id, lastByConv[c.conversation_id])).join('')
        : `<div class="thread-empty"><p>No conversations yet.</p><p style="margin-top:6px">Open a listing and tap the message button to start one.</p><a class="btn btn-primary btn-sm" style="margin-top:14px" href="#browse">Browse listings</a></div>`;
    };
    drawList();

    const chatEl = $('#chat');
    if (convId && active) chatEl.classList.add('show-thread');

    const thread = $('#thread');
    if (!active) {
      thread.innerHTML = `<div class="thread-empty"><p>${convs.length ? 'Choose a conversation.' : 'Your chats will show up here.'}</p></div>`;
      return;
    }

    const l = S.listing(active.listing_id) || { title: 'Listing', listing_id: active.listing_id };
    const other = otherOf(active);
    S.markRead(active.conversation_id, me.user_id);
    refreshBadge();
    drawList();

    thread.innerHTML = `
      <div class="thread-head">
        <a class="icon-btn back-btn" href="#messages" aria-label="Back to conversations">${ico('back')}</a>
        ${avatar(other, 'sm')}
        <div class="txt"><b>${esc(other.full_name)}</b><a class="muted" href="#listing-${l.listing_id}" style="font-weight:500;font-size:.88rem">${esc(l.title)}</a></div>
        <img src="${photoOf(l)}" alt="">
      </div>
      <div class="msgs" id="msgs" role="log" aria-live="polite"></div>
      <form class="composer" id="composer">
        <label class="sr" for="mtext">Message</label>
        <textarea class="input" id="mtext" rows="1" maxlength="500" placeholder="Write a message…"></textarea>
        <button class="btn btn-primary" type="submit" aria-label="Send">${ico('send')}</button>
      </form>`;

    const box = $('#msgs');
    const bubble = (m) => `<div class="bubble ${m.sender_id === me.user_id ? 'mine' : 'theirs'}">${esc(m.message_text)}<time>${fmtTime(m.sent_at)}</time></div>`;

    let ms = [];
    try {
      ms = await S.messages(active.conversation_id);
    } catch (err) {
      box.innerHTML = `<div class="thread-empty"><p>${esc(err.message || 'Could not load messages')}</p></div>`;
      return;
    }

    let lastDay = '', html = '';
    ms.forEach(m => {
      const k = dayKey(m.sent_at);
      if (k !== lastDay) { html += `<div class="day">${dayLabel(m.sent_at)}</div>`; lastDay = k; }
      html += bubble(m);
    });
    box.innerHTML = html || `<div class="thread-empty"><p>Say hello to ${esc(firstName(other))}.</p><p style="margin-top:4px">Ask about "${esc(l.title)}".</p></div>`;
    box.scrollTop = box.scrollHeight;

    const ta = $('#mtext');
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#composer').requestSubmit(); } });
    $('#composer').addEventListener('submit', async e => {
      e.preventDefault();
      const text = ta.value.trim();
      if (!text) return;
      try {
        const m = await S.sendMessage(active.conversation_id, me.user_id, text);
        if (box.querySelector('.thread-empty')) box.innerHTML = '';
        const k = dayKey(m.sent_at);
        if (k !== lastDay) { box.insertAdjacentHTML('beforeend', `<div class="day">${dayLabel(m.sent_at)}</div>`); lastDay = k; }
        box.insertAdjacentHTML('beforeend', bubble(m));
        box.scrollTop = box.scrollHeight;
        lastByConv[active.conversation_id] = m;
        ta.value = '';
        ta.style.height = 'auto';
        drawList();
        refreshBadge();
      } catch (err) {
        toast(err.message || 'Could not send message');
      }
    });
    if (window.innerWidth > 720) ta.focus({ preventScroll: true });
  }

  /* ---------------------------------------------------------------- profile */
  function profileView(id) {
    const u = S.user(id || me.user_id);
    if (!u) { shell('profile', `<div class="empty"><h3>Student not found</h3><a class="btn btn-primary" href="#browse">Back to browse</a></div>`); return; }
    const mine = u.user_id === me.user_id, rows = S.listingsBy(u.user_id).sort((a, b) => new Date(b.posted_date) - new Date(a.posted_date));
    const active = rows.filter(l => l.availability_status === 'Available').length;
    shell(mine ? 'profile' : 'browse', `
      <section class="profile-head">
        ${avatar(u, 'lg')}
        <div style="min-width:0"><h1>${esc(u.full_name)}</h1>
          <div class="contact"><span>Student ID <b>${esc(u.student_id)}</b></span><span>Phone <b>${esc(u.phone)}</b> <button class="link-btn" id="copy" type="button" aria-label="Copy phone number">Copy</button></span></div>
          <p class="muted" style="margin-top:6px">${plural(rows.length, 'listing')} · ${active} available</p></div>
        <div class="actions">${mine ? `<a class="btn btn-primary" href="#post">${ico('plus')} New listing</a>` : ''}</div>
      </section>
      <div class="section-head"><h2>${mine ? 'Your listings' : 'Listings by ' + esc(firstName(u))}</h2></div>
      <div class="grid" id="pgrid">${rows.length ? rows.map(l => `<div class="card-wrap">${cardHTML(l)}${mine ? `
        <div class="manage"><label class="sr" for="st-${l.listing_id}">Availability for ${esc(l.title)}</label>
          <select class="input" id="st-${l.listing_id}" data-id="${l.listing_id}">${['Available', 'Reserved', 'Unavailable'].map(s => `<option ${s === l.availability_status ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <button class="btn btn-danger btn-sm" data-del="${l.listing_id}" type="button" aria-label="Delete ${esc(l.title)}">${ico('trash')}</button></div>` : ''}</div>`).join('') :
        `<div class="empty"><h3>No listings yet</h3><p class="muted">${mine ? 'Post something to lend or sell, or ask to borrow what you need.' : 'This student has not posted anything.'}</p>${mine ? '<a class="btn btn-primary" href="#post">Post a listing</a>' : ''}</div>`}</div>`);
    $('#copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(u.phone); toast('Phone number copied'); } catch (e) { toast('Phone: ' + u.phone); }
    });
    $$('select[data-id]').forEach(s => s.addEventListener('change', async e => {
      try {
        await S.updateListing(Number(s.dataset.id), { availability_status: e.target.value });
        toast('Marked as ' + e.target.value.toLowerCase());
        profileView(id);
      } catch (err) { toast(err.message || 'Update failed'); }
    }));
    $$('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.title = 'Click again to delete'; setTimeout(() => b.classList.remove('armed'), 3500); toast('Click the bin again to delete'); return; }
      try {
        await S.deleteListing(Number(b.dataset.del));
        toast('Listing deleted');
        profileView(id);
      } catch (err) { toast(err.message || 'Delete failed'); }
    }));
  }

  /* ---------------------------------------------------------------- router */
  function parse() {
    const m = (location.hash || '').replace(/^#\/?/, '').match(/^([a-z]+)(?:-(\d+))?$/);
    return m ? { name: m[1], id: m[2] ? Number(m[2]) : null } : { name: 'home', id: null };
  }
  function render() {
    me = S.currentUser();
    const r = parse();
    if (!me) {
      if (r.name === 'login') { loginView(); if (wantJoin) { wantJoin = false; const t = $('#tabUp'); if (t) t.click(); } return; }
      if (r.name !== 'home') { pendingHash = location.hash; location.hash = 'login'; return; }
      homeView(); window.scrollTo(0, 0); return;
    }
    if (r.name === 'login') { location.hash = 'home'; return; }
    switch (r.name) {
      case 'home': homeView(); break;
      case 'listing': listingView(r.id); break;
      case 'post': postView(); break;
      case 'messages': messagesView(r.id); break;
      case 'profile': profileView(r.id); break;
      default: browseView();
    }
    window.scrollTo(0, 0);
  }

  initTheme();
  S.ready().then(() => {
    window.addEventListener('hashchange', render);
    render();
  });
})();
