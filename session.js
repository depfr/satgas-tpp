// Login anggota dan penyimpanan bersama (Firebase). `session.start(store)` selesai
// setelah pengguna masuk dan disetujui admin, lalu memberi objek penyimpanan
// dengan bentuk yang sama seperti `store`.
const session = (() => {
  const ROLES = [['menunggu', 'Menunggu persetujuan'], ['pembaca', 'Pembaca'], ['anggota', 'Anggota'], ['admin', 'Admin'], ['ditolak', 'Ditolak']];
  const ACTIVE = ['pembaca', 'anggota', 'admin'];
  const SHARED = ['kegiatan', 'tugas', 'aspirasi', 'anggota'];
  const ID = /^[A-Za-z0-9_.-]{3,30}$/;
  const MIN = 10;
  const el = id => document.getElementById(id);
  const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x);
  let auth, fs;

  const script = src => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = no;
    document.head.append(s);
  });

  const MESSAGES = {
    'auth/invalid-credential': 'Email atau password salah.',
    'auth/invalid-login-credentials': 'Email atau password salah.',
    'auth/wrong-password': 'Email atau password salah.',
    'auth/user-not-found': 'Email atau password salah.',
    'auth/invalid-email': 'Alamat email tidak valid.',
    'auth/email-already-in-use': 'Email ini sudah punya akun. Masuk, atau pakai Lupa password.',
    'auth/weak-password': 'Password terlalu lemah. Pakai yang lebih panjang.',
    'auth/password-does-not-meet-requirements': 'Password belum memenuhi syarat keamanan. Pakai yang lebih panjang, dengan huruf besar, huruf kecil, dan angka.',
    'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.',
    'auth/user-disabled': 'Akun ini dinonaktifkan. Hubungi admin tim.',
    'auth/network-request-failed': 'Tidak tersambung ke server. Periksa koneksi internet.'
  };
  const message = e => MESSAGES[e?.code] || 'Belum berhasil. Coba lagi sebentar lagi.';

  // ---------- Halaman masuk ----------
  const password = (id, label, auto, hint = '') => `<label for="${id}">${label}${hint && `<small>${hint}</small>`}</label>
    <div class="pw"><input id="${id}" type="password" autocomplete="${auto}" required ${auto === 'new-password' ? `minlength="${MIN}"` : ''}><button type="button" class="lk" data-show="${id}" aria-label="Tampilkan password">Lihat</button></div>`;
  const email = '<label for="a-email">Email</label><input id="a-email" type="email" autocomplete="username" required>';
  const PAGES = {
    masuk: () => `<h2>Masuk</h2><form>${email}${password('a-pass', 'Password', 'current-password')}
      <button class="b p">Masuk</button></form>
      <div class="row sb"><button class="lk" data-go="lupa">Lupa password</button><button class="lk" data-go="daftar">Buat akun</button></div>`,
    daftar: () => `<h2>Buat akun</h2><p>Setelah mendaftar, akun harus disetujui admin tim sebelum bisa membuka data.</p>
      <form><label for="a-id">ID<small>Nama yang terlihat oleh tim, misalnya Budi_01. Huruf, angka, titik, garis, tanpa spasi.</small></label>
      <input id="a-id" autocomplete="nickname" required minlength="3" maxlength="30" pattern="[A-Za-z0-9_.\\-]{3,30}">
      ${email}${password('a-pass', 'Password', 'new-password', `Minimal ${MIN} karakter. Jangan pakai password dari akun lain.`)}${password('a-pass2', 'Ulangi password', 'new-password')}
      <button class="b p">Buat akun</button></form><button class="lk" data-go="masuk">Sudah punya akun? Masuk</button>`,
    lupa: () => `<h2>Lupa password</h2><p>Masukkan email akun Anda. Kami kirim tautan untuk membuat password baru.</p>
      <form>${email}<button class="b p">Kirim tautan</button></form><button class="lk" data-go="masuk">Kembali ke halaman masuk</button>`,
    verifikasi: () => `<h2>Periksa email Anda</h2><p>Buka tautan verifikasi yang dikirim ke <b id="a-to"></b>, lalu kembali ke halaman ini. Periksa juga folder spam.</p>
      <div class="row"><button class="b p" data-check>Saya sudah verifikasi</button><button class="b" data-resend>Kirim ulang</button></div><button class="lk" data-out>Pakai akun lain</button>`,
    menunggu: () => `<h2>Menunggu persetujuan</h2><p>Akun Anda sudah terdaftar. Hubungi admin tim agar disetujui. Halaman ini terbuka sendiri setelah itu.</p><button class="lk" data-out>Pakai akun lain</button>`,
    ditolak: () => `<h2>Akses ditutup</h2><p>Akun ini tidak punya akses ke data tim. Hubungi admin tim jika ini keliru.</p><button class="lk" data-out>Pakai akun lain</button>`
  };
  let page = '';
  const say = (text, bad) => { const m = el('a-msg'); m.textContent = text; m.className = bad ? 'warn' : ''; };
  const show = (name, text = '') => {
    page = name;
    document.body.classList.add('locked');
    el('auth').hidden = false;
    el('auth').innerHTML = PAGES[name]() + '<p id="a-msg" role="status"></p>';
    if (name === 'verifikasi') el('a-to').textContent = auth.currentUser.email;
    say(text);
  };

  const submit = {
    async masuk() { await auth.signInWithEmailAndPassword(el('a-email').value.trim(), el('a-pass').value); },
    async daftar() {
      const id = el('a-id').value.trim();
      if (!ID.test(id)) return say('ID harus 3 sampai 30 karakter tanpa spasi.', true);
      if (el('a-pass').value !== el('a-pass2').value) return say('Kedua password belum sama.', true);
      const { user } = await auth.createUserWithEmailAndPassword(el('a-email').value.trim(), el('a-pass').value);
      await user.updateProfile({ displayName: id });
      await user.sendEmailVerification();
    },
    async lupa() {
      try { await auth.sendPasswordResetEmail(el('a-email').value.trim()); }
      catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
      // Pesan sama untuk semua email, supaya orang luar tidak bisa menebak siapa yang terdaftar.
      show('masuk', 'Jika email itu terdaftar, tautan sudah dikirim. Periksa juga folder spam.');
    }
  };
  const busy = async (button, fn) => {
    button.disabled = true;
    try { await fn(); } catch (e) { if (el('a-msg')) say(message(e), true); }
    button.disabled = false;
  };
  const signOut = () => auth.signOut().then(() => location.reload());

  // ---------- Penyimpanan bersama ----------
  function shared(store, user, role) {
    const cache = Object.fromEntries(SHARED.map(c => [c, new Map()]));
    let team = null;
    const doc = path => {
      const r = fs.doc(path);
      return {
        id: r.id,
        set: data => r.set(data),
        // Firestore mengganti seluruh isi peta; tulis per kunci supaya centang anggota lain tidak hilang.
        update: change => r.update(Object.fromEntries(Object.entries(change).flatMap(([k, v]) =>
          isObject(v) ? Object.entries(v).map(([k2, v2]) => [k + '.' + k2, v2]) : [[k, v]]))),
        delete: () => r.delete(),
        onSnapshot: (fn, bad) => r.onSnapshot(s => { if (path === 'atur/tim') team = s.exists ? s.data() : null; fn({ exists: s.exists, data: () => s.data() }); }, bad)
      };
    };
    const db = {
      doc: path => path.startsWith('foto/') ? store.db.doc(path) : doc(path),
      collection(name) {
        if (name === 'foto') return store.db.collection(name);
        return {
          doc: () => doc(name + '/' + fs.collection(name).doc().id),
          onSnapshot: (fn, bad) => fs.collection(name).onSnapshot(s => {
            cache[name] = new Map(s.docs.map(d => [d.id, d.data()]));
            fn({ docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })) });
          }, bad)
        };
      }
    };
    const current = path => { const [c, id] = path.split('/'); return path === 'atur/tim' ? team : cache[c]?.get(id); };
    const stamp = d => d.diubah || d.dibuat || 0;
    // Penghapusan dari berkas cadangan sengaja tidak diterapkan ke data bersama.
    const push = async records => {
      const list = records.filter(r => !r.hapus && !r.path.startsWith('foto/') && (!current(r.path) || stamp(r.data) > stamp(current(r.path))));
      for (let i = 0; i < list.length; i += 400) {
        const b = fs.batch();
        list.slice(i, i + 400).forEach(r => b.set(fs.doc(r.path), r.data));
        await b.commit();
      }
      return list.length;
    };
    const isPhoto = r => r.path.startsWith('foto/');
    return {
      db, assets: store.assets, downloads: store.downloads, shared: true, role, name: user.displayName || user.email, signOut,
      roles: ROLES,
      accounts: role === 'admin' ? {
        self: user.uid,
        onSnapshot: (fn, bad) => fs.collection('akun').onSnapshot(s => fn(s.docs.map(d => ({ ...d.data(), id: d.id }))), bad),
        setRole: (uid, peran) => fs.doc('akun/' + uid).update({ peran })
      } : null,
      oldNotes: () => store.records().filter(r => !r.hapus && !isPhoto(r)).length,
      moveOld: () => push(store.records()),
      backup: () => store.pack([
        ...store.records().filter(isPhoto),
        ...SHARED.flatMap(c => [...cache[c]].map(([id, data]) => ({ path: c + '/' + id, data }))),
        ...(team ? [{ path: 'atur/tim', data: team }] : [])
      ]),
      async merge(text) {
        const b = store.parse(text);
        return await push(b.records) + await store.apply(b.records.filter(isPhoto), b.files);
      }
    };
  }

  async function start(store) {
    const config = window.SATGAS_FIREBASE;
    if (!config) { document.body.classList.remove('locked'); return { ...store, shared: false }; }
    document.body.classList.add('locked');
    for (const f of ['app', 'auth', 'firestore']) await script(`vendor/firebase-${f}-compat.js`);
    firebase.initializeApp(config);
    auth = firebase.auth(); fs = firebase.firestore();
    auth.languageCode = 'id';
    if (config.emulator && location.hostname === 'localhost') {
      auth.useEmulator('http://localhost:9099', { disableWarnings: true });
      fs.useEmulator('localhost', 8080);
    }

    el('auth').addEventListener('submit', e => { e.preventDefault(); busy(e.target.querySelector('.p'), submit[page]); });
    return new Promise(done => {
      let stop = () => {}, opened = false;
      const watch = user => {
        stop();
        const own = fs.doc('akun/' + user.uid);
        stop = own.onSnapshot(s => {
          if (!s.exists) {
            if (s.metadata.fromCache) return;
            if (opened) return location.reload();
            const id = ID.test(user.displayName || '') ? user.displayName : 'anggota-' + user.uid.slice(0, 6);
            own.set({ nama: id, email: user.email, peran: 'menunggu', dibuat: Date.now() }).catch(e => show('menunggu', message(e)));
            return;
          }
          const role = s.data().peran;
          // Peran hanya sah bila datang dari server, bukan dari perubahan lokal yang belum diterima.
          if (s.metadata.hasPendingWrites && ACTIVE.includes(role)) return;
          if (opened) { if (role !== opened) location.reload(); return; }
          if (!ACTIVE.includes(role)) return show(role === 'ditolak' ? 'ditolak' : 'menunggu');
          opened = role;
          el('auth').hidden = true; el('auth').innerHTML = '';
          document.body.classList.remove('locked');
          done(shared(store, user, role));
        }, e => { if (opened) location.reload(); else show('menunggu', message(e)); });
      };
      const recheck = async () => {
        const user = auth.currentUser;
        await user.reload();
        if (!user.emailVerified) return false;
        await user.getIdToken(true);
        watch(user);
        return true;
      };
      el('auth').addEventListener('click', e => {
        const b = e.target.closest('button'), d = b?.dataset;
        if (!b) return;
        if (d.go) show(d.go);
        else if (d.show) { const i = el(d.show), see = i.type === 'password'; i.type = see ? 'text' : 'password'; b.textContent = see ? 'Tutup' : 'Lihat'; }
        else if ('out' in d) signOut();
        else if ('check' in d) busy(b, async () => { if (!await recheck()) say('Email belum terverifikasi. Buka tautannya dulu.', true); });
        else if ('resend' in d) busy(b, async () => { await auth.currentUser.sendEmailVerification(); say('Email verifikasi dikirim ulang.'); });
      });
      addEventListener('focus', () => { if (page === 'verifikasi' && !opened && auth.currentUser) recheck().catch(() => {}); });
      auth.onAuthStateChanged(user => {
        if (opened) { if (!user) location.reload(); return; }
        if (!user) { stop(); if (page !== 'masuk') show('masuk'); }
        else if (!user.emailVerified) show('verifikasi');
        else watch(user);
      });
    });
  }

  return { start };
})();
