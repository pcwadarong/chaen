/**
 * 배포 직후에는 옛 HTML이 이미 사라진 파일을 찾아 화면이 로딩에서 멈출 수 있습니다. 그때 새로고침해 새 HTML을 받습니다.
 * 앱의 JS를 못 받은 상황이라 번들에 넣지 못하고, HTML에 그대로 적습니다.
 *
 * - 1분 안에 다시 실패하면 멈춥니다. 정말 없는 파일이면 새로고침만 되풀이됩니다.
 * - 쓰던 글이 있으면 새로고침하지 않습니다.
 */
export const assetRecoveryScript = `(() => {
  const KEY = 'asset-recovery-at';
  const recover = () => {
    try {
      if (!navigator.onLine) return;
      const drafts = [...document.querySelectorAll('textarea, [contenteditable="true"]')];
      if (drafts.some(field => (field.value ?? field.textContent).trim())) return;
      if (Date.now() - Number(sessionStorage.getItem(KEY)) < 60000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
      location.reload();
    } catch {}
  };
  addEventListener('vite:preloadError', recover);
  addEventListener('error', event => {
    const element = event.target;
    const isAsset = url => url.startsWith(location.origin + '/assets/');
    if (element instanceof HTMLScriptElement) {
      if (element.src ? isAsset(element.src) : element.type === 'module') recover();
    } else if (element instanceof HTMLLinkElement && /stylesheet|modulepreload/.test(element.rel)) {
      if (isAsset(element.href)) recover();
    }
  }, true);
})()`;
