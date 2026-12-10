(function () {
  var CSS = 'flex:none;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#9aa0cf;font:600 15px "Hind Siliguri",sans-serif;padding:8px 14px;border-radius:12px;text-decoration:none;white-space:nowrap';
  function add(id, href, text) {
    var n = document.getElementById('nav');
    if (!n || n.querySelector('#' + id)) return;
    var a = document.createElement('a');
    a.id = id; a.href = href; a.textContent = text; a.style.cssText = CSS;
    n.appendChild(a);
  }
  function all() { add('gm-link', '/admin-games', '🎮 গেম'); add('of-link', '/admin-offers', '🧩 অফার'); }
  all();
  var nv = document.getElementById('nav');
  if (nv) new MutationObserver(all).observe(nv, { childList: true });
})();
