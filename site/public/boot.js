document.documentElement.classList.add("js");
// Refs' Black Friday bar (index.html .rbf): on only during the sale, the same window refs.video uses
// (it ends Mon 30 Nov 23:59 PT). After that it is gone with no deploy.
window.BP_BF_END = Date.parse("2026-12-01T07:59:59Z");
if (Date.now() <= window.BP_BF_END) document.documentElement.classList.add("rbf-on");
