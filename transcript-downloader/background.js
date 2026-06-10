// 익스텐션이 설치되거나 시작될 때 컨텍스트 메뉴 생성
chrome.runtime.onInstalled.addListener(() => {
  createContextMenu();
});

chrome.runtime.onStartup.addListener(() => {
  createContextMenu();
});

function createContextMenu() {
  // 기존 메뉴 제거 후 새로 생성
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "downloadTranscript",
      title: "YouTube Transcript Download",
      contexts: ["link"],
      targetUrlPatterns: [
        "*://*.youtube.com/watch*",
        "*://*.youtube.com/shorts/*",
        "*://youtu.be/*"
      ]
    });
    
    console.log("YouTube Transcript 다운로드 컨텍스트 메뉴가 생성되었습니다.");
  });
}

// 컨텍스트 메뉴 클릭 이벤트 처리
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "downloadTranscript") {
    // YouTube 링크인지 확인
    const url = info.linkUrl;
    if (isYouTubeURL(url)) {
      // 해당 URL을 새 탭에서 열고 트랜스크립트 다운로드 실행
      chrome.tabs.create({ url: url }, (newTab) => {
        // 페이지 로딩이 완료되면 트랜스크립트 다운로드 메시지 전송
        chrome.tabs.onUpdated.addListener(function listener(tabId, changeInfo) {
          if (tabId === newTab.id && changeInfo.status === 'complete') {
            chrome.tabs.onUpdated.removeListener(listener);
            // 잠시 대기 후 메시지 전송 (페이지 완전 로딩 대기)
            setTimeout(() => {
              chrome.tabs.sendMessage(tabId, { action: "downloadTranscript" })
                .catch(err => console.log("메시지 전송 실패:", err));
            }, 2000);
          }
        });
      });
    } else {
      // 현재 탭이 YouTube인 경우 바로 다운로드 실행
      if (tab.url && isYouTubeURL(tab.url)) {
        chrome.tabs.sendMessage(tab.id, { action: "downloadTranscript" })
          .catch(err => console.log("메시지 전송 실패:", err));
      }
    }
  }
});

// YouTube URL인지 확인하는 함수
function isYouTubeURL(url) {
  const patterns = [
    /^https?:\/\/(www\.)?youtube\.com\/watch/,
    /^https?:\/\/(www\.)?youtube\.com\/shorts/,
    /^https?:\/\/youtu\.be\//
  ];
  
  return patterns.some(pattern => pattern.test(url));
}
