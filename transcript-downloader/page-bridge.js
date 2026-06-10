// 페이지 컨텍스트(메인 월드)에서 실행되어 ytInitialPlayerResponse를 읽어 content.js로 전달
(function() {
  var MSG_TYPE = '__YT_TRANSCRIPT_PLAYER_DATA__';
  try {
    var pr = window.ytInitialPlayerResponse;
    if (pr && pr.captions) {
      window.postMessage({ type: MSG_TYPE, payload: JSON.stringify(pr) }, '*');
    } else {
      window.postMessage({ type: MSG_TYPE, error: 'ytInitialPlayerResponse에 자막 데이터가 없습니다.' }, '*');
    }
  } catch (e) {
    window.postMessage({ type: MSG_TYPE, error: e.message }, '*');
  }
})();