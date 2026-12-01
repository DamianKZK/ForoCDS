/* post.js — detalle de una publicación (post.html?id=...)
   Endpoints: GET /api/posts/:id, PUT /api/posts/:id/resolver,
              POST /api/comentarios, DELETE /api/comentarios/:id */
(function () {
  'use strict';
  if (!Foro.requireSession()) return;
  Foro.initTopbar();

  var el = Foro.el;
  var postId = new URLSearchParams(window.location.search).get('id');

  var $root = document.getElementById('post-root');
  var $answers = document.getElementById('answers');
  var $count = document.getElementById('answers-count');
  var $comments = document.getElementById('comments');
  var $form = document.getElementById('comment-form');
  var $body = document.getElementById('c-body');
  var $submit = document.getElementById('c-submit');
  var $error = document.getElementById('c-error');
  var $resolvedNote = document.getElementById('c-resolved');

  var current = null; // { post, comments }

  /* ---------- Carga ---------- */
  function showError(title, text, retry) {
    $answers.hidden = true;
    $root.setAttribute('aria-busy', 'false');
    $root.replaceChildren(el('div', { class: 'state-box state-box--solid', role: 'alert' },
      el('h3', { text: title }),
      el('p', { text: text }),
      retry ? el('button', { class: 'btn btn--primary', type: 'button', text: 'Reintentar', onclick: load }) : null
    ));
  }

  function load() {
    if (!postId) {
      showError('No encontramos esta publicación', 'El enlace no incluye un identificador válido.', false);
      return;
    }
    $root.setAttribute('aria-busy', 'true');
    $root.replaceChildren(el('div', { class: 'skeleton', style: 'height:360px' }));

    Promise.all([
      Foro.request('/api/posts/' + encodeURIComponent(postId)),
      Foro.request('/api/categorias').catch(function () { return []; })
    ]).then(function (res) {
      var data = res[0] || {};
      var cats = (Array.isArray(res[1]) ? res[1] : []).map(Foro.normalizeCategory);
      var rawPost = data.post || data;
      var rawComments = data.comentarios || rawPost.comentarios || [];
      current = {
        post: Foro.normalizePost(rawPost, cats),
        comments: (Array.isArray(rawComments) ? rawComments : []).map(Foro.normalizeComment)
      };
      document.title = current.post.titulo + ' · Foro CUCEI';
      render();
    }).catch(function (err) {
      if (err.status === 404) showError('No encontramos esta publicación', 'Puede que se haya eliminado.', false);
      else showError('No pudimos cargar la publicación', 'Revisa tu conexión e inténtalo de nuevo.', true);
    });
  }

  /* ---------- Render ---------- */
  function categoryPill(name) {
    return el('span', { class: 'pill pill--cat ' + Foro.catClass(name), text: name });
  }

  // Etiqueta verde con el cargo (Comité / Coordinador) junto al nombre.
  function cargoBadge(cargo) {
    var label = Foro.CONFIG.CARGO_LABEL[cargo];
    return label ? el('span', { class: 'pill pill--staff pill--' + cargo, text: label }) : null;
  }

  // Botones de moderación: destacar (solo admin) y eliminar (admin o dueño del post).
  function adminPanel(p, isAuthor) {
    var isAdmin = Foro.session.isAdmin;
    if (!isAdmin && !isAuthor) return null;
    var buttons = [];

    if (isAdmin) {
      var fav = el('button', {
        class: 'btn btn--primary',
        type: 'button',
        text: p.destacado ? 'Quitar destacado' : 'Destacar post'
      });
      fav.addEventListener('click', function () {
        fav.disabled = true;
        var accion = p.destacado ? 'quitar-destacado' : 'destacar';
        Foro.request('/api/posts/' + encodeURIComponent(p.id) + '/' + accion, { method: 'PUT' })
          .then(load)
          .catch(function (err) {
            fav.disabled = false;
            window.alert(err.message || 'No pudimos cambiar el destacado.');
          });
      });
      buttons.push(fav);

      // RF4: agregar la consulta (ya respondida) al listado de preguntas frecuentes.
      var tieneOficial = current.comments.some(function (c) { return c.oficial; });
      var faq = el('button', {
        class: 'btn btn--primary',
        type: 'button',
        text: p.enFaq ? 'Quitar de preguntas frecuentes' : 'Agregar a preguntas frecuentes'
      });
      if (!p.enFaq && !tieneOficial) {
        faq.disabled = true;
        faq.title = 'Primero responde esta consulta como coordinador o comité.';
      }
      faq.addEventListener('click', function () {
        faq.disabled = true;
        var accion = p.enFaq ? 'quitar-faq' : 'faq';
        Foro.request('/api/posts/' + encodeURIComponent(p.id) + '/' + accion, { method: 'PUT' })
          .then(load)
          .catch(function (err) {
            faq.disabled = false;
            window.alert(err.message || 'No pudimos actualizar preguntas frecuentes.');
          });
      });
      buttons.push(faq);
    }

    var del = el('button', { class: 'link-danger', type: 'button', text: 'Eliminar post' });
    del.addEventListener('click', function () {
      if (!window.confirm('¿Eliminar este post? Dejará de verse en el foro.')) return;
      del.disabled = true;
      Foro.request('/api/posts/' + encodeURIComponent(p.id), { method: 'DELETE' })
        .then(function () { window.location.href = 'foro.html'; })
        .catch(function (err) {
          del.disabled = false;
          window.alert(err.message || 'No pudimos eliminar el post.');
        });
    });
    buttons.push(del);

    return el('div', { class: 'resolve-panel' },
      el('p', { text: isAdmin ? 'Opciones de administración' : 'Opciones de tu publicación' }),
      buttons
    );
  }

  function renderArticle() {
    var p = current.post;
    var isAuthor = String(p.usuarioId) === String(Foro.session.id);

    var parts = [];
    if (p.resuelta) {
      parts.push(el('div', { class: 'article__banner', role: 'status' }, Foro.icon('checkLg'), 'Este post ya está resuelto'));
    }

    var body = [
      el('div', { class: 'article__top' },
        categoryPill(p.categoria),
        p.destacado ? el('span', { class: 'pill pill--destacado', text: 'Destacado' }) : null,
        p.enFaq ? el('span', { class: 'pill pill--outline', text: 'En preguntas frecuentes' }) : null,
        el('span', { class: 'pill ' + (p.resuelta ? 'pill--res' : 'pill--pend'), text: p.resuelta ? 'Resuelta' : 'Pendiente' })
      ),
      el('h1', { text: p.titulo }),
      el('div', { class: 'article__meta' },
        el('span', { class: 'avatar avatar--lg', text: Foro.initial(p.autor) }),
        el('span', { text: p.autor }),
        cargoBadge(p.autorCargo),
        el('span', { text: '· ' + Foro.timeAgo(p.fecha) }),
        Foro.likeButton(p)
      ),
      el('p', { class: 'article__text', text: p.contenido })
    ];

    var img = Foro.imageUrl(p.imagen);
    if (img) body.push(el('img', { class: 'article__img', src: img, alt: 'Imagen de la publicación', loading: 'lazy' }));

    var isStaff = Foro.session.isAdmin;
    var hint = p.resuelta
      ? (isAuthor ? 'Marcaste este post como resuelto.' : 'Este post ya está marcado como resuelto.')
      : (isAuthor ? 'Tú, como autor, decides si tu duda ya quedó resuelta.'
        : (isStaff ? 'Como administrador puedes marcar esta consulta como resuelta cuando ya esté atendida.'
          : 'Solo quien publicó la duda o un administrador la marca como resuelta.'));
    var panel = [el('p', { text: hint })];
    if ((isAuthor || isStaff) && !p.resuelta) {
      var btn = el('button', { class: 'btn btn--primary', type: 'button', text: 'Marcar como resuelto' });
      btn.addEventListener('click', function () {
        btn.disabled = true;
        btn.textContent = 'Guardando…';
        Foro.request('/api/posts/' + encodeURIComponent(p.id) + '/resolver',
          Foro.jsonOptions('PUT', { usuario_id: Foro.session.id }))
          .then(load)
          .catch(function (err) {
            btn.disabled = false;
            btn.textContent = 'Marcar como resuelto';
            window.alert(err.message || 'No pudimos marcar el post como resuelto.');
          });
      });
      panel.push(btn);
    }
    body.push(el('div', { class: 'resolve-panel' }, panel));
    body.push(adminPanel(p, isAuthor));

    parts.push(el('div', { class: 'article__body' }, body));
    $root.setAttribute('aria-busy', 'false');
    $root.replaceChildren(el('article', { class: 'article' + (p.resuelta ? ' is-resolved' : '') }, parts));
  }

  function commentTime(c) {
    var d = Foro.parseDate(c.fecha);
    return d ? d.getTime() : 0;
  }

  function commentCard(c) {
    var p = current.post;
    var mine = String(c.usuarioId) === String(Foro.session.id);
    var who = [el('b', { text: c.autor })];

    if (!c.oficial) who.push(el('span', { class: 'pill pill--outline', text: 'Estudiante' }));
    if (String(c.usuarioId) === String(p.usuarioId)) who.push(el('span', { class: 'pill pill--author', text: 'Autor' }));
    who.push(el('span', { text: '· ' + Foro.timeAgo(c.fecha) }));

    var actions = el('div');
    function showDelete() {
      var del = el('button', { class: 'link-danger', type: 'button', text: 'Eliminar' });
      del.addEventListener('click', showConfirm);
      actions.replaceChildren(del);
    }
    function showConfirm() {
      var no = el('button', { class: 'btn-no', type: 'button', text: 'Cancelar' });
      var yes = el('button', { class: 'btn-yes', type: 'button', text: 'Sí, eliminar' });
      no.addEventListener('click', showDelete);
      yes.addEventListener('click', function () {
        yes.disabled = true;
        Foro.request(Foro.CONFIG.deleteCommentUrl(c.id),
          Foro.jsonOptions('DELETE', { usuario_id: Foro.session.id }))
          .then(load)
          .catch(function (err) {
            yes.disabled = false;
            window.alert(err.message || 'No pudimos eliminar el comentario.');
          });
      });
      actions.replaceChildren(el('div', { class: 'confirm', role: 'alertdialog', 'aria-label': 'Confirmar eliminación' },
        el('span', { text: '¿Eliminar este comentario?' }), no, yes));
      no.focus();
    }
    if (mine || Foro.session.isAdmin) showDelete();

    return el('div', { class: 'comment' + (c.oficial ? ' comment--staff' + (c.cargo ? ' comment--' + c.cargo : '') : '') },
      el('span', { class: 'avatar-wrap' },
        el('span', { class: 'avatar', text: Foro.initial(c.autor) }),
        c.oficial ? el('span', { class: 'avatar-check', 'aria-hidden': 'true' }, Foro.icon('check')) : null
      ),
      el('div', { class: 'comment__main' },
        c.oficial ? el('div', { class: 'comment__role' }, (c.rolLabel || 'Oficial') + ' · Respuesta oficial') : null,
        el('div', { class: 'comment__head' }, el('div', { class: 'comment__who' }, who), actions),
        el('p', { class: 'comment__text', text: c.contenido })
      )
    );
  }

  function renderComments() {
    var list = current.comments.slice().sort(function (a, b) {
      if (a.rank !== b.rank) return b.rank - a.rank; // coordinador, comité, otros oficiales, estudiantes
      return (commentTime(a) - commentTime(b)) || (Number(a.id) - Number(b.id));
    });
    $count.textContent = String(list.length);
    $answers.hidden = false;
    $resolvedNote.hidden = !current.post.resuelta;

    if (!list.length) {
      $comments.replaceChildren(el('div', { class: 'state-box' },
        el('h3', { text: 'Aún no hay respuestas' }),
        el('p', { text: 'Sé la primera persona en responder.' })
      ));
      return;
    }
    $comments.replaceChildren.apply($comments, list.map(commentCard));
  }

  function render() {
    renderArticle();
    renderComments();
  }

  /* ---------- Nueva respuesta ---------- */
  $body.addEventListener('input', function () {
    $error.textContent = '';
    $submit.disabled = $body.value.trim().length === 0;
  });

  $form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = $body.value.trim();
    if (!text || !current) return;
    $submit.disabled = true;
    $submit.textContent = 'Enviando…';
    $error.textContent = '';

    Foro.request('/api/comentarios', Foro.jsonOptions('POST', {
      post_id: current.post.id,
      usuario_id: Foro.session.id,
      contenido: text
    }))
      .then(function () {
        $body.value = '';
        return load();
      })
      .catch(function (err) {
        $error.textContent = err.message || 'No pudimos enviar tu respuesta. Inténtalo de nuevo.';
      })
      .then(function () {
        $submit.textContent = 'Responder';
        $submit.disabled = $body.value.trim().length === 0;
      });
  });

  load();
})();
