/* historial.js — "Mis consultas" (RF7): historial de dudas del alumno con las respuestas recibidas.
   Endpoints: GET /api/categorias, GET /api/posts, GET /api/posts/:id (para leer las respuestas). */
(function () {
  'use strict';
  if (!Foro.requireSession()) return;
  Foro.initTopbar();

  var el = Foro.el;
  var $list = document.getElementById('h-list');
  var $summary = document.getElementById('h-summary');
  var $msg = document.getElementById('h-msg');
  var state = { items: [], filter: 'todas', status: 'loading' };

  function time(p) {
    var d = Foro.parseDate(p.fecha);
    return d ? d.getTime() : 0;
  }

  // De los comentarios de un post, devuelve la mejor respuesta oficial (coordinador primero, luego comité).
  function bestOfficial(comments) {
    var oficiales = comments.filter(function (c) { return c.oficial; });
    oficiales.sort(function (a, b) {
      if (a.rank !== b.rank) return b.rank - a.rank;
      return (Foro.parseDate(b.fecha) || 0) - (Foro.parseDate(a.fecha) || 0);
    });
    return oficiales[0] || null;
  }

  function load() {
    state.status = 'loading';
    render();
    Promise.all([Foro.request('/api/categorias'), Foro.request('/api/posts')])
      .then(function (res) {
        var cats = (Array.isArray(res[0]) ? res[0] : []).map(Foro.normalizeCategory);
        var mine = (Array.isArray(res[1]) ? res[1] : [])
          .map(function (p) { return Foro.normalizePost(p, cats); })
          .filter(function (p) { return String(p.usuarioId) === String(Foro.session.id); })
          .sort(function (a, b) { return time(b) - time(a); });

        // Para mostrar las respuestas se lee el detalle de cada consulta propia.
        return Promise.all(mine.map(function (p) {
          return Foro.request('/api/posts/' + encodeURIComponent(p.id))
            .then(function (d) {
              var comments = (Array.isArray(d.comentarios) ? d.comentarios : []).map(Foro.normalizeComment);
              return { post: p, total: comments.length, oficial: bestOfficial(comments), enFaq: Number(d.en_faq) === 1 };
            })
            .catch(function () { return { post: p, total: p.comentarios || 0, oficial: null, enFaq: false }; });
        }));
      })
      .then(function (items) {
        state.items = items;
        state.status = 'ok';
        render();
      })
      .catch(function (err) {
        if (err.status === 401) { Foro.session.clear(); window.location.replace('index.html'); return; }
        state.status = 'error';
        $msg.textContent = err.message || 'No pudimos cargar tu historial.';
        $msg.className = 'form-msg form-msg--error';
        render();
      });
  }

  function card(it) {
    var p = it.post;
    var foot = [
      el('span', { class: 'pill pill--cat ' + Foro.catClass(p.categoria), text: p.categoria }),
      el('span', { class: 'post-card__spacer' }),
      el('span', { class: 'stat', title: 'Respuestas' }, Foro.icon('chat'), String(it.total)),
      el('span', { class: 'stat', title: 'Likes' }, Foro.icon('heart'), String(p.likes))
    ];

    var answer;
    if (it.oficial) {
      answer = el('div', { class: 'post-card__answer' },
        el('b', { text: (it.oficial.rolLabel || 'Oficial') + ' · ' + it.oficial.autor + ' respondió' }),
        el('span', { text: it.oficial.contenido.length > 160 ? it.oficial.contenido.slice(0, 157) + '…' : it.oficial.contenido })
      );
    } else if (it.total > 0) {
      answer = el('div', { class: 'post-card__answer' }, el('b', { text: 'Respuestas de estudiantes' }),
        el('span', { text: 'Todavía no hay respuesta oficial.' }));
    } else {
      answer = el('div', { class: 'post-card__answer' }, el('b', { text: 'Sin respuestas' }),
        el('span', { text: 'Aún nadie responde esta consulta.' }));
    }

    return el('a', { class: 'post-card', href: 'post.html?id=' + encodeURIComponent(p.id) },
      el('span', { class: 'avatar avatar--md', text: Foro.initial(p.autor) }),
      el('div', { class: 'post-card__body' },
        el('div', { class: 'post-card__top' },
          el('span', { class: 'post-card__who' }, el('b', { text: 'Publicada' }), ' · ' + Foro.timeAgo(p.fecha)),
          el('span', { style: 'display:inline-flex;gap:8px;align-items:center' },
            it.enFaq ? el('span', { class: 'pill pill--outline', text: 'En preguntas frecuentes' }) : null,
            el('span', { class: 'pill ' + (p.resuelta ? 'pill--res' : 'pill--pend'), text: p.resuelta ? 'Resuelta' : 'Pendiente' })
          )
        ),
        el('h3', { text: p.titulo }),
        el('p', { text: p.contenido }),
        answer,
        el('div', { class: 'post-card__foot' }, foot)
      )
    );
  }

  function render() {
    $list.setAttribute('aria-busy', String(state.status === 'loading'));
    document.querySelectorAll('[data-filter]').forEach(function (t) {
      t.setAttribute('aria-selected', String(t.getAttribute('data-filter') === state.filter));
    });

    if (state.status === 'loading') {
      $list.replaceChildren(el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' }));
      return;
    }
    if (state.status === 'error') { $list.replaceChildren(); return; }

    var total = state.items.length;
    var resueltas = state.items.filter(function (i) { return i.post.resuelta; }).length;
    $summary.textContent = total
      ? Foro.plural(total, 'consulta', 'consultas') + ' · ' + resueltas + (resueltas === 1 ? ' resuelta' : ' resueltas')
      : '';

    var items = state.items.filter(function (i) {
      if (state.filter === 'pendientes') return !i.post.resuelta;
      if (state.filter === 'resueltas') return i.post.resuelta;
      return true;
    });

    if (!items.length) {
      $list.replaceChildren(el('div', { class: 'state-box' },
        el('h3', { text: total ? 'Nada con este filtro' : 'Todavía no has publicado nada' }),
        el('p', { text: total ? 'Prueba con otro filtro.' : 'Cuando publiques una duda aparecerá aquí con sus respuestas.' }),
        total ? null : el('a', { class: 'btn btn--primary', href: 'foro.html', text: 'Ir al foro' })
      ));
      return;
    }
    $list.replaceChildren.apply($list, items.map(card));
  }

  document.querySelectorAll('[data-filter]').forEach(function (t) {
    t.addEventListener('click', function () { state.filter = t.getAttribute('data-filter'); render(); });
  });

  load();
})();
