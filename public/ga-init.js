// GA4 の初期化（VITE_GA_ID が設定されたビルドでだけ読み込まれる）
(function () {
  var s = document.currentScript;
  var id = s && s.getAttribute('data-ga');
  if (!id) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { anonymize_ip: true });
})();
