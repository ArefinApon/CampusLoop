/* ==========================================================================
   CampusLoop – API client (drop-in replacement for store.js)
   Keeps the same method names the UI expects.
   Reads are served from a local cache that is refreshed from MySQL.
   Writes go to the real database via the PHP API.
   ========================================================================== */
(function () {
  'use strict';

  // Point this at your API. When using the PHP built-in server on port 8080:
  //   window.API_BASE = 'http://localhost:8080';
  // When everything is under XAMPP htdocs/campusloop:
  //   window.API_BASE = '/campusloop/api';
  const API_BASE = window.API_BASE || '/api';

  const SESSION_KEY = 'campusloop.session.v1';

  /* ---------- low-level request ---------- */
  async function request(method, path, body) {
    const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
    const uid = Number(localStorage.getItem(SESSION_KEY));
    if (uid) headers['X-User-Id'] = String(uid);

    const opts = { method, headers };
    if (body !== undefined) opts.body = JSON.stringify(body);

    let res;
    try {
      res = await fetch(API_BASE + path, opts);
    } catch (networkErr) {
      const err = new Error('Cannot reach the API. Is the backend running?');
      err.network = true;
      throw err;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || res.statusText || 'Request failed');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  /* ---------- caches ---------- */
  let _users = [];
  let _categories = [];
  let _listings = [];
  let _conversations = [];   // last fetched for current user
  let _messages = {};        // convId -> messages[]
  let readyPromise = null;

  const Store = {
    lastSaveFailed: false,

    /* ---- lifecycle ---- */
    async ready() {
      if (readyPromise) return readyPromise;
      readyPromise = (async () => {
        try {
          _categories = await request('GET', '/categories');
          _users      = await request('GET', '/users');
          _listings   = await request('GET', '/listings');
        } catch (e) {
          console.error('CampusLoop API init failed:', e.message);
          _categories = [];
          _users = [];
          _listings = [];
        }
      })();
      return readyPromise;
    },

    async reset() {
      alert(
        'Demo data lives in MySQL now.\n\n' +
        'To restore the sample data, re-import campusloop.sql in phpMyAdmin.'
      );
    },

    /* ---- pure reads (from cache) ---- */
    categories() { return _categories.slice(); },
    category(id) { return _categories.find(c => c.category_id === Number(id)) || null; },
    users() { return _users.slice(); },
    user(id) { return _users.find(u => u.user_id === Number(id)) || null; },
    listings() { return _listings.slice(); },
    listing(id) { return _listings.find(l => l.listing_id === Number(id)) || null; },
    listingsBy(userId) {
      return _listings.filter(l => l.owner_id === Number(userId));
    },

    /* ---- auth ---- */
    currentUser() {
      const id = Number(localStorage.getItem(SESSION_KEY));
      return id ? (this.user(id) || null) : null;
    },
    logout() {
      localStorage.removeItem(SESSION_KEY);
      _conversations = [];
      _messages = {};
    },
    async login(studentId, password) {
      try {
        const data = await request('POST', '/login', {
          student_id: String(studentId).trim(),
          password
        });
        localStorage.setItem(SESSION_KEY, String(data.user.user_id));
        // refresh users in case something changed
        _users = await request('GET', '/users');
        return { ok: true, user: data.user };
      } catch (e) {
        return { ok: false, error: e.message || 'Login failed' };
      }
    },
    async register({ student_id, full_name, phone, password }) {
      try {
        const data = await request('POST', '/register', {
          student_id, full_name, phone, password
        });
        localStorage.setItem(SESSION_KEY, String(data.user.user_id));
        _users = await request('GET', '/users');
        return { ok: true, user: data.user };
      } catch (e) {
        const field = (e.message || '').toLowerCase().includes('student id') ? 'student_id' : null;
        return { ok: false, field, error: e.message || 'Registration failed' };
      }
    },

    /* ---- listings CRUD ---- */
    async addListing(data) {
      try {
        const l = await request('POST', '/listings', data);
        _listings.unshift(l);
        this.lastSaveFailed = false;
        return l;
      } catch (e) {
        this.lastSaveFailed = true;
        throw e;
      }
    },
    async updateListing(id, patch) {
      try {
        const l = await request('PUT', '/listings/' + id, patch);
        const i = _listings.findIndex(x => x.listing_id === Number(id));
        if (i >= 0) _listings[i] = l;
        this.lastSaveFailed = false;
        return l;
      } catch (e) {
        this.lastSaveFailed = true;
        throw e;
      }
    },
    async deleteListing(id) {
      try {
        await request('DELETE', '/listings/' + id);
        _listings = _listings.filter(l => l.listing_id !== Number(id));
        this.lastSaveFailed = false;
      } catch (e) {
        this.lastSaveFailed = true;
        throw e;
      }
    },

    /* ---- conversations & messages ---- */
    conversation(id) {
      return _conversations.find(c => c.conversation_id === Number(id)) || null;
    },
    async conversationsFor(/* userId */) {
      // Backend uses the X-User-Id header
      _conversations = await request('GET', '/conversations');
      return _conversations.slice();
    },
    lastMessageTime(convId) {
      const ms = _messages[convId] || [];
      return ms.length ? new Date(ms[ms.length - 1].sent_at).getTime() : 0;
    },
    findConversation(listingId, userId) {
      return _conversations.find(
        c => c.listing_id === Number(listingId) && c.user_id === Number(userId)
      ) || null;
    },
    async startConversation(listingId /*, userId */) {
      const c = await request('POST', '/conversations', { listing_id: listingId });
      // keep local list in sync
      if (!_conversations.some(x => x.conversation_id === c.conversation_id)) {
        _conversations.unshift(c);
      }
      return c;
    },
    async messages(convId) {
      const ms = await request('GET', '/conversations/' + convId + '/messages');
      _messages[convId] = ms;
      return ms.slice();
    },
    async sendMessage(convId, senderId, text) {
      const m = await request('POST', '/conversations/' + convId + '/messages', {
        message_text: text
      });
      if (!_messages[convId]) _messages[convId] = [];
      _messages[convId].push(m);
      return m;
    },
    markRead(/* convId, userId */) {
      // simplified for the lab – no read-receipt table yet
    },
    unreadIn(/* convId, userId */) { return 0; },
    unreadCount(/* userId */) { return 0; }
  };

  window.Store = Store;
})();
