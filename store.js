// Penyimpanan di browser (IndexedDB). Dipakai saat website berjalan tanpa login.
const store = (() => {
  const COLLECTIONS = ['kegiatan', 'tugas', 'aspirasi', 'foto', 'anggota'];
  const FILE_TYPES = ['image/jpeg', 'application/pdf'];
  const docs = new Map(); // path -> {path, data, hapus}; hapus = waktu penghapusan
  const urls = new Map(); // id berkas -> object URL
  const listeners = new Set();
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('satgas') : null;
  let idb;

  const fail = code => Object.assign(new Error(code), { code });
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const stamp = r => r.hapus || r.data.diubah || r.data.dibuat || 0;
  const validPath = p => p === 'atur/tim' || (/^[a-z]+\/[A-Za-z0-9_-]{1,64}$/.test(p) && COLLECTIONS.includes(p.split('/')[0]));

  const request = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const transact = fn => new Promise((ok, no) => {
    const t = idb.transaction(['docs', 'files'], 'readwrite');
    t.oncomplete = ok;
    t.onabort = () => no(t.error?.name === 'QuotaExceededError' ? fail('quota_exceeded') : t.error || fail('aborted'));
    fn(t.objectStore('docs'), t.objectStore('files'));
  });

  const load = async () => {
    const t = idb.transaction(['docs', 'files']);
    const [d, k, f] = await Promise.all([
      request(t.objectStore('docs').getAll()),
      request(t.objectStore('files').getAllKeys()),
      request(t.objectStore('files').getAll())
    ]);
    docs.clear();
    d.forEach(r => docs.set(r.path, r));
    k.forEach((id, i) => { if (!urls.has(id)) urls.set(id, URL.createObjectURL(f[i])); });
    for (const [id, u] of urls) if (!k.includes(id)) { URL.revokeObjectURL(u); urls.delete(id); }
  };
  const notify = () => listeners.forEach(fn => fn());
  const changed = () => { notify(); channel?.postMessage(1); };

  const put = async rec => {
    if (!validPath(rec.path)) throw fail('invalid_argument');
    await transact(d => d.put(rec));
    docs.set(rec.path, rec);
    changed();
  };
  // Baca dan tulis dalam satu transaksi supaya tab lain tidak saling menimpa.
  const patch = async (path, change) => {
    let next;
    await transact(d => {
      d.get(path).onsuccess = e => {
        const old = e.target.result;
        if (!old || old.hapus) return;
        const data = { ...old.data };
        for (const [k, v] of Object.entries(change)) data[k] = isObject(v) ? { ...data[k], ...v } : v;
        d.put(next = { path, data });
      };
    });
    if (!next) throw fail('not_found');
    docs.set(path, next);
    changed();
  };

  const doc = path => ({
    id: path.split('/')[1],
    set: data => put({ path, data }),
    update: change => patch(path, change),
    delete: () => put({ path, data: {}, hapus: Date.now() }),
    onSnapshot(fn) {
      const run = () => { const r = docs.get(path), exists = !!r && !r.hapus; fn({ exists, data: () => r.data }); };
      listeners.add(run); run();
    }
  });
  const collection = name => ({
    doc: () => doc(name + '/' + newId()),
    async add(data) { const d = this.doc(); await d.set(data); return d; },
    onSnapshot(fn) {
      const run = () => fn({
        docs: [...docs.values()].filter(r => !r.hapus && r.path.startsWith(name + '/'))
          .map(r => ({ id: r.path.split('/')[1], data: () => r.data }))
      });
      listeners.add(run); run();
    }
  });

  const assets = {
    url: id => urls.get(id) || '',
    async upload(blob) {
      const id = newId();
      await transact((_, f) => f.put(blob, id));
      urls.set(id, URL.createObjectURL(blob));
      return { id };
    },
    async delete(id) {
      await transact((_, f) => f.delete(id));
      if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
    }
  };

  const file = id => request(idb.transaction('files').objectStore('files').get(id));

  const downloads = {
    async save({ filename, data }) {
      const a = document.createElement('a'), u = URL.createObjectURL(data);
      a.href = u; a.download = filename; a.click();
      setTimeout(() => URL.revokeObjectURL(u), 60000);
    }
  };

  const toBase64 = blob => new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
  const fromBase64 = ({ type, isi }) => new Blob([Uint8Array.from(atob(isi), c => c.charCodeAt(0))], { type });

  const allFiles = async () => {
    const t = idb.transaction('files').objectStore('files');
    const [ids, blobs] = await Promise.all([request(t.getAllKeys()), request(t.getAll())]);
    return new Map(ids.map((id, i) => [id, blobs[i]]));
  };
  async function pack(records, files) {
    const berkas = {};
    for (const [id, blob] of files) berkas[id] = { type: blob.type, isi: await toBase64(blob) };
    return new Blob([JSON.stringify({ format: 'satgas-tpp', versi: 1, catatan: records, berkas })], { type: 'application/json' });
  }

  const records = () => [...docs.values()];
  const backup = async () => { await load(); return pack(records(), await allFiles()); };

  // Seluruh isi berkas diperiksa sebelum ada yang ditulis.
  function parse(text) {
    let b;
    const files = new Map();
    try {
      b = JSON.parse(text);
      if (b.format !== 'satgas-tpp' || b.versi !== 1 || !Array.isArray(b.catatan) || !isObject(b.berkas)) throw 0;
      for (const r of b.catatan) {
        if (!isObject(r) || typeof r.path !== 'string' || !validPath(r.path) || !isObject(r.data)) throw 0;
        if (![r.hapus ?? 0, r.data.diubah ?? 0, r.data.dibuat ?? 0].every(Number.isFinite)) throw 0;
        for (const [k, v] of Object.entries(r.data)) {
          const flat = ['string', 'number', 'boolean'].includes(typeof v);
          if (!flat && !(k === 'cek' && isObject(v) && Object.values(v).every(x => typeof x === 'boolean'))) throw 0;
        }
      }
      for (const [id, f] of Object.entries(b.berkas)) {
        if (!/^[a-f0-9]{24}$/.test(id) || !FILE_TYPES.includes(f.type)) throw 0;
        files.set(id, fromBase64(f));
      }
    } catch { throw fail('bad_file'); }
    return { records: b.catatan, files };
  }

  async function apply(list, files) {
    await load();
    const newer = list.filter(r => { const old = docs.get(r.path); return !old || stamp(r) > stamp(old); });
    await transact((d, f) => {
      for (const r of newer) {
        d.put(r.hapus ? { path: r.path, data: {}, hapus: r.hapus } : { path: r.path, data: r.data });
        const old = docs.get(r.path)?.data.asset;
        if (r.hapus && old) f.delete(old);
        if (!r.hapus && files.has(r.data.asset)) f.put(files.get(r.data.asset), r.data.asset);
      }
    });
    await load();
    changed();
    return newer.length;
  }

  const merge = async text => { const b = parse(text); return apply(b.records, b.files); };

  async function open() {
    const r = indexedDB.open('satgas-tpp', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('docs', { keyPath: 'path' }); r.result.createObjectStore('files'); };
    idb = await request(r);
    await load();
    navigator.storage?.persist?.().catch(() => {});
    if (channel) channel.onmessage = () => load().then(notify);
  }

  return { open, db: { doc, collection }, assets, file, newId, downloads, records, pack, parse, apply, backup, merge };
})();
