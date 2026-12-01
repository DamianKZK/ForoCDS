/* admin-consultas.js — panel de administración, pestaña "Consultas" (RF6).
   Lista las consultas con filtro por estado y categoría, y marca las que siguen
   sin respuesta para darles seguimiento. Usa GET /api/posts y GET /api/categorias. */
(function () {
  'use strict';
  if (!window.Foro || !Foro.session.id || !Foro.session.isAdmin) return;

  var el = Foro.el;
  var $stats = document.getElementById('c-stats');
  var $estado = document.getElementById('c-estado');
  var $cat = document.getElementById('c-cat');
  var $search = document.getElementById('c-search');
  var $msg = document.getElementById('c-msg');
  var $list = document.getElementById('c-list');
  var $panelC = document.getElementById('panel-consultas');
  var $panelU = document.getElementById('panel-usuarios');

  var state = { posts: [], cats: [], status: 'loading' };

  /* ---------- Pestañas Consultas / Usuarios ---------- */
  function showPanel(name) {
    document.querySelectorAll('[data-panel]').forEach(function (t) {
      t.setAttribute('aria-selected', String(t.getAttribute('data-panel') === name));
    });
    $panelC.hidden = name !== 'consultas';
    $panelU.hidden = name !== 'usuarios';
    // "hidden" no gana a display:flex en línea, así que se alterna también el display.
    $panelC.style.display = name === 'consultas' ? 'flex' : 'none';
    $panelU.style.display = name === 'usuarios' ? 'flex' : 'none';
  }
  document.querySelectorAll('[data-panel]').forEach(function (t) {
    t.addEventListener('click', function () { showPanel(t.getAttribute('data-panel')); });
  });
  showPanel('consultas');

  /* ---------- Carga ---------- */
  function load() {
    Promise.all([Foro.request('/api/categorias'), Foro.request('/api/posts')])
      .then(function (res) {
        state.cats = (Array.isArray(res[0]) ? res[0] : []).map(Foro.normalizeCategory);
        state.posts = (Array.isArray(res[1]) ? res[1] : []).map(function (p) { return Foro.normalizePost(p, state.cats); });
        state.status = 'ok';
        fillCats();
        render();
      })
      .catch(function (err) {
        if (err.status === 401) { Foro.session.clear(); window.location.replace('index.html'); return; }
        state.status = 'error';
        $msg.textContent = err.message || 'No pudimos cargar las consultas.';
        $msg.className = 'form-msg form-msg--error';
        render();
      });
  }

  function fillCats() {
    $cat.replaceChildren.apply($cat, [el('option', { value: 'todas', text: 'Todas las categorías' })].concat(
      state.cats.map(function (c) { return el('option', { value: c.nombre, text: c.nombre }); })
    ));
  }

  /* ---------- Filtros y orden ---------- */
  function time(p) {
    var d = Foro.parseDate(p.fecha);
    return d ? d.getTime() : 0;
  }
  function sinRespuesta(p) { return !p.resuelta && p.comentarios === 0; }

  function visible() {
    var estado = $estado.value, cat = $cat.value, q = $search.value.trim().toLowerCase();
    var list = state.posts.filter(function (p) {
      if (estado === 'pendientes' && p.resuelta) return false;
      if (estado === 'sin_respuesta' && !sinRespuesta(p)) return false;
      if (estado === 'resueltas' && !p.resuelta) return false;
      if (cat !== 'todas' && p.categoria !== cat) return false;
      if (q && (p.titulo + ' ' + p.contenido + ' ' + p.autor).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    // Seguimiento: primero las que llevan más tiempo esperando, y entre ellas las que no tienen respuesta.
    list.sort(function (a, b) {
      if (estado === 'resueltas' || estado === 'todas') return time(b) - time(a);
      if (sinRespuesta(a) !== sinRespuesta(b)) return sinRespuesta(a) ? -1 : 1;
      return time(a) - time(b);
    });
    return list;
  }

  /* ---------- Render ---------- */
  function renderStats() {
    var pend = state.posts.filter(function (p) { return !p.resuelta; });
    var sin = state.posts.filter(sinRespuesta);
    var res = state.posts.filter(function (p) { return p.resuelta; });
    function tile(n, label, alert) {
      return el('div', { class: 'stat-tile' + (alert && n > 0 ? ' stat-tile--alert' : '') }, el('b', { text: String(n) }), el('span', { text: label }));
    }
    $stats.replaceChildren(
      tile(pend.length, 'Pendientes', false),
      tile(sin.length, 'Sin respuesta', true),
      tile(res.length, 'Resueltas', false),
      tile(state.posts.length, 'Total de consultas', false)
    );
  }

  function card(p) {
    var wait = Foro.timeAgo(p.fecha);
    var badges = [];
    if (sinRespuesta(p)) badges.push(el('span', { class: 'pill pill--sinresp', text: 'Sin respuesta' }));
    badges.push(el('span', { class: 'pill ' + (p.resuelta ? 'pill--res' : 'pill--pend'), text: p.resuelta ? 'Resuelta' : 'Pendiente' }));

    return el('a', { class: 'post-card' + (p.destacado ? ' post-card--destacado' : ''), href: 'post.html?id=' + encodeURIComponent(p.id) },
      el('span', { class: 'avatar avatar--md', text: Foro.initial(p.autor) }),
      el('div', { class: 'post-card__body' },
        el('div', { class: 'post-card__top' },
          el('span', { class: 'post-card__who' }, el('b', { text: p.autor }), ' · ' + (p.resuelta ? wait : 'esperando desde ' + wait)),
          el('span', { style: 'display:inline-flex;gap:8px;align-items:center' }, badges)
        ),
        el('h3', { text: p.titulo }),
        el('p', { text: p.contenido }),
        el('div', { class: 'post-card__foot' },
          el('span', { class: 'pill pill--cat ' + Foro.catClass(p.categoria), text: p.categoria }),
          el('span', { class: 'post-card__spacer' }),
          el('span', { class: 'stat', title: 'Respuestas' }, Foro.icon('chat'), String(p.comentarios === null ? 0 : p.comentarios))
        )
      )
    );
  }

  function render() {
    $list.setAttribute('aria-busy', String(state.status === 'loading'));
    if (state.status === 'loading') {
      $list.replaceChildren(el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' }));
      return;
    }
    if (state.status === 'error') { $list.replaceChildren(); return; }
    renderStats();
    var items = visible();
    if (!items.length) {
      $list.replaceChildren(el('div', { class: 'state-box' },
        el('h3', { text: 'Nada por atender' }),
        el('p', { text: 'No hay consultas con estos filtros.' })
      ));
      return;
    }
    $list.replaceChildren.apply($list, items.map(card));
  }

  [$estado, $cat].forEach(function (f) { f.addEventListener('change', render); });
  $search.addEventListener('input', render);
  render();
  load();
})();
