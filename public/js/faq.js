document.addEventListener('DOMContentLoaded', () => {
  const btnVolver = document.getElementById('btnVolver');
  if (btnVolver) {
    btnVolver.addEventListener('click', () => {
      // Si hay historial previo, regresa a la página anterior; de lo contrario, va a foro.html
      if (document.referrer && window.history.length > 1) {
        window.history.back();
      } else {
        window.location.href = 'foro.html';
      }
    });
  }

  // Lógica del buscador de FAQs (incluye las que se cargan desde la base de datos)
  const searchInput = document.getElementById('faqSearch');
  const noResultsMsg = document.getElementById('noResults');

  // RF3/RF4: consultas que el comité/coordinadores agregaron a preguntas frecuentes.
  // Se añaden después de las fijas; si la API falla, la página sigue mostrando las fijas.
  const lista = document.getElementById('faqList');
  if (lista && window.Foro) {
    Foro.request('/api/posts/faq')
      .then(data => {
        (Array.isArray(data) ? data : []).forEach(f => {
          if (!f.respuesta) return;
          const el = Foro.el;
          const quien = f.respuesta_autor
            ? 'Respuesta oficial de ' + f.respuesta_autor + (Foro.CONFIG.CARGO_LABEL[f.respuesta_cargo] ? ' (' + Foro.CONFIG.CARGO_LABEL[f.respuesta_cargo] + ')' : '')
            : 'Respuesta oficial';
          lista.append(
            el('details', { class: 'faq-item' },
              el('summary', { class: 'faq-pregunta', text: f.titulo }),
              el('div', { class: 'faq-respuesta' },
                el('p', { text: f.respuesta }),
                el('p', { style: 'font-size:13px;opacity:.7;margin-top:8px' }, quien + ' · ',
                  el('a', { href: 'post.html?id=' + encodeURIComponent(f.id), text: 'Ver la consulta' }))
              )
            )
          );
        });
        if (searchInput && searchInput.value) searchInput.dispatchEvent(new Event('input'));
      })
      .catch(() => { /* sin API: solo las preguntas fijas */ });
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const query = searchInput.value.toLowerCase().trim();
      const items = document.querySelectorAll('.faq-item');
      let coincidencias = 0;

      items.forEach(item => {
        const pregunta = item.querySelector('.faq-pregunta').textContent.toLowerCase();
        const respuesta = item.querySelector('.faq-respuesta').textContent.toLowerCase();

        if (pregunta.includes(query) || respuesta.includes(query)) {
          item.style.display = 'block';
          coincidencias++;
          if (query.length > 2) item.open = true;
        } else {
          item.style.display = 'none';
          item.open = false;
        }
      });

      if (noResultsMsg) {
        noResultsMsg.style.display = (coincidencias === 0 && query !== '') ? 'block' : 'none';
      }
    });
  }
});