/* HEIC decoder worker, shared by heic-converter/ and photo-names/.
   Receives { id, buf: ArrayBuffer, quality } and answers
     { id, ok: true, jpeg: Blob, w, h }            (OffscreenCanvas available)
     { id, ok: true, rgba: ArrayBuffer, w, h }     (fallback: the page encodes)
     { id, ok: false, error }
   Everything runs on this device. Nothing is sent anywhere. */
'use strict';
importScripts('lib/libheif.js');

let ready = null;
function lib() {
  if (!ready) {
    ready = new Promise((resolve, reject) => {
      // the Emscripten factory fills and returns this same object; init can fire before the call returns
      const opts = {
        locateFile: (f) => new URL('lib/' + f, self.location.href).href,
        onRuntimeInitialized: () => resolve(opts),
        onAbort: (e) => reject(new Error('Decoder failed to load: ' + e))
      };
      try { libheif(opts); } catch (e) { reject(e); }
    });
  }
  return ready;
}

async function decode(buf) {
  const M = await lib();
  const dec = new M.HeifDecoder();
  try {
    const imgs = dec.decode(new Uint8Array(buf));
    if (!imgs || !imgs.length) throw new Error('Not a readable HEIC/HEIF file');
    const img = imgs.find((i) => i.is_primary()) || imgs[0];
    const o = await M.heif_js_decode_image2(img.handle, M.heif_colorspace.heif_colorspace_RGB, M.heif_chroma.heif_chroma_interleaved_RGBA);
    if (!o || o.code) throw new Error('Could not decode the image' + (o && o.message ? ': ' + o.message : ''));
    const ch = o.channels.find((c) => c.id == M.heif_channel.heif_channel_interleaved);
    if (!ch) { M.heif_image_release(o.image); throw new Error('Unexpected image layout'); }
    const w = ch.width, h = ch.height, row = w * 4;
    const out = new Uint8ClampedArray(row * h);
    if (ch.stride === row) out.set(ch.data.subarray(0, row * h));
    else for (let y = 0; y < h; y++) out.set(ch.data.subarray(y * ch.stride, y * ch.stride + row), y * row);
    M.heif_image_release(o.image);
    imgs.forEach((i) => i.free());
    return { w, h, out };
  } finally {
    if (dec.decoder) { M.heif_context_free(dec.decoder); dec.decoder = null; }
  }
}

self.onmessage = async (ev) => {
  const { id, buf, quality } = ev.data;
  try {
    const { w, h, out } = await decode(buf);
    if (typeof OffscreenCanvas !== 'undefined') {
      try {
        const cv = new OffscreenCanvas(w, h);
        const ctx = cv.getContext('2d');
        if (ctx && cv.convertToBlob) {
          ctx.putImageData(new ImageData(out, w, h), 0, 0);
          const jpeg = await cv.convertToBlob({ type: 'image/jpeg', quality: quality || 0.9 });
          let thumb = null;
          try {
            const s = Math.min(1, 360 / Math.max(w, h)), tw = Math.round(w * s), th = Math.round(h * s);
            const tc = new OffscreenCanvas(tw, th);
            tc.getContext('2d').drawImage(cv, 0, 0, tw, th);
            thumb = await tc.convertToBlob({ type: 'image/jpeg', quality: 0.75 });
          } catch (x) { thumb = null; }
          self.postMessage({ id, ok: true, jpeg, thumb, w, h });
          return;
        }
      } catch (e) { /* fall through to the page encoder */ }
    }
    self.postMessage({ id, ok: true, rgba: out.buffer, w, h }, [out.buffer]);
  } catch (e) {
    self.postMessage({ id, ok: false, error: (e && e.message) || String(e) });
  }
};
