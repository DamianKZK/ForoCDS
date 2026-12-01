/* auth-mode.js — pantalla de acceso (RF1).
   El inicio de sesión es el mismo para todos (la cuenta decide a dónde entra: foro o administración).
   Al REGISTRARSE hay un selector "Usuario | Administrador": en modo Administrador el registro es una
   solicitud de cargo (comité / coordinador) que un administrador debe aprobar. */
(function () {
  'use strict';

  var mode = 'usuario';
  var tab = 'login';

  function $(id) { return document.getElementById(id); }

  function texts() {
    if (tab === 'login') return { title: 'Bienvenido de vuelta', sub: 'Inicia sesión para entrar al foro', notice: '', submit: 'Crear cuenta' };
    if (mode === 'admin') return {
      title: 'Crear cuenta', sub: 'Solicitud de acceso de administrador',
      notice: 'Un administrador revisará tu solicitud. Mientras tanto, entras como usuario.', submit: 'Solicitar acceso'
    };
    return { title: 'Crear cuenta', sub: 'Registro de nuevo usuario', notice: '', submit: 'Crear cuenta' };
  }

  function apply() {
    var col = $('auth-col');
    if (!col) return;
    var t = texts();
    var admin = tab === 'registro' && mode === 'admin';
    col.setAttribute('data-mode', admin ? 'admin' : 'usuario');
    document.querySelectorAll('[data-mode-btn]').forEach(function (b) {
      b.setAttribute('aria-checked', String(b.getAttribute('data-mode-btn') === mode));
    });
    $('auth-title').textContent = t.title;
    $('auth-sub').textContent = t.sub;
    $('auth-badge').hidden = !admin;
    var notice = $('auth-notice');
    notice.textContent = admin ? t.notice : '';
    notice.hidden = !admin;

    var cargo = $('reg-cargo-field');
    if (cargo) cargo.hidden = mode !== 'admin';
    var row = $('reg-row');
    if (row) row.classList.toggle('has-cargo', mode === 'admin');
    // El texto del botón de registro sigue al modo (sin pisar "Creando cuenta…").
    var reg = $('reg-submit');
    if (reg && !/…$/.test(reg.textContent)) reg.textContent = mode === 'admin' ? 'Solicitar acceso' : 'Crear cuenta';
  }

  window.AuthMode = {
    get: function () { return mode; },
    set: function (m) { mode = m === 'admin' ? 'admin' : 'usuario'; apply(); },
    submitText: function () { return mode === 'admin' ? 'Solicitar acceso' : 'Crear cuenta'; }
  };

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-mode-btn]').forEach(function (b) {
      b.addEventListener('click', function () { AuthMode.set(b.getAttribute('data-mode-btn')); });
    });
    apply();
  });
  document.addEventListener('authtab', function (e) { tab = e.detail; apply(); });
})();
