/* O código do app agora fica em js/ (veja o index.html).
 * Este arquivo só existe para uma tela antiga guardada em cache: ela pede app.js, e aqui o app
 * limpa o cache e recarrega uma vez para pegar a versão nova. */
'use strict';
(function () {
  try { if (sessionStorage.getItem('gastos.recargaAppJs')) return; sessionStorage.setItem('gastos.recargaAppJs', '1'); } catch (e) { return; }
  var limpar = typeof caches !== 'undefined' ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : Promise.resolve();
  limpar.catch(function () {}).then(function () { location.reload(); });
})();
