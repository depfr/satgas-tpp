// Peta Kota Surabaya: batas wilayah, peta dasar, titik kegiatan, dan pemilih titik lokasi.
// Leaflet dan data wilayah baru dimuat saat dibutuhkan supaya halaman lain tetap ringan di HP.
const peta = (() => {
  const EOX = '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> oleh EOX IT Services GmbH (berisi data Copernicus Sentinel 2025 yang dimodifikasi), CC BY-NC-SA 4.0';
  const OSM = '© kontributor <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  // Alamat baru di sini juga harus ditambahkan ke img-src pada index.html.
  const DASAR = {
    jalan: { nama: 'Peta jalan', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19, attribution: OSM },
    satelit: { nama: 'Satelit', url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg', maxNativeZoom: 14, attribution: EOX, gelap: true },
    topografi: { nama: 'Topografi', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', maxNativeZoom: 17, attribution: OSM + ', SRTM, gaya © <a href="https://opentopomap.org" target="_blank" rel="noopener">OpenTopoMap</a> (CC BY-SA)' },
    kemanusiaan: { nama: 'Fasilitas umum', url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', maxNativeZoom: 19, attribution: OSM + ', gaya Humanitarian OSM Team, server OSM France' },
    polos: { nama: 'Batas wilayah saja' }
  };
  const PUSAT = [-7.275, 112.72];
  const RAMP = ['#d6e4f2', '#a9c6e0', '#739fc6', '#41729f', '#1f4670'];

  const script = src => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: no })));
  const once = fn => { let p; return () => p ??= fn().catch(e => { p = null; throw e; }); };
  const muatWilayah = once(() => script('wilayah.js').then(() => window.WILAYAH));
  const muatLeaflet = once(async () => {
    await new Promise((ok, no) => document.head.prepend(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/leaflet.css', onload: ok, onerror: no })));
    await script('vendor/leaflet.js');
    window.L.Control.Attribution.prototype.options.prefix = false;
  });
  const siap = () => Promise.all([muatWilayah(), muatLeaflet()]);

  // ---------- Wilayah ----------
  const kunci = s => String(s || '').toLowerCase().replace(/^\s*(kecamatan|kelurahan|kec|kel|desa)\b\.?/, '').replace(/[^a-z]/g, '');
  const diCincin = (ring, y, x) => {
    let ada = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [yi, xi] = ring[i], [yj, xj] = ring[j];
      if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ada = !ada;
    }
    return ada;
  };
  const di = (bidang, y, x) => bidang.some(p => diCincin(p[0], y, x) && !p.slice(1).some(h => diCincin(h, y, x)));
  const cari = (lat, lng) => {
    for (const kec of window.WILAYAH || []) for (const kel of kec.kel) if (di(kel.b, lat, lng)) return { kec, kel };
    return null;
  };
  const punyaTitik = k => typeof k.lat === 'number' && typeof k.lng === 'number';
  // Titik di peta didahulukan. Tanpa titik, nama kecamatan yang ditulis tim dicocokkan.
  const wilayah = k => {
    if (punyaTitik(k)) return cari(k.lat, k.lng);
    if (!/surabaya/i.test(k.kabupaten || '')) return null;
    const kec = (window.WILAYAH || []).find(w => kunci(w.n) === kunci(k.kecamatan));
    return kec ? { kec, kel: kec.kel.find(d => kunci(d.n) === kunci(k.desa)) } : null;
  };
  const penduduk = w => (w.kel || [w]).reduce((n, d) => n + d.lp[0] + d.lp[1], 0);

  // ---------- Komponen peta ----------
  const dasar = (map, id) => {
    const d = DASAR[id] || DASAR.jalan;
    map.dasar?.remove();
    map.dasar = d.url ? L.tileLayer(d.url, { maxZoom: 19, ...d }).addTo(map) : null;
    map.getContainer().classList.toggle('gelap', !!d.gelap);
  };
  const buat = (el, view, opsi) => {
    const map = L.map(el, { ...opsi, zoomControl: false, minZoom: 9, maxZoom: 19 }).setView(view?.c || PUSAT, view?.z || 11);
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Perbesar', zoomOutTitle: 'Perkecil' }).addTo(map);
    return map;
  };
  const batas = (map, onPick) => {
    const kel = L.layerGroup(), kec = L.layerGroup(), nama = L.layerGroup().addTo(map), bidang = new Map();
    const tambah = (w, induk, group) => {
      const p = L.polygon(w.b, { className: induk ? 'bkel' : 'bkec', fillOpacity: 0, interactive: !!onPick && !!induk }).addTo(group);
      if (onPick && induk) p.on('click', e => { L.DomEvent.stopPropagation(e); onPick(map.getZoom() >= 13 ? w : induk, e.latlng); });
      bidang.set(w.k, p);
    };
    window.WILAYAH.forEach(w => { w.kel.forEach(d => tambah(d, w, kel)); tambah(w, null, kec); });
    kel.addTo(map); kec.addTo(map);
    // Nama yang bertumpuk disembunyikan; perbesar peta untuk memunculkannya.
    const label = () => {
      nama.clearLayers();
      const rinci = map.getZoom() >= 14, pakai = [], lihat = map.getBounds().pad(.1);
      map.getContainer().classList.toggle('rinci', map.getZoom() >= 13);
      const taruh = (w, kls) => {
        if (!lihat.contains(w.t)) return;
        const c = map.latLngToContainerPoint(w.t), l = w.n.length * (kls === 'nkec' ? 3.9 : 3.5) + 4, t = 9;
        if (pakai.some(b => Math.abs(b.x - c.x) < b.l + l && Math.abs(b.y - c.y) < b.t + t)) return;
        pakai.push({ x: c.x, y: c.y, l, t });
        const isi = document.createElement('span'); isi.textContent = w.n;
        L.marker(w.t, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'nw ' + kls, html: isi, iconSize: [0, 0] }) }).addTo(nama);
      };
      if (rinci) window.WILAYAH.forEach(w => w.kel.forEach(d => taruh(d, 'nkel')));
      else [...window.WILAYAH].sort((a, b) => b.luas - a.luas).forEach(w => taruh(w, 'nkec'));
    };
    map.on('moveend', label); label();
    return { bidang };
  };

  // GPS hanya dibaca setelah tombol ditekan, paling lama 15 detik, lalu dimatikan.
  const gps = (onFix, onEnd) => {
    if (!navigator.geolocation) { onEnd('Browser ini tidak mendukung GPS. Pilih titiknya di peta.'); return () => {}; }
    let best = null, done = false;
    const stop = (msg, kode) => { if (done) return; done = true; navigator.geolocation.clearWatch(id); clearTimeout(timer); onEnd(msg, kode); };
    const id = navigator.geolocation.watchPosition(p => {
      if (done) return;
      const a = { lat: p.coords.latitude, lng: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) };
      if (!best || a.akurasi < best.akurasi) { best = a; onFix(a); }
      if (a.akurasi <= 15) stop();
    }, e => e.code === 1 ? stop('', 'ditolak') : best ? stop() : e.code === 2 ? stop('', 'mati') : stop('Lokasi GPS belum didapat. Coba di tempat terbuka, atau pilih titiknya di peta.'),
    { enableHighAccuracy: true, timeout: 14000, maximumAge: 0 });
    let timer;
    const batasi = ms => { clearTimeout(timer); if (!done) timer = setTimeout(() => stop(best ? '' : 'Lokasi GPS belum didapat. Coba di tempat terbuka, atau pilih titiknya di peta.'), ms); };
    batasi(15000);
    // Selama permintaan izin perangkat masih terbuka, batas 15 detik belum berjalan.
    navigator.permissions?.query({ name: 'geolocation' }).then(s => {
      if (s.state !== 'prompt') return;
      batasi(60000);
      s.onchange = () => batasi(15000);
    }).catch(() => {});
    return () => stop();
  };

  // Animasi zoom dihentikan dulu, supaya Leaflet tidak menyentuh peta yang sudah ditutup.
  const lepas = map => { map.stop(); map._animatingZoom = false; map.remove(); };

  // ---------- Halaman peta ----------
  let ingat = null;
  const layar = (el, { pilih, mulai }) => {
    const map = buat(el, ingat), titik = L.layerGroup(), bat = batas(map, pilih);
    titik.addTo(map);
    let aku = null, terpilih = null, henti = () => {};
    map.on('moveend', () => { ingat = { c: map.getCenter(), z: map.getZoom() }; });
    const semua = () => map.fitBounds(L.latLngBounds(window.WILAYAH.flatMap(w => w.kel.map(d => d.t))), { padding: [16, 16] });
    if (!ingat) semua();
    dasar(map, mulai);
    const sorot = w => {
      if (terpilih) bat.bidang.get(terpilih)?.getElement()?.classList.remove('pilih');
      terpilih = w?.k;
      const p = w && bat.bidang.get(w.k);
      if (p) { p.getElement()?.classList.add('pilih'); p.bringToFront(); }
      return p;
    };
    return {
      map, sorot,
      dasar: id => dasar(map, id),
      tuju: w => { const p = sorot(w); if (p) map.fitBounds(p.getBounds(), { padding: [20, 20] }); else semua(); },
      kegiatan(list, isi) {
        titik.clearLayers();
        list.forEach(k => {
          const i = document.createElement('i'); i.style.setProperty('--c', k.warna);
          const m = L.marker([k.lat, k.lng], { title: k.judul, alt: k.judul, riseOnHover: true, icon: L.divIcon({ className: 'pin', html: i, iconSize: [40, 44], iconAnchor: [20, 38], popupAnchor: [0, -30] }) });
          m.bindPopup(() => isi(k), { maxWidth: 260, autoPanPadding: [30, 30] }).addTo(titik); m.idk = k.id;
        });
      },
      buka(id) { titik.eachLayer(m => { if (m.idk === id) { map.setView(m.getLatLng(), Math.max(map.getZoom(), 15)); m.openPopup(); } }); },
      warna(nilai) { // nilai: Map kode kecamatan ke angka, atau null
        const v = nilai ? [...nilai.values()].filter(x => x > 0).sort((a, b) => a - b) : [], beda = [...new Set(v)];
        const ambang = beda.length <= 5 ? beda : [0, .2, .4, .6, .8].map(q => v[Math.floor(q * v.length)]);
        const kelas = x => ambang.filter(a => x >= a).length - 1, r = i => RAMP[ambang.length < 5 ? Math.round((i + 1) * 4 / ambang.length) : i];
        window.WILAYAH.forEach(w => { const x = nilai?.get(w.k) || 0; bat.bidang.get(w.k).setStyle({ fillColor: x ? r(kelas(x)) : '#fff', fillOpacity: x ? .68 : 0 }); });
        return ambang.map((a, i) => ({ dari: a, sampai: ambang[i + 1], warna: r(i) }));
      },
      lokasiku(onEnd) {
        henti(); aku?.remove(); aku = null;
        henti = gps(a => {
          aku?.remove();
          aku = L.layerGroup([L.circle([a.lat, a.lng], { radius: a.akurasi, className: 'aku' }), L.circleMarker([a.lat, a.lng], { radius: 8, className: 'akut' })]).addTo(map);
          map.setView([a.lat, a.lng], 16);
        }, onEnd);
      },
      ukur: () => map.invalidateSize(),
      buang() { henti(); lepas(map); }
    };
  };

  // Tanda ada di tengah; peta yang digeser. Lebih mudah dengan jari daripada menyeret pin kecil.
  const pemilih = (el, { titik, mulai, ubah }) => {
    const map = buat(el, titik ? { c: [titik.lat, titik.lng], z: 17 } : ingat, { scrollWheelZoom: 'center', touchZoom: 'center', doubleClickZoom: 'center' });
    dasar(map, mulai); batas(map, null);
    let henti = () => {}, otomatis = false, nilai = titik ? { ...titik } : null, asal = map.getCenter();
    const set = v => { nilai = v; ubah(v, cari(v.lat, v.lng)); };
    if (nilai) ubah(nilai, cari(nilai.lat, nilai.lng));
    // Memperbesar peta tidak menggeser titik; hanya pergeseran nyata yang dihitung.
    const geser = () => {
      const c = map.getCenter();
      if (otomatis || map.latLngToContainerPoint(asal).distanceTo(map.latLngToContainerPoint(c)) < 2) return;
      asal = c; set({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6), titik: 'peta', akurasi: '' });
    };
    map.on('dragstart', () => henti()).on('moveend', geser);
    map.on('click', e => { henti(); map.panTo(e.latlng, { animate: false }); });
    return {
      nilai: () => nilai,
      dasar: id => dasar(map, id),
      gps(onEnd) {
        henti();
        henti = gps(a => {
          otomatis = true; map.setView([a.lat, a.lng], 17, { animate: false }); otomatis = false; asal = map.getCenter();
          set({ lat: +a.lat.toFixed(6), lng: +a.lng.toFixed(6), titik: 'gps', akurasi: a.akurasi });
        }, onEnd);
      },
      buang() { henti(); lepas(map); }
    };
  };

  return { siap, muatWilayah, wilayah, penduduk, punyaTitik, layar, pemilih, DASAR };
})();
