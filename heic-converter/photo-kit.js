/* Photo kit, shared by heic-converter/ and photo-names/.
   HEIC to JPG (in a worker), ZIP builder (stored, no compression), and the ways to hand
   files back: download, save to a folder (desktop Edge/Chrome), share sheet (phone/tablet).
   Everything runs in this browser. No photo is sent to any server. */
(function () {
  'use strict';
  const BASE = new URL('.', document.currentScript.src).href;

  /* ---------- HEIC detection ---------- */
  const HEIF_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'];
  async function isHeic(file) {
    if (/\.(heic|heif)$/i.test(file.name) || /image\/hei[cf]/i.test(file.type)) return true;
    try {
      const b = new Uint8Array(await file.slice(0, 32).arrayBuffer());
      const s = String.fromCharCode.apply(null, b);
      if (s.substr(4, 4) !== 'ftyp') return false;
      return HEIF_BRANDS.indexOf(s.substr(8, 4)) >= 0 || /hei[cx]|hev[cx]/.test(s.substr(16));
    } catch (e) { return false; }
  }

  /* ---------- HEIC to JPG, one photo at a time (memory on phones) ---------- */
  let worker = null, seq = 0, chain = Promise.resolve();
  const waiting = new Map();
  function getWorker() {
    if (!worker) {
      worker = new Worker(BASE + 'heic-worker.js');
      worker.onmessage = (ev) => { const p = waiting.get(ev.data.id); if (p) { waiting.delete(ev.data.id); p(ev.data); } };
      worker.onerror = (ev) => {
        const msg = (ev && ev.message) || 'Decoder failed to start';
        waiting.forEach((p, id) => p({ id, ok: false, error: msg }));
        waiting.clear(); worker = null;
      };
    }
    return worker;
  }
  function rgbaToJpeg(r, quality) {
    const cv = document.createElement('canvas');
    cv.width = r.w; cv.height = r.h;
    cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.rgba), r.w, r.h), 0, 0);
    return new Promise((res, rej) => cv.toBlob((b) => { cv.width = cv.height = 0; b ? res(b) : rej(new Error('JPG encoding failed')); }, 'image/jpeg', quality));
  }
  function heicToJpeg(file, quality) {
    quality = quality || 0.9;
    const job = chain.then(async () => {
      const buf = await file.arrayBuffer();
      const id = ++seq;
      const r = await new Promise((res) => { waiting.set(id, res); getWorker().postMessage({ id, buf, quality }, [buf]); });
      if (!r.ok) throw new Error(r.error);
      const blob = r.jpeg || await rgbaToJpeg(r, quality);
      return { blob, thumb: r.thumb || null, w: r.w, h: r.h };
    });
    chain = job.catch(() => {});
    return job;
  }

  /* ---------- ZIP (stored entries, UTF-8 names) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8, c) { c = c ^ 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function blobCrc(blob) {
    let c = 0; const step = 8 << 20;
    for (let o = 0; o < blob.size; o += step) c = crc32(new Uint8Array(await blob.slice(o, o + step).arrayBuffer()), c);
    return c;
  }
  async function makeZip(entries) {
    const enc = new TextEncoder(), parts = [], central = [];
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    let off = 0;
    for (const e of entries) {
      const name = enc.encode(e.name), data = e.blob, crc = await blobCrc(data), size = data.size;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
      h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(c.buffer, name);
      off += 30 + name.length + size;
    }
    const cdSize = central.reduce((s, p) => s + (p.byteLength || 0), 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
    return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
  }

  /* ---------- hand files back ---------- */
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const canPickFolder = typeof window.showDirectoryPicker === 'function';
  /* Writes into a folder the user picks. Never overwrites: an existing name is reported as skipped. */
  async function saveToFolder(entries) {
    const dir = await window.showDirectoryPicker({ mode: 'readwrite' });
    const res = { saved: [], skipped: [], failed: [] };
    for (const e of entries) {
      try {
        let exists = true;
        try { await dir.getFileHandle(e.name); } catch (x) { exists = false; }
        if (exists) { res.skipped.push(e.name); continue; }
        const fh = await dir.getFileHandle(e.name, { create: true });
        const w = await fh.createWritable(); await w.write(e.blob); await w.close();
        res.saved.push(e.name);
      } catch (x) { res.failed.push(e.name); }
    }
    res.folder = dir.name;
    return res;
  }
  function asFiles(entries) { return entries.map((e) => new File([e.blob], e.name, { type: e.blob.type || 'application/octet-stream' })); }
  function canShare(entries) {
    try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: asFiles(entries.slice(0, 1)) })); } catch (e) { return false; }
  }
  async function share(entries) { await navigator.share({ files: asFiles(entries) }); }
  /* phones and tablets: share sheet first, then ZIP; desktop: ZIP and folder */
  const isTouch = window.matchMedia('(pointer: coarse)').matches;

  function fmtSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function stamp(d) { d = d || new Date(); const p = (x) => String(x).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); }

  window.PhotoKit = { isHeic, heicToJpeg, makeZip, download, canPickFolder, saveToFolder, canShare, share, isTouch, fmtSize, stamp };

  /* offline: each tool registers the service worker of its own folder (passed as data-sw).
     The HEIC worker lives in /heic-converter/ and is matched to that folder's service worker,
     so that one is always registered too (it caches the decoder). */
  const sw = document.currentScript.dataset.sw;
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => {
      const kitSw = BASE + 'sw.js';
      navigator.serviceWorker.register(kitSw, { scope: BASE }).catch(() => {});
      if (sw && new URL(sw, location.href).href !== kitSw) navigator.serviceWorker.register(sw).catch(() => {});
    });
  }
})();
