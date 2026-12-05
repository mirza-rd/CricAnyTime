// Runs on the CricAnytime site. Relays requests from the page to the extension and answers back.
(() => {
  const VERSION = chrome.runtime.getManifest().version;
  const hello = () => window.postMessage({ source: 'cricanytime-ext', type: 'hello', version: VERSION }, location.origin);

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const msg = e.data;
    if (!msg || msg.source !== 'cricanytime-app') return;
    if (msg.type === 'ping') return hello();
    if (msg.type !== 'request') return;
    chrome.runtime.sendMessage(msg.req, (res) => {
      const err = chrome.runtime.lastError;
      window.postMessage(
        { source: 'cricanytime-ext', type: 'response', id: msg.id, res: err ? { ok: false, error: err.message } : res },
        location.origin,
      );
    });
  });

  hello();
})();
