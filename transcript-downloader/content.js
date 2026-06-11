(function() {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "downloadTranscript") {
      downloadTranscript();
      sendResponse({ status: "success" });
    }
  });

  // ─────────────────────────────────────────────────────────────────
  // 트랜스크립트 버튼 탐색
  // ─────────────────────────────────────────────────────────────────
  function findTranscriptButton() {
    // ── 방법 1: transcript 섹션 컨테이너 내 버튼 (언어 완전 무관) ──
    // ytd-video-description-transcript-section-renderer는 언어 설정과 무관하게 동일
    const sectionEl = document.querySelector('ytd-video-description-transcript-section-renderer');
    if (sectionEl) {
      const sectionBtn = sectionEl.querySelector('button, [role="button"]');
      if (sectionBtn) return sectionBtn;
    }

    // ── 방법 2: aria-label 기반 탐색 (언어별 변형 포함) ──
    const ariaSelectors = [
      '[aria-label="Show transcript"]',
      '[aria-label="대본 표시"]',
      '[aria-label="자막 표시"]',
      '[aria-label="스크립트 표시"]',
      '[aria-label*="transcript" i]',
      '[aria-label*="대본" i]',
      '[aria-label*="스크립트" i]',
    ];
    for (const sel of ariaSelectors) {
      const btn = document.querySelector(sel);
      // 플레이어의 CC(자막 켜기/끄기) 버튼 제외
      if (btn && !btn.closest('.ytp-subtitles-button, .ytp-cc-button, .ytp-button')) return btn;
    }

    // ── 방법 3: 텍스트 내용 기반 폴백 ──
    const textPatterns = [
      'show transcript', '대본 표시', '자막 표시', '스크립트 표시',
      '트랜스크립트 표시', '대본 보기', '스크립트 보기',
      'mostrar transcripción', 'mostrar transcrição',
      'afficher la transcription', 'transkript anzeigen',
      'mostra trascrizione', 'トランスクリプトを表示',
      '显示转录', '顯示轉錄', 'показать расшифровку',
    ];
    // description 영역 내 버튼만 검색 (액션 바 버튼과 혼동 방지)
    const searchRoot = document.querySelector('ytd-watch-metadata, #below') || document;
    const allBtns = [...searchRoot.querySelectorAll('button, [role="button"], tp-yt-paper-button')];
    return allBtns.find(btn => {
      if (btn.closest('.ytp-subtitles-button, .ytp-cc-button, .ytp-button, #actions')) return false;
      const text = btn.textContent.trim().toLowerCase();
      return textPatterns.some(t => text === t.toLowerCase() || text.includes(t.toLowerCase()));
    }) || null;
  }

  // ─────────────────────────────────────────────────────────────────
  // API 방법 A: 페이지 <script> 태그에서 timedtext URL 직접 추출
  //
  // "baseUrl" 값을 모두 가져온 뒤 timedtext URL만 필터링.
  // JSON.parse로 \\u0026 등의 이스케이프를 모두 처리한다.
  // ─────────────────────────────────────────────────────────────────
  function getTimedTextUrlsFromScripts() {
    const urls = [];
    for (const script of document.querySelectorAll('script:not([src])')) {
      const text = script.textContent || '';
      if (!text.includes('timedtext')) continue;

      // JSON 문자열 값 전체 캡처 (이스케이프 시퀀스 포함)
      const re = /"baseUrl"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        if (!m[1].includes('timedtext')) continue;
        let url;
        try {
          url = JSON.parse('"' + m[1] + '"');
        } catch (_) {
          url = m[1]
            .replace(/\\\//g, '/')
            .replace(/\\u0026/g, '&')
            .replace(/\\u003d/g, '=');
        }
        url = url.replace(/&fmt=\w+$/, '');
        if (!urls.includes(url)) urls.push(url);
      }
    }
    return urls;
  }

  // ─────────────────────────────────────────────────────────────────
  // API 방법 B: page-bridge.js → ytInitialPlayerResponse
  // ─────────────────────────────────────────────────────────────────
  function getPlayerResponseViaBridge() {
    return new Promise((resolve, reject) => {
      const MSG_TYPE = '__YT_TRANSCRIPT_PLAYER_DATA__';
      const handler = (event) => {
        if (event.source !== window || !event.data || event.data.type !== MSG_TYPE) return;
        window.removeEventListener('message', handler);
        clearTimeout(timer);
        if (event.data.error) reject(new Error(event.data.error));
        else {
          try { resolve(JSON.parse(event.data.payload)); }
          catch (e) { reject(e); }
        }
      };
      window.addEventListener('message', handler);

      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('page-bridge.js');
      script.onload = () => script.remove();
      script.onerror = () => {
        window.removeEventListener('message', handler);
        clearTimeout(timer);
        reject(new Error('page-bridge.js 로드 실패'));
      };
      document.head.appendChild(script);

      const timer = setTimeout(() => {
        window.removeEventListener('message', handler);
        reject(new Error('page-bridge 타임아웃'));
      }, 3000);
    });
  }

  // ─────────────────────────────────────────────────────────────────
  // API 방법 C: Innertube 직접 호출 (동일 출처 → 쿠키 자동 포함)
  // ─────────────────────────────────────────────────────────────────
  async function getTimedTextUrlsViaInnertube() {
    const videoId = new URL(window.location.href).searchParams.get('v');
    if (!videoId) throw new Error('비디오 ID 없음');

    const resp = await fetch('/youtubei/v1/player', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: '2.20240726.00.00' } },
        videoId,
      }),
    });
    if (!resp.ok) throw new Error(`Innertube 요청 실패: ${resp.status}`);
    const data = await resp.json();
    const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (!tracks?.length) throw new Error('캡션 트랙 없음');
    return tracks.map(t => t.baseUrl.replace(/&fmt=\w+$/, ''));
  }

  async function getTimedTextUrlsViaAndroidInnertube() {
    const videoId = new URL(window.location.href).searchParams.get('v');
    if (!videoId) throw new Error('비디오 ID 없음');

    const apiKey = getYtcfgValue('INNERTUBE_API_KEY');
    if (!apiKey) {
      throw new Error('INNERTUBE_API_KEY를 찾을 수 없습니다. YouTube 페이지에서 런타임 키를 읽지 못했습니다.');
    }

    const resp = await fetch(`/youtubei/v1/player?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38' } },
        videoId,
      }),
    });
    if (!resp.ok) throw new Error(`Android Innertube 요청 실패: ${resp.status}`);

    const data = await resp.json();
    const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (!tracks?.length) throw new Error('Android 캡션 트랙 없음');

    const pageLang = (document.documentElement.lang || 'en').substring(0, 2);
    const ordered = [
      tracks.find(t => t.languageCode === pageLang),
      tracks.find(t => t.languageCode === 'ko'),
      tracks.find(t => t.languageCode === 'en'),
      ...tracks,
    ].filter(Boolean);

    return [...new Set(ordered.map(t => t.baseUrl.replace(/&fmt=\w+$/, '').replace('&fmt=srv3', '')))];
  }

  // ─────────────────────────────────────────────────────────────────
  // 자막 XML → 텍스트 변환
  // ─────────────────────────────────────────────────────────────────
  async function fetchTranscriptText(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`자막 XML 요청 실패: HTTP ${resp.status}`);
    const xml = await resp.text();
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const nodes = Array.from(doc.querySelectorAll('text'));
    if (!nodes.length) throw new Error('자막 XML에 텍스트 없음');
    return nodes
      .map(n => n.textContent.replace(/[\r\n]+/g, ' ').trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function fetchFirstSuccessful(urls) {
    for (const url of urls) {
      try {
        const text = await fetchTranscriptText(url);
        if (text) return text;
      } catch (e) {
        console.warn('[Transcript] URL 실패:', url, e.message);
      }
    }
    throw new Error('모든 자막 URL 실패');
  }

  function readEscapedScriptString(pattern) {
    for (const script of document.querySelectorAll('script:not([src])')) {
      const text = script.textContent || '';
      const match = text.match(pattern);
      if (!match) continue;
      try {
        return JSON.parse('"' + match[1] + '"');
      } catch (_) {
        return match[1]
          .replace(/\\\//g, '/')
          .replace(/\\u0026/g, '&')
          .replace(/\\u003d/g, '=');
      }
    }
    return null;
  }

  function getTranscriptEndpointParamsFromScripts() {
    return readEscapedScriptString(/"getTranscriptEndpoint"\s*:\s*\{\s*"params"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  }

  function getYtcfgValue(name) {
    return readEscapedScriptString(new RegExp(`"${name}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
  }

  function textFromRuns(value) {
    if (!value) return '';
    if (typeof value.simpleText === 'string') return value.simpleText;
    if (Array.isArray(value.runs)) return value.runs.map(run => run.text || '').join('');
    return '';
  }

  function collectTranscriptCueTexts(value, lines = []) {
    if (!value || typeof value !== 'object') return lines;

    if (value.transcriptCueRenderer) {
      const cue = value.transcriptCueRenderer;
      const text = textFromRuns(cue.cue || cue.text);
      if (text) lines.push(text);
      return lines;
    }

    if (value.transcriptSegmentRenderer) {
      const segment = value.transcriptSegmentRenderer;
      const text = textFromRuns(segment.snippet || segment.text);
      if (text) lines.push(text);
      return lines;
    }

    if (Array.isArray(value)) {
      value.forEach(item => collectTranscriptCueTexts(item, lines));
      return lines;
    }

    Object.values(value).forEach(item => collectTranscriptCueTexts(item, lines));
    return lines;
  }

  async function fetchTranscriptTextViaInnertubePanel() {
    const params = getTranscriptEndpointParamsFromScripts();
    if (!params) throw new Error('get_transcript params 없음');

    const apiKey = getYtcfgValue('INNERTUBE_API_KEY');
    const clientVersion = getYtcfgValue('INNERTUBE_CONTEXT_CLIENT_VERSION') || '2.20240726.00.00';
    const visitorData = getYtcfgValue('VISITOR_DATA');
    const pageLang = document.documentElement.lang || 'ko';
    const url = '/youtubei/v1/get_transcript' + (apiKey ? `?key=${encodeURIComponent(apiKey)}` : '');

    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(visitorData ? { 'X-Goog-Visitor-Id': visitorData } : {}),
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion,
            hl: pageLang,
            gl: 'KR',
            ...(visitorData ? { visitorData } : {}),
          },
        },
        params,
      }),
    });
    if (!resp.ok) throw new Error(`get_transcript 요청 실패: HTTP ${resp.status}`);

    const data = await resp.json();
    const lines = collectTranscriptCueTexts(data)
      .map(cleanTranscriptText)
      .filter(Boolean);
    const text = cleanTranscriptText(lines.join(' '));
    if (!text) throw new Error('get_transcript 응답에 텍스트 없음');
    return text;
  }

  // ─────────────────────────────────────────────────────────────────
  // DOM 폴백: 새 YouTube 구조 대응 (ytd-engagement-panel-section-list-renderer)
  //
  // 설계 원칙: 특정 요소 이름(ytd-transcript-segment-renderer 등)에 의존하지 않음.
  // YouTube가 내부 요소명을 바꿔도 동작하도록 텍스트 내용 기반으로 추출.
  // ─────────────────────────────────────────────────────────────────

  const TRANSCRIPT_PANEL_IDS = [
    'PAmodern_transcript_view',
    'engagement-panel-searchable-transcript',
    'engagement-panel-transcript',
    'PATranscript',
  ];
  const SKIP_PANEL_IDS = new Set([
    'engagement-panel-comments-section', 'engagement-panel-ads',
    'engagement-panel-clip-create', 'engagement-panel-structured-description',
    'engagement-panel-macro-markers-description-chapters',
    'PAsearch_preview', 'PAyouthat',
  ]);

  // EXPANDED 상태인 트랜스크립트 패널을 반환 (내부 요소명 무관).
  // HIDDEN 패널은 절대 반환하지 않는다.
  function getExpandedTranscriptPanel() {
    for (const id of TRANSCRIPT_PANEL_IDS) {
      const el = document.querySelector(
        `[target-id="${id}"][visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]`
      );
      if (el) return el;
    }
    for (const panel of document.querySelectorAll(
      'ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]'
    )) {
      if (SKIP_PANEL_IDS.has(panel.getAttribute('target-id') || '')) continue;
      return panel;
    }
    return document.querySelector('ytd-transcript-renderer') || null;
  }

  // 패널이 EXPANDED 상태이고 내용(100자 이상)이 로드될 때까지 대기
  function waitForExpandedTranscriptPanel(timeout = 10000) {
    return new Promise((resolve, reject) => {
      function check() {
        const panel = getExpandedTranscriptPanel();
        if (!panel) return null;
        const content = panel.querySelector('#content') || panel;
        // 100자 이상의 텍스트가 있으면 콘텐츠가 로드된 것으로 판단
        return content.textContent.trim().length > 100 ? panel : null;
      }

      const existing = check();
      if (existing) { resolve(existing); return; }

      const obs = new MutationObserver(() => {
        const found = check();
        if (found) { obs.disconnect(); clearTimeout(timer); resolve(found); }
      });
      obs.observe(document.body, { childList: true, subtree: true });
      const timer = setTimeout(() => {
        obs.disconnect();
        // 타임아웃이어도 패널이 EXPANDED면 일단 반환 시도
        const fallback = getExpandedTranscriptPanel();
        if (fallback) resolve(fallback);
        else reject(new Error('트랜스크립트 패널이 나타나지 않았습니다. 해당 영상에 자막이 없거나 접근 불가 상태일 수 있습니다.'));
      }, timeout);
    });
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function cleanTranscriptText(text) {
    return text
      .replace(/스크립트\s*검색/g, ' ')
      .replace(/search\s+transcript/gi, ' ')
      .replace(/\bSync\s+to\s+video\s+time\b/gi, ' ')
      .replace(/동영상\s*시간에\s*동기화/g, ' ')
      .replace(/(?:&gt;|>|＞){2,}/g, ' ')
      .replace(/챕터\s*\d+\s*:/g, ' ')
      .replace(/chapter\s*\d+\s*:/gi, ' ')
      .replace(/\d{1,2}:\d{2}(?::\d{2})?/g, ' ')
      .replace(/\d+\s*(?:시간|시)\s*,?\s*\d+\s*분\s*,?\s*\d+\s*초/g, ' ')
      .replace(/\d+\s*분\s*,?\s*\d+\s*초/g, ' ')
      .replace(/\d+\s*(?:초|분|시간|시)/g, ' ')
      .replace(/\d+\s*(?:hours?|hrs?)\s*,?\s*\d+\s*(?:minutes?|mins?)\s*,?\s*\d+\s*(?:seconds?|secs?)/gi, ' ')
      .replace(/\d+\s*(?:minutes?|mins?)\s*,?\s*\d+\s*(?:seconds?|secs?)/gi, ' ')
      .replace(/\d+\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)/gi, ' ')
      .replace(/[\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // 패널 내부 scroll 컨테이너만 반환한다.
  // 상위 페이지 스크롤러를 잡으면 transcript 패널 내용은 바뀌지 않아 일부 텍스트만 저장된다.
  function findBestScrollable(panelEl) {
    const preferred = panelEl.querySelector([
      'ytd-transcript-segment-list-renderer',
      '#segments-container',
      '#body',
      '#content',
    ].join(','));
    if (preferred && preferred.scrollHeight > preferred.clientHeight + 30) return preferred;

    let best = null;
    let bestOverflow = 30;

    function evaluate(el) {
      const overflow = el.scrollHeight - el.clientHeight;
      if (overflow > bestOverflow) { bestOverflow = overflow; best = el; }
    }

    evaluate(panelEl);
    panelEl.querySelectorAll('*').forEach(evaluate);

    return best;
  }

  // 현재 뷰에 렌더링된 텍스트 라인을 seenLines Set에 추가.
  // Set의 삽입 순서가 곧 수집 순서 → 스크롤 순서대로 전체 텍스트 구성.
  // 같은 라인이 스크롤 위치마다 반복되어도 Set이 자동 중복 제거.
  function harvestLines(contentEl, seenLines) {
    const segmentTextEls = contentEl.querySelectorAll(
      [
        'ytd-transcript-segment-renderer #segment-text',
        'ytd-transcript-segment-renderer .segment-text',
        'ytd-transcript-segment-renderer yt-formatted-string',
        'ytd-transcript-segment-list-renderer [id="segment-text"]',
        'ytd-transcript-segment-list-renderer [class*="segment-text"]',
        '[target-id*="transcript"] [id="segment-text"]',
        '[target-id*="transcript"] [class*="segment-text"]',
      ].join(',')
    );
    if (segmentTextEls.length > 0) {
      segmentTextEls.forEach(el => {
        const clean = cleanTranscriptText(el.textContent || '');
        if (clean.length > 2 && !/^[\d\s\W]+$/.test(clean)) {
          seenLines.add(clean);
        }
      });
      return;
    }

    const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('script, style, input, textarea')) return NodeFilter.FILTER_REJECT;
        if (parent.closest('[aria-hidden="true"], [hidden]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    let node;
    while ((node = walker.nextNode()) !== null) {
      const raw = (node.textContent || '').trim();
      if (!raw) continue;
      if (/^\s*(?:챕터|chapter)\s*\d+\s*:/i.test(raw)) continue;
      if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(raw)) continue;
      if (/^\d+\s*(?:초|분|시간|시)$/.test(raw)) continue;
      if (/^\d+\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)$/i.test(raw)) continue;

      const clean = cleanTranscriptText(raw);
      if (clean.length > 2 && clean.length < 300 && !/^[\d\s\W]+$/.test(clean)) {
        seenLines.add(clean);
      }
    }
  }

  // 패널을 처음부터 끝까지 스크롤하며 전체 텍스트를 수집한다.
  async function extractTextFromPanel(panelEl) {
    const contentEl = panelEl.querySelector('#content') || panelEl;
    const scrollEl = findBestScrollable(panelEl);
    const seenLines = new Set(); // 삽입 순서 유지 + 중복 자동 제거

    if (scrollEl) {
      console.log('[Transcript] 스크롤러:', scrollEl.tagName,
        `#${scrollEl.id || ''}`, '오버플로우:', scrollEl.scrollHeight - scrollEl.clientHeight, 'px');

      const savedTop = scrollEl.scrollTop;
      // 가상 스크롤 패널은 큰 폭으로 점프하면 짧은 세그먼트가 렌더링되지 않고 지나갈 수 있다.
      const STEP = Math.max(Math.floor((scrollEl.clientHeight || 600) * 0.75), 320);
      const DELAY = 120;

      scrollEl.scrollTop = 0;
      await sleep(150);
      harvestLines(contentEl, seenLines);

      let guard = 0;
      while (guard++ < 1000) {
        const before = scrollEl.scrollTop;
        scrollEl.scrollTop += STEP;
        await sleep(DELAY);
        harvestLines(contentEl, seenLines);

        // 바닥 도달 또는 스크롤 불가
        const atBottom = scrollEl.scrollTop + scrollEl.clientHeight + 10 >= scrollEl.scrollHeight;
        if (scrollEl.scrollTop === before || atBottom) {
          harvestLines(contentEl, seenLines);
          break;
        }
      }

      console.log('[Transcript] 수집 라인 수:', seenLines.size,
        '/ 스크롤 범위:', scrollEl.scrollHeight - scrollEl.clientHeight, 'px');
      scrollEl.scrollTop = savedTop;
    } else {
      console.warn('[Transcript] 스크롤러 없음 — 직접 추출');
      harvestLines(contentEl, seenLines);
    }

    if (seenLines.size > 0) {
      if (seenLines.size < 20) {
        console.warn('[Transcript] DOM 폴백 수집량이 너무 적음:', seenLines.size, 'lines');
        return '';
      }
      return cleanTranscriptText([...seenLines].join(' '));
    }

    return '';
  }

  // ─────────────────────────────────────────────────────────────────
  // MutationObserver: Show transcript 버튼 옆에 다운로드 버튼 삽입
  // ─────────────────────────────────────────────────────────────────
  const btnObserver = new MutationObserver(() => {
    // 버튼이 DOM에서 제거됐으면 다시 추가 (언어 변경, SPA 내비게이션 대응)
    if (!document.getElementById('download-transcript-btn')) {
      addDownloadButton();
    }
  });
  btnObserver.observe(document.body, { childList: true, subtree: true });

  function createDownloadBtn() {
    const btn = document.createElement('button');
    btn.id = 'download-transcript-btn';
    const lang = document.documentElement.lang || 'en';
    const labels = {
      'ko': '대본 다운로드', 'ko-KR': '대본 다운로드',
      'en': 'Download transcript',
      'es': 'Descargar transcripción',
      'fr': 'Télécharger la transcription',
      'de': 'Transkript herunterladen',
      'it': 'Scarica trascrizione',
      'ja': 'トランスクリプトをダウンロード',
      'zh': '下载转录', 'zh-CN': '下载转录', 'zh-TW': '下載轉錄',
      'ru': 'Скачать расшифровку',
      'pt': 'Baixar transcrição',
    };
    btn.textContent = labels[lang] || labels['en'];
    btn.style.cssText = [
      'border:1px solid #d7d7d7',
      'border-radius:16px',
      'padding:6px 16px',
      'font-size:14px',
      'font-weight:bold',
      'color:#D13838',
      'background-color:#F2F2F2',
      'cursor:pointer',
      'margin-left:8px',
      'flex-shrink:0',
    ].join(';');
    btn.addEventListener('click', downloadTranscript);
    return btn;
  }

  function addDownloadButton() {
    // watch 페이지가 아니면 추가하지 않음
    if (!location.pathname.startsWith('/watch') && !location.pathname.startsWith('/shorts/')) return;
    // 이미 있으면 중복 방지
    if (document.getElementById('download-transcript-btn')) return;

    // "Show transcript" 버튼을 찾아야만 삽입 (못 찾으면 MutationObserver가 재시도)
    const showBtn = findTranscriptButton();
    if (!showBtn) return;

    const btn = createDownloadBtn();
    showBtn.parentNode.insertBefore(btn, showBtn.nextSibling);
    console.log('[Transcript] 다운로드 버튼 추가됨 (트랜스크립트 버튼 옆)');
  }

  // ─────────────────────────────────────────────────────────────────
  // 메인 다운로드 함수 — 3단계 API → DOM 폴백
  // ─────────────────────────────────────────────────────────────────
  async function downloadTranscript() {
    const videoTitle = getVideoTitle();

    // ── 단계 1: 스크립트 태그에서 timedtext URL 추출 ──
    const scriptUrls = getTimedTextUrlsFromScripts();
    if (scriptUrls.length > 0) {
      try {
        const text = await fetchFirstSuccessful(scriptUrls);
        if (text) { downloadTextFile(text, videoTitle); return; }
      } catch (e) {
        console.warn('[Transcript] 스크립트 태그 방식 실패:', e.message);
      }
    }

    // ── 단계 2: page-bridge.js → ytInitialPlayerResponse ──
    try {
      const pr = await getPlayerResponseViaBridge();
      const tracks = pr?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      if (tracks?.length) {
        const pageLang = (document.documentElement.lang || 'en').substring(0, 2);
        const ordered = [
          tracks.find(t => t.languageCode === pageLang),
          tracks.find(t => t.languageCode === 'en'),
          ...tracks,
        ].filter(Boolean);
        const urls = [...new Set(ordered.map(t => t.baseUrl.replace(/&fmt=\w+$/, '')))];
        const text = await fetchFirstSuccessful(urls);
        if (text) { downloadTextFile(text, videoTitle); return; }
      }
    } catch (e) {
      console.warn('[Transcript] page-bridge 방식 실패:', e.message);
    }

    // ── 단계 3: Innertube 직접 호출 ──
    try {
      const urls = await getTimedTextUrlsViaInnertube();
      const text = await fetchFirstSuccessful(urls);
      if (text) { downloadTextFile(text, videoTitle); return; }
    } catch (e) {
      console.warn('[Transcript] Innertube 방식 실패:', e.message);
    }

    // ── 단계 4: Android Innertube player ──
    try {
      const urls = await getTimedTextUrlsViaAndroidInnertube();
      const text = await fetchFirstSuccessful(urls);
      if (text) { downloadTextFile(text, videoTitle); return; }
    } catch (e) {
      console.warn('[Transcript] Android Innertube 방식 실패:', e.message);
    }

    // ── 단계 5: YouTube transcript 패널 API ──
    try {
      const text = await fetchTranscriptTextViaInnertubePanel();
      if (text) { downloadTextFile(text, videoTitle); return; }
    } catch (e) {
      console.warn('[Transcript] get_transcript 방식 실패:', e.message);
    }

    // ── 단계 6: DOM 폴백 ──
    console.warn('[Transcript] 모든 API 실패 → DOM 폴백 시작');

    // EXPANDED + 세그먼트 로드된 패널이 없을 때만 버튼 클릭
    const alreadyExpanded = !!getExpandedTranscriptPanel();
    if (!alreadyExpanded) {
      const showBtn = findTranscriptButton();
      if (!showBtn) {
        alert('트랜스크립트 버튼을 찾을 수 없습니다. (Transcript button not found)');
        return;
      }
      showBtn.click();
    }

    try {
      const panelEl = await waitForExpandedTranscriptPanel(10000);
      const text = await extractTextFromPanel(panelEl);
      if (text && text.length > 20) {
        downloadTextFile(text, videoTitle);
      } else {
        alert('자막 텍스트를 추출할 수 없습니다.\n해당 영상에 자막이 없거나 비활성화 되어 있을 수 있습니다.');
      }
    } catch (e) {
      alert(`트랜스크립트를 불러오지 못했습니다.\n${e.message}`);
    }
  }

  function getVideoTitle() {
    return (
      document.querySelector('h1.ytd-watch-metadata yt-formatted-string')?.textContent ||
      document.querySelector('ytd-watch-metadata h1 yt-formatted-string')?.textContent ||
      document.querySelector('h1 yt-formatted-string')?.textContent ||
      document.title.replace(/\s*[-–|]\s*YouTube\s*$/, '') ||
      'youtube-transcript'
    ).replace(/[\\/:*?"<>|]/g, '').trim();
  }

  function downloadTextFile(text, filename) {
    const blob = new Blob([cleanTranscriptText(text)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.txt`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
  }

  window.addEventListener('DOMContentLoaded', addDownloadButton);
})();
