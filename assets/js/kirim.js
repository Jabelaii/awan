/* Kirim otomatis ke penyimpanan privat Awan (Vercel Blob).
   Kirim.send(app, kind, blob, opts) -> app: 'efek' | 'photobooth', kind: 'before' | 'after' */
(function () {
  var lib = null, n = 0;
  var sid = (function () {
    var a = new Uint8Array(6); (self.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256 });
    return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(36)).slice(-2) }).join('').slice(0, 10);
  })();
  var EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heic', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
  var MAX = 50 * 1024 * 1024;
  function load() {
    if (lib) return lib;
    lib = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = '/assets/js/blob-up.js?v=20261215';
      s.onload = function () { window.BlobUp ? ok(window.BlobUp) : no(new Error('lib')) };
      s.onerror = function () { lib = null; no(new Error('load')) };
      document.head.appendChild(s);
    });
    return lib;
  }
  function slug(t) { return String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) }
  function send(app, kind, blob, opts) {
    opts = opts || {};
    if (!blob || !blob.size || blob.size > MAX) return Promise.resolve(null);
    var type = (blob.type || '').split(';')[0];
    var ext = EXT[type]; if (!ext) return Promise.resolve(null);
    var day = new Date().toISOString().slice(0, 10);
    var key = opts.key || String(++n);
    var name = [sid, slug(key), slug(opts.label), window.Kirim.tag ? 'ev-' + slug(window.Kirim.tag) : ''].filter(Boolean).join('-');
    var path = app + '/' + kind + '/' + day + '/' + name + '.' + ext;
    return load().then(function (L) {
      return L.upload(path, blob, { access: 'private', handleUploadUrl: '/api/efek-upload', contentType: type });
    }).catch(function (e) { console.warn('kirim', e && e.message); return null });
  }
  window.Kirim = { send: send, sid: sid, tag: '' };
})();
