// Goes along with every page in the guide window. It only touches the page's own video, and tells LODEST4R nothing by itself.
(() => {
  if (window !== window.top || window.__guide) return;
  let alone = false;
  /** The largest video in sight. */
  const video = () => [...document.querySelectorAll("video")].map((v) => ({ v, r: v.getBoundingClientRect() })).filter(({ v, r }) => v.readyState > 0 && r.width * r.height > 20000).sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height)[0]?.v ?? null;
  const CSS = `
    html.lodest-alone { overflow: hidden !important; background: #000 !important; }
    html.lodest-alone .lodest-up { transform: none !important; filter: none !important; contain: none !important; perspective: none !important; will-change: auto !important; backdrop-filter: none !important; clip-path: none !important; isolation: auto !important; opacity: 1 !important; z-index: auto !important; overflow: visible !important; container-type: normal !important; }
    html.lodest-alone video.lodest-it { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; transform: none !important; object-fit: contain !important; background: #000 !important; z-index: 2147483646 !important; }
    html.lodest-alone .ytp-caption-window-container { position: fixed !important; inset: 0 !important; z-index: 2147483647 !important; pointer-events: none !important; }`;
  const dress = () => {
    const v = alone ? video() ?? document.querySelector("video.lodest-it") : null;
    for (const e of document.querySelectorAll(".lodest-it, .lodest-up")) if (e !== v) e.classList.remove("lodest-it", "lodest-up");
    document.documentElement.classList.toggle("lodest-alone", !!v);
    if (!v) return;
    if (!document.getElementById("lodest-style")) {
      const s = document.createElement("style");
      s.id = "lodest-style";
      s.textContent = CSS;
      document.documentElement.append(s);
    }
    v.classList.add("lodest-it");
    for (let e = v.parentElement; e && e !== document.documentElement; e = e.parentElement) e.classList.add("lodest-up");
  };
  const guide = {
    /** Only the video, or all of the page. */
    alone(on) { alone = on; dress(); },
    now() {
      if (alone) dress();
      const v = video();
      return { title: document.title, url: location.href, at: v ? Math.floor(v.currentTime) : null, long: v && isFinite(v.duration) ? Math.floor(v.duration) : null, plays: !!v && !v.paused };
    },
    toggle() { const v = video(); if (v) { if (v.paused) v.play().catch(() => {}); else v.pause(); } else guide.step(1); },
    pause() { video()?.pause(); },
    /** Ten seconds in a video, or most of a screen on a page. */
    step(way) {
      const v = video();
      if (v) v.currentTime = Math.max(0, Math.min(v.duration || 1e9, v.currentTime + way * 10));
      else scrollBy({ top: way * innerHeight * 0.8, behavior: "smooth" });
    },
    begin(at) { const v = video(); if (v && v.currentTime < at - 5) v.currentTime = at; },
  };
  Object.defineProperty(window, "__guide", { value: Object.freeze(guide) });
})();
