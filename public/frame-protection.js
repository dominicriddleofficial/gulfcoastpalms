// Protect the published app's interactive surface when an external site frames it.
(function () {
  if (window.self === window.top || !["gulfcoastpalmservices.com", "www.gulfcoastpalmservices.com"].includes(location.hostname)) return;
  document.documentElement.hidden = true;
  function showLink() {
    var root = document.getElementById("root");
    if (root) { root.hidden = true; root.inert = true; root.style.setProperty("display", "none", "important"); }
    var link = document.createElement("a");
    link.href = location.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open Gulf Coast Palms in a new tab";
    var message = document.createElement("p");
    message.appendChild(link);
    document.body.appendChild(message);
    document.documentElement.hidden = false;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showLink, { once: true });
  else showLink();
})();
