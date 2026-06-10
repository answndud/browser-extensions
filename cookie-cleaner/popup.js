document.addEventListener('DOMContentLoaded', () => {
  const whitelistInput = document.getElementById('whitelist');
  const saveBtn = document.getElementById('save-btn');
  const deleteBtn = document.getElementById('delete-btn');
  const statusDiv = document.getElementById('status');

  // 1. 저장된 화이트리스트 불러오기
  chrome.storage.local.get(['whitelistDomains'], (result) => {
    if (result.whitelistDomains) {
      whitelistInput.value = result.whitelistDomains.join('\n');
    }
  });

  // 2. 명단 저장
  saveBtn.addEventListener('click', () => {
    const domains = whitelistInput.value
      .split('\n')
      .map(d => d.trim().toLowerCase())
      .filter(d => d.length > 0);

    chrome.storage.local.set({ whitelistDomains: domains }, () => {
      showStatus('보호 명단이 저장되었습니다.', '#5de4c7');
    });
  });

  // 3. 삭제 진행 (browsingData API 사용)
  deleteBtn.addEventListener('click', async () => {
    const keepDomains = whitelistInput.value
      .split('\n')
      .map(d => d.trim().toLowerCase())
      .filter(d => d.length > 0);

    if (keepDomains.length === 0) {
      if (!confirm('보호 명단이 비어있습니다. 모든 데이터를 삭제하시겠습니까?')) {
        return;
      }
    }

    // browsingData API는 URL의 'origin(출처)'을 기준으로 예외 처리합니다.
    // 사용자가 'naver.com'만 입력해도 동작하도록 https, http, www를 포함한 origin 배열 생성
    const excludeOrigins = [];
    keepDomains.forEach(domain => {
      excludeOrigins.push(`https://${domain}`);
      excludeOrigins.push(`http://${domain}`);
      if (!domain.startsWith('www.')) {
        excludeOrigins.push(`https://www.${domain}`);
        excludeOrigins.push(`http://www.${domain}`);
      }
    });

    try {
      await chrome.browsingData.remove({
        excludeOrigins: excludeOrigins
      }, {
        cookies: true,
        localStorage: true,
        indexedDB: true,
        serviceWorkers: true,
        cacheStorage: true,
        webSQL: true,
        fileSystems: true
      });

      showStatus('청소 완료! 보호 명단 외 모든 데이터가 삭제되었습니다.', '#f087bd');
    } catch (error) {
      showStatus(`오류 발생: ${error.message}`, '#ff7eb6');
    }
  });

  function showStatus(message, color) {
    statusDiv.textContent = message;
    statusDiv.style.color = color;
    setTimeout(() => {
      statusDiv.textContent = '';
    }, 4000);
  }
});