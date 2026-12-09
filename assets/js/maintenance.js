(() => {
  const message = document.querySelector('[data-maintenance-message]');
  let checking = false;
  async function checkStatus() {
    if (checking || document.hidden) return;
    checking = true;
    try {
      const response = await fetch(
        window.DigioneRuntime?.api('maintenance/status') || '/api/maintenance/status',
        { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(5000) },
      );
      if (!response.ok) return;
      const policy = await response.json();
      if (typeof policy.message === 'string' && policy.message && message)
        message.textContent = policy.message;
      if (policy.allowed === true) {
        const next = new URLSearchParams(location.search).get('next') || '/';
        location.replace(
          /^\/(?![\/\\])/.test(next) && !next.startsWith('/maintenance') ? next : '/',
        );
      }
    } catch {
      // Keep the standalone screen visible until the server responds.
    } finally {
      checking = false;
    }
  }
  checkStatus();
  setInterval(checkStatus, 15000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkStatus();
  });
})();
