// Applies a saved light-theme pick before the first paint. Dark is the default.
// The desktop app names its own theme in the address (#theme=...), which wins.
(function () {
  try {
    if (/(?:^#|&)theme=/.test(location.hash)) return;
    if (localStorage.getItem("starter-pack.theme") !== "light") return;
    var root = document.documentElement;
    root.dataset.theme = "light";
    var scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute("content", "light");
    var color = document.querySelector('meta[name="theme-color"]');
    if (color) color.setAttribute("content", "#fbfcfd");
  } catch (error) {}
})();
