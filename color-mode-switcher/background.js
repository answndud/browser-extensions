importScripts('settings.js');

// 확장 프로그램 설치/업데이트 시 초기화
chrome.runtime.onInstalled.addListener(() => {
  console.log('Color Mode Switcher installed');
});

// 탭 업데이트 시 저장된 설정 적용
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    try {
      const url = new URL(tab.url);
      await ColorModeSettings.getSettings(url.hostname);
      chrome.tabs.sendMessage(tabId, { action: 'refreshColorModeSettings' }).catch(() => {
        // Content scripts cannot run on browser-internal pages and may not be ready yet.
      });
    } catch (e) {
      // URL parsing and restricted pages are ignored.
    }
  }
});
