# Browser Extension Design Guide

이 문서는 `/Users/alex/project/browser-extensions` 아래의 모든 브라우저 익스텐션에 공통으로 적용할 디자인, UX, 구현 기준이다. 새 익스텐션을 만들거나 기존 익스텐션을 리팩토링할 때 이 기준을 먼저 따른다.

## Brand Direction

목표는 누가 봐도 같은 사람이 만든 도구처럼 보이는 차갑고 정밀한 생산성 도구다.

- Apple식 절제감, 조너선 아이브식 밝고 깨끗한 재질감, 바우하우스식 단순한 구조를 우선한다.
- 귀엽거나 장난감 같은 느낌, 과도하게 둥근 버튼, 이모티콘, 장식용 그래픽은 사용하지 않는다.
- 해커 도구처럼 군더더기 없이 기능이 선명해야 하지만, 촌스러운 네온/터미널 흉내는 피한다.
- 색은 누리끼리한 크림색, 과한 보라/파랑 그라디언트, 갈색/오렌지 계열 중심 팔레트를 피한다.
- UI는 작고 단단해야 한다. 커다란 카드, 마케팅식 히어로, 불필요한 설명 문구를 만들지 않는다.

## Core Palette

밝은 기본 테마를 우선한다. 필요한 경우에만 어두운 면을 제한적으로 쓴다.

```css
:root {
  --bg: #f5f5f7;
  --surface: #ffffff;
  --surface-alt: #f2f2f4;
  --text: #1d1d1f;
  --muted: #6e6e73;
  --border: #d2d2d7;
  --border-strong: #b8b8bd;
  --accent: #007aff;
  --danger: #ff3b30;
  --success: #12805c;
  --shadow: rgba(0, 0, 0, 0.08);
}
```

색 사용 규칙:

- 배경은 `#f5f5f7`, 표면은 `#ffffff`, 보조 표면은 `#f2f2f4`를 기본으로 한다.
- 본문 텍스트는 `#1d1d1f`, 보조 텍스트는 `#6e6e73`를 쓴다.
- 주요 액션은 Apple blue 계열 `#007aff`를 쓴다.
- 위험 액션은 `#ff3b30`로 명확하게 표시하되, 큰 면적으로 쓰지 않는다.
- 노란색/베이지/크림 배경은 기본 팔레트로 쓰지 않는다. 경고 상태처럼 의미가 있을 때만 제한적으로 쓴다.

## Shape Language

모든 모서리는 낮고 날카롭게 유지한다.

- 기본 `border-radius`는 `6px`.
- 내부 세그먼트, 작은 활성 버튼은 `4px`.
- 반복 카드, 패널, 입력창, 버튼은 `6px`를 넘기지 않는다.
- `999px`, pill형 버튼, 과도한 원형 배지는 특별한 기능적 이유가 없으면 금지한다.
- 카드 안에 또 카드처럼 보이는 중첩 구조를 피한다.

## Typography

```css
body {
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
  letter-spacing: 0;
}
```

- 작은 도구 UI이므로 과한 대제목을 쓰지 않는다.
- 팝업 제목은 보통 `18px`에서 `19px`, `font-weight: 700` 전후로 둔다.
- 섹션 제목, 버튼, 컨트롤은 `11px`에서 `13px` 범위에서 조밀하게 설계한다.
- 대문자 고정, 과한 letter spacing, 장식적 폰트는 사용하지 않는다.

## Layout

팝업은 잘리지 않는 것이 최우선이다.

- `box-sizing: border-box`를 전역 적용한다.
- 팝업 `body`에는 명확한 `width`와 필요한 경우 `height`를 둔다.
- 전체 컨테이너는 `height: 100%`, `min-height: 0`을 사용한다.
- 스크롤은 화면 전체가 아니라 결과 영역 같은 한정된 영역에만 준다.
- grid/flex에서 텍스트가 있는 컬럼은 항상 `minmax(0, 1fr)`를 우선 사용한다.
- `max-content`는 짧고 예측 가능한 버튼/배지에만 쓴다.
- 긴 제목, URL, 경로는 반드시 줄바꿈 또는 ellipsis 정책을 명확히 둔다.

권장 골격:

```css
* {
  box-sizing: border-box;
}

body {
  width: 430px;
  height: 560px;
  margin: 0;
  overflow: hidden;
  background: var(--bg);
  color: var(--text);
}

.shell {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 16px;
}

.results {
  min-height: 0;
  overflow-y: auto;
}
```

## Buttons And Controls

버튼 텍스트가 버튼 밖으로 나가거나, 하드코딩된 크기 때문에 깨지는 일은 없어야 한다.

공통 버튼 기준:

```css
button {
  max-width: 100%;
  min-width: 0;
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.15;
  overflow-wrap: anywhere;
  text-align: center;
  white-space: normal;
}

button:hover {
  border-color: var(--border-strong);
  background: var(--surface-alt);
}
```

버튼 규칙:

