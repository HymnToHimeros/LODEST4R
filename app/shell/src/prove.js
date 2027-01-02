// Shows GeeTest's own check and hands back what it says. Nothing here answers it, and nothing here can reach the rest of LODEST4R.
const say = (text) => { document.getElementById("say").textContent = text; }, again = document.getElementById("again");
const lost = () => { say("The question didn't arrive. Are you online?"); again.textContent = "Try again"; again.onclick = () => location.reload(); again.hidden = false; };
fetch("puzzle").then((r) => r.json()).then(({ kind, options }) => {
  const script = document.createElement("script");
  script.src = kind === 4 ? "https://static.geetest.com/v4/gt4.js" : "https://static.geetest.com/static/js/gt.0.5.0.js";
  script.onerror = lost;
  script.onload = () => window[kind === 4 ? "initGeetest4" : "initGeetest"]({ ...options, product: "bind", ...(kind === 4 ? { language: "eng", protocol: "https://" } : { lang: "en", https: true }) }, (check) => {
    const show = () => { again.hidden = true; if (kind === 4) check.showCaptcha(); else check.verify(); };
    check.onReady(() => { say("Do what the picture asks. This window then closes by itself."); show(); });
    check.onError(lost);
    check.onClose(() => { again.textContent = "Show it again"; again.onclick = show; again.hidden = false; });
    check.onSuccess(() => {
      const said = check.getValidate();
      say("Thank you.");
      location.href = `done?${encodeURIComponent(JSON.stringify(said))}`;
    });
  });
  document.head.append(script);
}, lost);
