document.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="/home"]');
  if (link) {
    e.preventDefault();
    window.top.postMessage({ type: "open-help" }, "*");
    return;
  }
  if (!e.target.closest("#downloadPngBtn")) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const floor = document.querySelector("#floorPills button.active")?.dataset.floor || 1;
  window.top.postMessage({
    type: "save-png",
    name: `pyxelplot_floor_${floor}.png`,
    data: document.getElementById("planCanvas").toDataURL("image/png"),
  }, "*");
}, true);