- 모든 버튼은 `max-width: 100%`, `min-width: 0`, `white-space: normal`, `overflow-wrap: anywhere`를 기본으로 가진다.
- 버튼 높이는 고정 `height`보다 `min-height`를 우선한다.
- 액션 버튼 묶음은 `repeat(auto-fit, minmax(96px, 1fr))`처럼 반응형 grid를 사용한다.
- 아이콘이 꼭 필요하면 lucide 같은 선형 아이콘을 쓰고, 이모티콘은 쓰지 않는다.
- 버튼 label이 길어질 수 있으면 반드시 줄바꿈 가능하게 만든다.
- 삭제/위험 버튼은 색으로만 과하게 강조하지 말고, border/background를 절제한다.

액션 버튼 묶음 예시:

```css
.actions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
  gap: 8px;
}

.actions button {
  width: 100%;
  min-width: 0;
  min-height: 28px;
  height: auto;
  padding: 6px 8px;
  font-size: 11px;
  line-height: 1.15;
  overflow-wrap: anywhere;
  white-space: normal;
}
```

## Forms

```css
input[type="text"],
select {
  min-height: 36px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  outline: none;
  font-size: 13px;
}

input[type="text"]:focus,
select:focus,
button:focus-visible {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.16);
}
```

- 입력창과 셀렉트는 버튼과 같은 radius를 쓴다.
- focus 상태는 명확해야 하지만, 두껍고 촌스러운 outline은 피한다.
- placeholder는 `--muted`로 낮춘다.

## Header And Status

중복된 표시를 만들지 않는다.

- 확장 이름은 헤더에 한 번만 보여준다.
- 결과 개수, 모드, 상태 배지는 한 곳에만 둔다.
- 이미 제목 근처에 숫자가 있으면 오른쪽 상단에 같은 숫자 pill을 또 만들지 않는다.
- `Off / Light / Dark`처럼 현재 선택 컨트롤에서 이미 알 수 있는 상태를 별도 배지로 반복하지 않는다.
- 장식용 상태 아이콘, 달/해 이모티콘, 의미 없는 뱃지는 제거한다.

## Copy And Labels

문구는 짧고 기능 중심이어야 한다.

- 버튼: `Open`, `Copy URL`, `Copy Path`, `Edit`, `Move`, `Delete`, `Reset Site`처럼 명령형으로 쓴다.
- 긴 설명문은 UI 밖의 문서로 보낸다.
- 팝업 안에는 사용법 설명을 길게 쓰지 않는다.
- 같은 의미의 단어를 확장마다 다르게 쓰지 않는다. 예: `Default`, `Light`, `Dark`, `Reset Site`.

## Interaction Rules

- 사용자가 기능을 켜지 않으면 브라우저나 사이트에 영향을 주면 안 된다.
- `Default` 또는 `Off` 상태는 완전한 no-op이어야 한다.
- 사이트별 설정과 전역 설정이 함께 있으면 우선순위를 명확히 한다.
- destructive action은 바로 실행하지 말고, 영향 범위가 크면 dry-run/confirm을 제공한다.
- 자동 스캔, bypass, global 같은 고급 기능은 사용자가 명확히 원하기 전까지 숨기거나 만들지 않는다.

## Browser Extension Manifest

- 실제 브라우저에 보이는 이름은 `manifest.json`의 `name`, `short_name`, `action.default_title`까지 통일한다.
- 단축키는 manifest에 텍스트로 `Command+B`, `Command+M`처럼 적는다. 브라우저 UI가 `⌘B`, `⌘M`처럼 표시하는 것은 정상이다.
- 브라우저/OS 기본 단축키와 충돌할 수 있으므로, 동작하지 않으면 `chrome://extensions/shortcuts`에서 실제 할당 상태를 확인한다.
- 필요 없는 background service worker는 두지 않는다.
- permissions는 필요한 것만 둔다.

예시:

```json
{
  "commands": {
    "_execute_action": {
      "suggested_key": {
        "default": "Ctrl+B",
        "mac": "Command+B"
      },
      "description": "Open Bookmark Search"
    }
  }
}
```

## Implementation Standards

- `innerHTML`로 사용자 데이터나 북마크 데이터를 렌더링하지 않는다. DOM API와 `textContent`를 쓴다.
- 상태는 한 곳에서 계산하고, 화면 표시도 한 함수에서 갱신한다.
- 같은 숫자, 모드, 상태를 여러 DOM 노드에 중복으로 표시하지 않는다.
- CSS 변수 이름은 프로젝트 안에서 일관되게 둔다. 가능하면 `--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--danger`를 쓴다.
- 오래된 클래스나 삭제한 기능의 CSS/JS 흔적을 남기지 않는다.

## Pre-Release Checklist

새 익스텐션 또는 리팩토링 완료 전에 반드시 확인한다.

- 이름이 `manifest.json`, popup title, action title에서 일관적인가?
- 버튼 텍스트가 어떤 길이에서도 밖으로 삐져나가지 않는가?
- `border-radius`가 대부분 `6px` 이하인가?
- 이모티콘, 장식 배지, 중복된 숫자/상태 표시가 없는가?
- 노란/베이지/크림 계열 때문에 화면이 누리끼리해 보이지 않는가?
- 팝업 화면이 잘리지 않고, 스크롤 영역이 의도한 곳에만 있는가?
- 기능을 끈 상태가 실제로 no-op인가?
- 필요 없는 permission, background worker, content script 영향이 없는가?
- `node --check`와 `python3 -m json.tool manifest.json` 검증을 통과했는가?
- 실제 브라우저에서 확장 이름, 팝업, 단축키 표시를 확인했는가?

