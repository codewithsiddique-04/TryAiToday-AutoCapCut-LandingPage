// Menu on small screens, copy buttons, and sound previews (one plays at a time).
(() => {
  const menu = document.querySelector(".menu"), links = document.querySelector(".links");
  if (menu && links) menu.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close the menu" : "Open the menu");
  });

  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const t = document.createElement("textarea");
      t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      const ok = document.execCommand("copy"); t.remove(); return ok;
    }
  };
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy], [data-copy-from]");
    if (!b) return;
    const text = b.dataset.copyFrom ? document.getElementById(b.dataset.copyFrom).textContent : b.dataset.copy;
    if (!(await copyText(text))) return;
    const was = b.textContent;
    b.classList.add("done"); b.textContent = "Copied";
    setTimeout(() => { b.classList.remove("done"); b.textContent = was; }, 1400);
  });

  const audio = new Audio();
  let current = null;
  const stop = () => {
    audio.pause();
    if (current) { current.classList.remove("playing"); if (current.dataset.label) current.textContent = current.dataset.label; }
    current = null;
  };
  audio.addEventListener("ended", stop);
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".play[data-src], .play-all[data-src]");
    if (!b) return;
    const row = b.closest(".sound") || b;
    if (current === row) return stop();
    stop();
    audio.src = b.dataset.src;
    audio.currentTime = 0;
    audio.play().then(() => { current = row; row.classList.add("playing"); if (row.dataset.label) row.textContent = "Stop"; }).catch(() => {});
  });
})();
