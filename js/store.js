/* ==========================================================================
   CampusLoop data layer
   Same tables and columns as the ERD: USER, CATEGORY, LISTING, CONVERSATION,
   MESSAGE. GitHub Pages is static hosting, so this demo keeps the tables in the
   browser's localStorage. Swapping this file for calls to a real backend later
   does not change the UI code.
   ========================================================================== */
(function () {
  'use strict';

  const DB_KEY = 'campusloop.db.v1';
  const SESSION_KEY = 'campusloop.session.v1';
  const memory = {};                       // fallback when localStorage is blocked

  function read(key) {
    try { const v = localStorage.getItem(key); return v === null ? (memory[key] ?? null) : v; }
    catch (e) { return memory[key] ?? null; }
  }
  function write(key, value) {
    memory[key] = value;
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  }
  function remove(key) { delete memory[key]; try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }

  /* Password hashing. SHA-256 here only because this demo has no server;
     a real deployment hashes with bcrypt/argon2 on the backend. */
  async function hashPassword(pw) {
    const salted = 'campusloop|' + pw;
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
        return 'sha256:' + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* fall through */ }
    let h = 5381;
    for (let i = 0; i < salted.length; i++) h = ((h << 5) + h + salted.charCodeAt(i)) | 0;
    return 'djb2:' + (h >>> 0).toString(16);
  }

  const CATEGORIES = [
    'Textbooks', 'Lab coats & gear', 'Stationery', 'Calculators', 'Electronics & kits', 'Other'
  ];

  const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();
  const ahead = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

  async function buildSeed() {
    const pw = await hashPassword('demo123');
    const users = [
      { user_id: 1, student_id: '2411000101', full_name: 'Nusrat Jahan',  phone: '01711000101', password_hash: pw },
      { user_id: 2, student_id: '2411000202', full_name: 'Rafi Ahmed',    phone: '01811000202', password_hash: pw },
      { user_id: 3, student_id: '2421000303', full_name: 'Tasnim Akter',  phone: '01911000303', password_hash: pw },
      { user_id: 4, student_id: '2421000404', full_name: 'Imran Hossain', phone: '01611000404', password_hash: pw },
      { user_id: 5, student_id: '2431000505', full_name: 'Maliha Rahman', phone: '01511000505', password_hash: pw }
    ];
    const categories = CATEGORIES.map((n, i) => ({ category_id: i + 1, category_name: n }));
    const L = (id, owner, cat, type, title, cond, asked, market, days, ret, status, desc, daysAgo) => ({
      listing_id: id, owner_id: owner, category_id: cat, title, description: desc, photo_url: null,
      post_type: type, item_condition: cond, asked_price: asked, market_price: market,
      borrow_period_days: days, return_date: ret, availability_status: status, posted_date: ago(daysAgo)
    });
    const listings = [
      L(1, 1, 1, 'Sell', "Thomas' Calculus, 14th edition", 'Good', 2200, 4800, null, null, 'Available',
        'Clean copy with light pencil notes in chapters 1 to 4. Used for MAT120 and MAT121. Hard cover, no torn pages.', 1),
      L(2, 3, 2, 'Sell', 'White lab coat, size M', 'Like New', 450, 950, null, null, 'Available',
        'Worn for two semesters and washed. No stains. Chest 38 in, runs slightly long.', 2),
      L(3, 4, 4, 'Sell', 'Casio fx-991EX ClassWiz', 'Good', 1800, 2900, null, null, 'Available',
        'Works perfectly, new battery. Cover included. Allowed in all CSE and EEE exams.', 3),
      L(4, 2, 5, 'Lend', 'Digital multimeter (UNI-T)', 'Good', 0, 1500, 3, null, 'Available',
        'Good for EEE and CSE labs. Probes included. Please return it the same way you got it.', 1),
      L(5, 5, 5, 'Lend', 'Arduino Uno starter kit', 'Like New', 100, 3200, 7, null, 'Available',
        'Board, breadboard, LEDs, resistors and jumper wires. 100 BDT fee goes toward replacing lost parts.', 4),
      L(6, 3, 3, 'Lend', 'Engineering drawing set', 'Good', 0, 850, 5, ahead(3), 'Reserved',
        'Compass, dividers, set squares and a scale ruler in a hard case.', 5),
      L(7, 2, 1, 'Borrow Request', 'Need Database System Concepts for 5 days', null, 0, null, 5, ahead(6), 'Available',
        'Preparing for the CSE311 midterm. I can pick it up from the library block and return it on time.', 0.3),
      L(8, 4, 2, 'Borrow Request', 'Looking to borrow a lab coat (L) for one week', null, 50, null, 7, null, 'Available',
        'Mine got stained in the chemistry lab. Happy to pay 50 BDT for the week.', 0.8),
      L(9, 5, 1, 'Sell', 'Digital Logic Design, Mano (5th ed.)', 'Fair', 600, 1400, null, null, 'Available',
        'Cover is worn but every page is intact. Some highlighted lines.', 6),
      L(10, 2, 3, 'Sell', 'A3 drawing board with T-square', 'Good', 700, 1500, null, null, 'Available',
        'Used for one semester of Engineering Drawing. Comes with 4 clips.', 7),
      L(11, 1, 4, 'Sell', 'Casio fx-82MS, giving it away', 'Fair', 0, 900, null, null, 'Available',
        'Still works, a few scratches on the screen. Free to whoever needs it.', 2.5),
      L(12, 3, 5, 'Sell', 'Breadboard and jumper wire set', 'Like New', 250, 550, null, null, 'Unavailable',
        'Sold to a friend. Leaving the post up for reference.', 9),
      L(13, 1, 1, 'Lend', 'Operating System Concepts (Silberschatz)', 'Good', 0, 3800, 4, null, 'Available',
        'Ninth edition. You can keep it for four days, longer if nobody else is waiting.', 3.5)
    ];
    const conversations = [
      { conversation_id: 1, listing_id: 1, user_id: 2, started_at: ago(0.9) },
      { conversation_id: 2, listing_id: 2, user_id: 1, started_at: ago(0.5) },
      { conversation_id: 3, listing_id: 4, user_id: 5, started_at: ago(0.4) }
    ];
    const M = (id, conv, sender, text, hrs) => ({ message_id: id, conversation_id: conv, sender_id: sender, message_text: text, sent_at: ago(hrs / 24) });
    const messages = [
      M(1, 1, 2, 'Hi! Is the calculus book still available?', 21),
      M(2, 1, 1, "Yes, it is. I'm free after 2 pm near the CSE building.", 20),
      M(3, 1, 2, 'Great. Can you do 2,000?', 19),
      M(4, 1, 1, 'I can do 2,100 since the notes are already in it.', 18),
      M(5, 1, 2, 'Deal. See you at 2:15 tomorrow!', 3),
      M(6, 2, 1, 'Hi, will the size M fit someone around 5\'4"?', 11),
      M(7, 2, 3, 'Yes, it runs a little long. Chest is 38 in.', 2),
      M(8, 3, 5, 'Could I borrow the multimeter on Thursday?', 9),
      M(9, 3, 2, 'Sure. Please return it by Saturday.', 8)
    ];
    // everything older than the last message of each thread counts as read, except the last one for the demo users
    const reads = { '1:1': 4, '1:2': 5, '2:1': 6, '2:3': 7, '3:2': 8, '3:5': 9 };
    return { users, categories, listings, conversations, messages, reads, seq: { user: 5, listing: 13, conversation: 3, message: 9 } };
  }

  let db = null;

  function persist() { return write(DB_KEY, JSON.stringify(db)); }

  const Store = {
    CATEGORIES,
    lastSaveFailed: false,

    async ready() {
      if (db) return db;
      const raw = read(DB_KEY);
      if (raw) {
        try { db = JSON.parse(raw); } catch (e) { db = null; }
      }
      if (!db || !db.users) { db = await buildSeed(); persist(); }
      return db;
    },

    async reset() { remove(SESSION_KEY); db = await buildSeed(); persist(); },

    /* ---------- reads ---------- */
    categories() { return db.categories.slice(); },
    category(id) { return db.categories.find(c => c.category_id === id); },
    users() { return db.users.slice(); },
    user(id) { return db.users.find(u => u.user_id === id); },
    listings() { return db.listings.slice(); },
    listing(id) { return db.listings.find(l => l.listing_id === id); },
    listingsBy(userId) { return db.listings.filter(l => l.owner_id === userId); },

    /* ---------- auth ---------- */
    currentUser() {
      const id = Number(read(SESSION_KEY));
      return id ? (db.users.find(u => u.user_id === id) || null) : null;
    },
    logout() { remove(SESSION_KEY); },
    async login(studentId, password) {
      const u = db.users.find(x => x.student_id === studentId.trim());
      if (!u) return { ok: false, error: 'No account found for that student ID.' };
      if (u.password_hash !== await hashPassword(password)) return { ok: false, error: 'Wrong password. Try again.' };
      write(SESSION_KEY, String(u.user_id));
      return { ok: true, user: u };
    },
    async register({ student_id, full_name, phone, password }) {
      if (db.users.some(u => u.student_id === student_id)) return { ok: false, field: 'student_id', error: 'An account with this student ID already exists.' };
      const user = { user_id: ++db.seq.user, student_id, full_name, phone, password_hash: await hashPassword(password) };
      db.users.push(user); persist();
      write(SESSION_KEY, String(user.user_id));
      return { ok: true, user };
    },

    /* ---------- listings ---------- */
    addListing(data) {
      const l = Object.assign({ photo_url: null, return_date: null, borrow_period_days: null, market_price: null,
        availability_status: 'Available', posted_date: new Date().toISOString() }, data, { listing_id: ++db.seq.listing });
      db.listings.push(l); this.lastSaveFailed = !persist();
      return l;
    },
    updateListing(id, patch) {
      const l = this.listing(id); if (!l) return null;
      Object.assign(l, patch); this.lastSaveFailed = !persist(); return l;
    },
    deleteListing(id) {      // ON DELETE CASCADE: conversations and their messages go too
      const convIds = db.conversations.filter(c => c.listing_id === id).map(c => c.conversation_id);
      db.messages = db.messages.filter(m => !convIds.includes(m.conversation_id));
      db.conversations = db.conversations.filter(c => c.listing_id !== id);
      db.listings = db.listings.filter(l => l.listing_id !== id);
      persist();
    },

    /* ---------- chat ---------- */
    conversation(id) { return db.conversations.find(c => c.conversation_id === id); },
    conversationsFor(userId) {
      return db.conversations.filter(c => {
        const l = this.listing(c.listing_id);
        return c.user_id === userId || (l && l.owner_id === userId);
      }).sort((a, b) => this.lastMessageTime(b.conversation_id) - this.lastMessageTime(a.conversation_id));
    },
    lastMessageTime(convId) {
      const ms = this.messages(convId);
      return ms.length ? new Date(ms[ms.length - 1].sent_at).getTime() : 0;
    },
    findConversation(listingId, userId) {
      return db.conversations.find(c => c.listing_id === listingId && c.user_id === userId);
    },
    startConversation(listingId, userId) {
      let c = this.findConversation(listingId, userId);
      if (!c) {
        c = { conversation_id: ++db.seq.conversation, listing_id: listingId, user_id: userId, started_at: new Date().toISOString() };
        db.conversations.push(c); persist();
      }
      return c;
    },
    messages(convId) { return db.messages.filter(m => m.conversation_id === convId); },
    sendMessage(convId, senderId, text) {
      const m = { message_id: ++db.seq.message, conversation_id: convId, sender_id: senderId, message_text: text, sent_at: new Date().toISOString() };
      db.messages.push(m);
      db.reads[convId + ':' + senderId] = m.message_id;
      persist(); return m;
    },
    markRead(convId, userId) {
      const ms = this.messages(convId);
      if (!ms.length) return;
      db.reads[convId + ':' + userId] = ms[ms.length - 1].message_id;
      persist();
    },
    unreadIn(convId, userId) {
      const seen = db.reads[convId + ':' + userId] || 0;
      return this.messages(convId).filter(m => m.sender_id !== userId && m.message_id > seen).length;
    },
    unreadCount(userId) {
      return this.conversationsFor(userId).reduce((n, c) => n + this.unreadIn(c.conversation_id, userId), 0);
    }
  };

  window.Store = Store;
})();
