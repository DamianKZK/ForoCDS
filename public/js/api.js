/* ==========================================================================
   api.js — utilidades compartidas por todas las pantallas.
   Expone window.Foro con: CONFIG, sesión, llamadas a la API, normalizadores,
   y helpers de DOM. Si tu backend usa otros nombres de campo o rutas, el único
   archivo que hay que tocar es este (CONFIG y las funciones normalize*).
   ========================================================================== */
(function () {
  'use strict';

  var CONFIG = {
    // Mismo origen que el que sirve public/. Cambia solo si la API vive en otro host.
    API_BASE: '',
    // Claves de localStorage donde se guarda la "sesión" actual.
    STORAGE_ID: 'usuarioId',
    STORAGE_NAME: 'nombre',
    STORAGE_TOKEN: 'token',
    STORAGE_ROL: 'rol',
    STORAGE_CARGO: 'cargo',
    STORAGE_SAVED_EMAIL: 'foro_saved_email', 
    // Etiqueta que se muestra para cada rol de la tabla usuarios (los 'usuario' no llevan etiqueta).
    ROL_LABEL: { moderador: 'Comité', admin: 'Administración' },
    // Etiqueta que se muestra junto al nombre según el cargo.
    CARGO_LABEL: { comite: 'Comité', coordinador: 'Coordinador' },
    // Jerarquía de las respuestas oficiales: mayor número = aparece primero.
    // Para invertir el orden, intercambia los números de comite y coordinador.
    CARGO_RANK: { coordinador: 3, comite: 2 },
    // Ruta para borrar un comentario.
    deleteCommentUrl: function (id) { return '/api/comentarios/' + encodeURIComponent(id); }
  };

  /* ---------- Sesión ---------- */
  function store(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  var session = {
    get id() { return store(CONFIG.STORAGE_ID); },
    get nombre() { return store(CONFIG.STORAGE_NAME) || 'Usuario'; },
    get token() { return store(CONFIG.STORAGE_TOKEN); },
    get rol() { return store(CONFIG.STORAGE_ROL) || 'usuario'; },
    get cargo() { return store(CONFIG.STORAGE_CARGO); },
    // Solo sirve para mostrar u ocultar botones. La seguridad real la valida el servidor.
    get isAdmin() { return this.rol === 'admin'; },
    save: function (id, nombre, extra) {
      var e = extra || {};
      try {
        localStorage.setItem(CONFIG.STORAGE_ID, String(id));
        localStorage.setItem(CONFIG.STORAGE_NAME, nombre || '');
        localStorage.setItem(CONFIG.STORAGE_TOKEN, e.token || '');
        localStorage.setItem(CONFIG.STORAGE_ROL, e.rol || 'usuario');
        localStorage.setItem(CONFIG.STORAGE_CARGO, e.cargo || '');
      } catch (err) { /* ignorar */ }
    },
    clear: function () {
      try {
        [CONFIG.STORAGE_ID, CONFIG.STORAGE_NAME, CONFIG.STORAGE_TOKEN,
         CONFIG.STORAGE_ROL, CONFIG.STORAGE_CARGO].forEach(function (k) {
          localStorage.removeItem(k);
        });
      } catch (err) { /* ignorar */ }
    }
  };
   //guardar email
   function getSavedEmail() {
    return store(CONFIG.STORAGE_SAVED_EMAIL) || '';
  }

  function saveEmail(value) {
    try { 
    var clean = String(value || '').trim();
      if (clean) {
      localStorage.setItem(CONFIG.STORAGE_SAVED_EMAIL, clean);
      }
    } catch (err) { /* ignorar */ }
  }

  function requireSession() {
    if (!session.id) {
      window.location.replace('index.html');
      return false;
    }
    return true;
  }

  /* ---------- Llamadas HTTP ---------- */
  function request(path, options) {
    var opts = options || {};
    if (session.token) {
      opts.headers = Object.assign({}, opts.headers, { Authorization: 'Bearer ' + session.token });
    }
    return fetch(CONFIG.API_BASE + path, opts).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        if (text) {
          try { data = JSON.parse(text); } catch (e) { data = text; }
        }
        if (!res.ok) {
          var msg = (data && typeof data === 'object' && (data.mensaje || data.error || data.message)) ||
            'Error ' + res.status;
          // Sesión vencida o sin token: se limpia y se manda al login (el login mismo no cuenta).
          if (res.status === 401 && path !== '/api/login') {
            session.clear();
            window.location.replace('index.html');
          }
          var err = new Error(msg);
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }
  function jsonOptions(method, body) {
    return {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    };
  }

  /* ---------- Normalizadores (aceptan varios nombres de campo comunes) ---------- */
  function pick() {
    for (var i = 0; i < arguments.length; i++) {
      var v = arguments[i];
      if (v !== undefined && v !== null && v !== '' && typeof v !== 'object') return v;
    }
    return null;
  }
  function toNumber(v) {
    var n = Number(v);
    return v === null || v === undefined || isNaN(n) ? null : n;
  }

  function normalizeCategory(r) {
    return { id: r.id, nombre: String(pick(r.nombre, r.name) || 'General') };
  }

  function normalizePost(r, cats) {
    var catId = pick(r.categoria_id, r.categoriaId);
    var cat = (cats || []).filter(function (c) { return String(c.id) === String(catId); })[0];
    var comentarios = pick(r.total_comentarios, r.comentarios_count, r.num_comentarios, r.comentarios_total);
    if (comentarios === null && Array.isArray(r.comentarios)) comentarios = r.comentarios.length;
    return {
      id: r.id,
      usuarioId: pick(r.usuario_id, r.usuarioId),
      categoriaId: catId,
      categoria: String(pick(r.categoria_nombre, r.categoria) || (cat && cat.nombre) || 'General'),
      titulo: String(r.titulo || ''),
      contenido: String(r.contenido || ''),
      imagen: pick(r.imagen_url, r.imagen),
      resuelta: String(r.estado || '').toLowerCase() === 'resuelta',
      fecha: pick(r.fecha_creacion, r.fecha),
      vistas: toNumber(r.vistas) || 0,
      comentarios: toNumber(comentarios),
      autor: String(pick(r.autor_nombre, r.usuario_nombre, r.nombre_usuario, r.autor, r.nombre) || 'Usuario'),
      autorRol: String(r.autor_rol || 'usuario').toLowerCase(),
      autorCargo: r.autor_cargo || null,
      likes: toNumber(r.total_likes) || 0,
      liked: Number(r.liked) === 1,
      destacado: Number(r.destacado) === 1,
      enFaq: Number(r.en_faq) === 1
    };
  }

  function normalizeComment(r) {
    var rol = String(pick(r.rol, r.usuario_rol, r.rol_usuario, r.autor_rol) || 'usuario').toLowerCase();
    return {
      id: r.id,
      usuarioId: pick(r.usuario_id, r.usuarioId),
      contenido: String(r.contenido || ''),
      fecha: pick(r.fecha_creacion, r.fecha),
      autor: String(pick(r.autor_nombre, r.usuario_nombre, r.nombre_usuario, r.autor, r.nombre) || 'Usuario'),
      rol: rol,
      oficial: rol !== 'usuario' && !!CONFIG.ROL_LABEL[rol],
      cargo: pick(r.autor_cargo, r.cargo),
      rank: CONFIG.CARGO_RANK[pick(r.autor_cargo, r.cargo)] || (rol !== 'usuario' && !!CONFIG.ROL_LABEL[rol] ? 1 : 0),
      rolLabel: CONFIG.CARGO_LABEL[pick(r.autor_cargo, r.cargo)] || CONFIG.ROL_LABEL[rol] || null
    };
  }

  /* ---------- Fechas ---------- */
  function parseDate(value) {
    if (!value) return null;
    var d = new Date(String(value).replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d;
  }
  function timeAgo(value) {
    var d = parseDate(value);
    if (!d) return '';
    var s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
    if (s < 60) return 'ahora';
    var m = Math.floor(s / 60);
    if (m < 60) return 'hace ' + m + ' min';
    var h = Math.floor(m / 60);
    if (h < 24) return 'hace ' + h + ' h';
    var days = Math.floor(h / 24);
    if (days < 7) return 'hace ' + days + (days === 1 ? ' día' : ' días');
    return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /* ---------- Texto ---------- */
  function slug(text) {
    return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  // Iniciales para el avatar: "Juana Peres" -> "JP". Con una sola palabra, una letra.
  function initial(name) {
    var words = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    var first = Array.from(words[0])[0];
    var last = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
    return (first + last).toUpperCase();
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function imageUrl(path) {
    if (!path) return null;
    return /^(https?:)?\/\//.test(path) || path.charAt(0) === '/' ? path : '/' + path;
  }

  /* ---------- DOM (siempre textContent: el contenido de usuarios nunca se interpreta como HTML) ---------- */
  var ICONS = {
    chat: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    heart: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    heartFill: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    checkLg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };
  function icon(name) {
    var span = document.createElement('span');
    span.style.display = 'inline-flex';
    span.innerHTML = ICONS[name] || '';
    return span;
  }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    var a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.indexOf('on') === 0) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var kids = [].concat(arguments[i]);
      for (var j = 0; j < kids.length; j++) {
        var c = kids[j];
        if (c === null || c === undefined || c === false) continue;
        node.append(c.nodeType ? c : document.createTextNode(String(c)));
      }
    }
    return node;
  }

  /* ---------- Likes ---------- */
  // Botón de like de un post. Alterna con POST /api/posts/:id/like y se repinta solo.
  function likeButton(p) {
    var btn = el('button', { class: 'stat stat--like', type: 'button' });
    function paint() {
      btn.setAttribute('aria-pressed', String(!!p.liked));
      btn.setAttribute('aria-label', (p.liked ? 'Quitar like' : 'Dar like') + '. Likes: ' + p.likes);
      btn.title = p.liked ? 'Quitar like' : 'Dar like';
      btn.replaceChildren(icon(p.liked ? 'heartFill' : 'heart'), String(p.likes));
    }
    btn.addEventListener('click', function (e) {
      // El botón vive dentro de tarjetas que son enlaces: no debe abrir el post.
      e.preventDefault();
      e.stopPropagation();
      btn.disabled = true;
      request('/api/posts/' + encodeURIComponent(p.id) + '/like', { method: 'POST' })
        .then(function (d) { p.liked = !!d.liked; p.likes = Number(d.total_likes) || 0; paint(); })
        .catch(function (err) { window.alert(err.message || 'No pudimos registrar tu like.'); })
        .then(function () { btn.disabled = false; });
    });
    paint();
    return btn;
  }

  /* ---------- Color por categoría (puntos del menú y etiquetas) ---------- */
  var CAT_COLORS = {
    'tramites': 1, 'dudas': 2, 'ayuda-dudas': 2, 'anuncios': 3, 'informacion-academica': 4,
    'aulas': 5, 'documentos': 6, 'becas': 7, 'general': 8, 'otro': 8
  };
  // Devuelve "cat-N": N fijo para las categorías conocidas y estable (por nombre) para las nuevas.
  function catClass(name) {
    var s = slug(name);
    var n = CAT_COLORS[s];
    if (!n) {
      var h = 0;
      for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
      n = (h % 7) + 1;
    }
    return 'cat-' + n;
  }

  /* ---------- Barra superior (menú de usuario y notificaciones) ---------- */
  function initTopbar() {
    var nameEl = document.getElementById('user-name');
    var initEl = document.getElementById('user-initial');
    var btn = document.getElementById('user-btn');
    var panel = document.getElementById('user-panel');
    var logout = document.getElementById('logout');

    var notifBtn = document.getElementById('notif-btn');
    var notifPanel = document.getElementById('notif-panel');
    var notifBadge = document.getElementById('notif-badge');
    var notifList = document.getElementById('notif-list');

    if (nameEl) nameEl.textContent = session.nombre;
    if (initEl) initEl.textContent = initial(session.nombre);

    if (btn && panel) {
      // Enlaces del menú: historial personal (todos) y panel de administración (solo admins).
      if (logout) {
        if (!document.querySelector('#user-panel a[href="historial.html"]')) {
          panel.insertBefore(el('a', { class: 'usermenu__item', href: 'historial.html', role: 'menuitem', text: 'Mis consultas' }), logout);
        }
        if (session.isAdmin) {
          panel.insertBefore(el('a', { class: 'usermenu__item', href: 'admin.html', role: 'menuitem', text: 'Administración' }), logout);
        }
      }

      function closeUserMenu() {
        panel.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      }

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = panel.hidden;
        if (notifPanel && notifBtn) {
          notifPanel.hidden = true;
          notifBtn.setAttribute('aria-expanded', 'false');
        }
        panel.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
      });
      document.addEventListener('click', function (e) { if (!panel.contains(e.target)) closeUserMenu(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeUserMenu(); });

      if (logout) {
        logout.addEventListener('click', function () {
          session.clear();
          window.location.href = 'index.html';
        });
      }
    }

    // --- Notificaciones in-app ---
    if (notifBtn && notifPanel && notifList && session.token) {
      function closeNotif() {
        notifPanel.hidden = true;
        notifBtn.setAttribute('aria-expanded', 'false');
      }

      notifBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = notifPanel.hidden;
        if (panel && btn) {
          panel.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
        }
        notifPanel.hidden = !open;
        notifBtn.setAttribute('aria-expanded', String(open));
      });
      document.addEventListener('click', function (e) { if (!notifPanel.contains(e.target)) closeNotif(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNotif(); });

      request('/api/notificaciones').then(function (items) {
        if (!Array.isArray(items) || items.length === 0) return;

        var noLeidas = items.filter(function (n) { return Number(n.leida) === 0; }).length;
        if (notifBadge) {
          notifBadge.textContent = noLeidas;
          notifBadge.hidden = noLeidas === 0;
        }

        notifList.replaceChildren();
        items.forEach(function (n) {
          var leida = Number(n.leida) === 1;
          var item = el('a', {
            class: 'usermenu__item',
            href: 'post.html?id=' + encodeURIComponent(n.post_id),
            role: 'menuitem',
            style: 'flex-direction:column; align-items:flex-start; gap:4px; padding:10px 12px; border-bottom:1px solid var(--border); opacity:' + (leida ? '0.65' : '1'),
            onclick: function () {
              if (!leida) {
                request('/api/notificaciones/' + encodeURIComponent(n.id) + '/leer', { method: 'PUT' }).catch(function () {});
              }
            }
          },
            el('span', { style: 'white-space:normal; font-weight:' + (leida ? '400' : '600'), text: n.mensaje }),
            el('small', { style: 'color:var(--muted); font-size:12px;', text: timeAgo(n.fecha_creacion) })
          );
          notifList.appendChild(item);
        });
      }).catch(function () { /* ignorar si falla silenciosamente */ });
    }
  }

  window.Foro = {
    CONFIG: CONFIG,
    session: session,
    getSavedEmail: getSavedEmail,
    saveEmail: saveEmail,
    requireSession: requireSession,
    request: request,
    jsonOptions: jsonOptions,
    normalizeCategory: normalizeCategory,
    normalizePost: normalizePost,
    normalizeComment: normalizeComment,
    timeAgo: timeAgo,
    parseDate: parseDate,
    slug: slug,
    initial: initial,
    plural: plural,
    imageUrl: imageUrl,
    icon: icon,
    likeButton: likeButton,
    catClass: catClass,
    el: el,
    initTopbar: initTopbar
  };
})();
