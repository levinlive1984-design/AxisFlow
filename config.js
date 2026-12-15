// AxisFlow public endpoints only. Never place secrets in this file.
window.SSTATE_CONFIG = {
 workerUrl: "https://axisflow.levinlive1984.workers.dev",
 // Optional market-cache-only public origin. Leave blank for a private R2 bucket.
 publicR2Url: "",
 // MouseTraderAI champion endpoint (same path as original; new repository owner).
 mouseChampionUrl: "https://raw.githubusercontent.com/levinlive1984-design/MouseTraderAI/main/brains/champion.json",
 // User-facing switch: true shows the official STUMPY button; false hides it.
 // This does NOT change the Cloudflare STUMPY_PUBLIC_ENABLED runtime variable.
 enableOfficialStumpy: false,
 appVersion: "v1.0.0-rc.24"
};
