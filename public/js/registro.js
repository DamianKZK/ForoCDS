/* registro.js — formulario "Crear cuenta": validación en vivo y POST /api/usuarios */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('panel-registro');
    if (!form) return;

    var nombre = document.getElementById('reg-nombre');
    var email = document.getElementById('reg-email');
    var pass = document.getElementById('reg-password');
    var submit = document.getElementById('reg-submit');
    var errorBox = document.getElementById('reg-error');
    var strength = document.getElementById('reg-strength');
    var strengthLabel = document.getElementById('reg-strength-label');
    var cargoSel = document.getElementById('reg-cargo');
    // En modo "Administrador" el registro es una SOLICITUD de cargo (comité o coordinador):
    // la cuenta se crea como alumno hasta que un administrador la apruebe.
    function esSolicitud() { return window.AuthMode && AuthMode.get() === 'admin'; }

    function validate(showErrors) {
      var okName = nombre.value.trim().length >= 2;
      var okEmail = UI.isEmail(email.value.trim());
      var okPass = pass.value.length >= 8;

      if (showErrors || nombre.value) UI.setFieldError(nombre, nombre.value && !okName ? 'Escribe al menos 2 letras.' : '');
      if (showErrors || email.value) UI.setFieldError(email, email.value && !okEmail ? 'Escribe un correo válido, por ejemplo nombre@alumnos.udg.mx.' : '');
      if (showErrors || pass.value) UI.setFieldError(pass, pass.value && !okPass ? 'Usa al menos 8 caracteres.' : '');

      var level = UI.passwordStrength(pass.value);
      strength.hidden = level === 0;
      strength.setAttribute('data-level', String(level));
      strengthLabel.textContent = UI.strengthLabel(level);

      var valid = okName && okEmail && okPass;
      submit.disabled = !valid;
      return valid;
    }

    [nombre, email, pass].forEach(function (input) {
      input.addEventListener('input', function () { errorBox.textContent = ''; validate(false); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(true)) return;
      submit.disabled = true;
      submit.textContent = 'Creando cuenta…';
      errorBox.textContent = '';

      // El backend espera la contraseña en texto plano (la hashea con bcrypt),
      // aunque el campo se llame password_hash.
      var body = {
        nombre: nombre.value.trim(),
        email: email.value.trim(),
        password_hash: pass.value
      };
      var cargoPedido = esSolicitud() ? cargoSel.value : null;
      if (cargoPedido) body.cargo_solicitado = cargoPedido;

      Foro.request('/api/usuarios', Foro.jsonOptions('POST', body))
        .then(function () {
          var loginEmail = document.getElementById('login-email');
          var ok = document.getElementById('login-ok');
          loginEmail.value = body.email;
          form.reset();
          // Tras una solicitud, se vuelve a "Usuario" para que pueda entrar como alumno mientras la aprueban.
          if (cargoPedido && window.AuthMode) AuthMode.set('usuario');
          ok.textContent = cargoPedido
            ? 'Solicitud enviada. Un administrador revisará tu acceso de ' + (cargoPedido === 'comite' ? 'comité' : 'coordinador') + '; mientras tanto entra como usuario.'
            : 'Cuenta creada. Inicia sesión para entrar al foro.';
          validate(false);
          window.AuthTabs.select('login');
          document.getElementById('login-password').focus();
        })
        .catch(function (err) {
          errorBox.textContent = err.message || 'No pudimos crear tu cuenta. Inténtalo de nuevo.';
        })
        .then(function () {
          submit.textContent = window.AuthMode ? AuthMode.submitText('registro') : 'Crear cuenta';
          validate(false);
        });
    });
  });
})();
