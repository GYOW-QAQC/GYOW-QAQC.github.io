/* QAQC Hub rail, shared by the tool pages (owned by the hub, edit only here).
   Use in a tool page, right after <body>:
     <script src="/hub-rail.js" data-cat="staff"></script>
   data-cat = the tool's category on the hub: staff, all or ref (marks it in the rail).
   Desktop (901px and up): collapsed rail on the left, opens on hover and pushes the page.
   Tablet and phone: no rail; the tool's own top bar links back to the hub. */
(function () {
  'use strict';
  if (document.getElementById('hubRail')) return;
  const me = document.currentScript;
  const cat = (me && me.dataset.cat) || '';

  const P = {
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    staff: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.3"/><path d="M18 14.3c1.8.8 3 2.6 3 4.7"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    ext: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
  const item = (href, icon, label, on, ext) =>
    `<a class="hr-item${on ? ' on' : ''}" href="${href}" title="${label}${ext ? ' (opens in a new tab)' : ''}"${ext ? ' target="_blank" rel="noopener"' : ''}>${ico(icon)}<span class="hr-lbl">${label}</span></a>`;

  const css = `
  .hub-rail { display: none; }
  @media (min-width: 901px) {
    body { padding-left: 60px !important; transition: padding-left .18s ease; }
    body:has(.hub-rail:hover) { padding-left: 256px !important; }
    .hub-rail { position: fixed; left: 0; top: 0; height: 100vh; width: 60px; background: #00485a; z-index: 1000; display: flex; flex-direction: column;
      overflow: hidden; transition: width .18s ease; font-family: 'Montserrat', "Segoe UI", system-ui, sans-serif; }
    .hub-rail:hover { width: 256px; }
    .hub-rail .hr-brand { height: 62px; display: flex; align-items: center; gap: 12px; padding: 0 14px; border-bottom: 1px solid rgba(255, 255, 255, .16); flex: none; text-decoration: none; }
    .hub-rail .hr-brand img { width: 32px; height: 32px; flex: none; }
    .hub-rail .hr-btxt { color: #fff; font-weight: 800; font-size: 13px; letter-spacing: .02em; white-space: nowrap; }
    .hub-rail .hr-list { flex: 1 1 auto; display: flex; flex-direction: column; padding: 8px 0; overflow-y: auto; overflow-x: hidden; }
    .hub-rail .hr-item { position: relative; height: 46px; display: flex; align-items: center; gap: 14px; padding: 0 18px; flex: none;
      color: rgba(255, 255, 255, .62); text-decoration: none; white-space: nowrap; }
    .hub-rail .hr-item svg { width: 22px; height: 22px; flex: none; stroke: currentColor; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
    .hub-rail .hr-lbl { font-size: 13px; font-weight: 600; }
    .hub-rail .hr-item:hover { color: #fff; background: rgba(255, 255, 255, .07); }
    .hub-rail .hr-item.on { color: #fff; }
    .hub-rail .hr-item.on::before { content: ""; position: absolute; left: 0; top: 8px; bottom: 8px; width: 3px; border-radius: 0 3px 3px 0; background: #C3942C; }
    .hub-rail .hr-item.on svg { stroke: #C3942C; }
    .hub-rail .hr-sep { height: 1px; background: rgba(255, 255, 255, .32); margin: 10px 14px; flex: none; }
    .hub-rail .hr-grp { font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: rgba(255, 255, 255, .4);
      white-space: nowrap; overflow: hidden; flex: none; height: 0; padding: 0 18px; }
    .hub-rail .hr-btxt, .hub-rail .hr-lbl, .hub-rail .hr-grp { opacity: 0; transition: opacity .15s; }
    .hub-rail:hover .hr-btxt, .hub-rail:hover .hr-lbl, .hub-rail:hover .hr-grp { opacity: 1; }
    .hub-rail:hover .hr-grp { height: auto; padding: 6px 18px 4px; }
  }`;

  const st = document.createElement('style');
  st.id = 'hubRailStyle';
  st.textContent = css;
  document.head.appendChild(st);

  const nav = document.createElement('nav');
  nav.className = 'hub-rail';
  nav.id = 'hubRail';
  nav.setAttribute('aria-label', 'QAQC Hub');
  nav.innerHTML =
    `<a class="hr-brand" href="/" title="QAQC Hub"><img src="/img/logo-320.webp" alt="QA/QC Oko Gold logo" width="32" height="32"><span class="hr-btxt">QAQC Hub</span></a>` +
    '<div class="hr-list">' +
      item('/', 'grid', 'All tools', false) +
      item('/#staff', 'staff', 'QA/QC Staff Only', cat === 'staff') +
      item('/#all', 'users', 'All users', cat === 'all') +
      item('/#ref', 'book', 'Reference', cat === 'ref') +
      '<div class="hr-sep"></div><div class="hr-grp">Links</div>' +
      item('https://gminingventures.sharepoint.com/sites/OKO-QAQC/Documents%20partages/QAQC%20Dashboards/CONFIG/QAQC_Control_Center.html', 'ext', 'QA/QC Control Center', false, true) +
      item('https://gminingventures.sharepoint.com/sites/OKO-QAQC', 'folder', 'OKO-QAQC SharePoint', false, true) +
    '</div>';
  document.body.insertBefore(nav, document.body.firstChild);
})();
