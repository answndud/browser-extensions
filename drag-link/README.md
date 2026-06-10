# Drag Link Opener

Chromium 기반 브라우저, Brave 포함, 에서 마지막으로 드래그한 화면 영역과 겹치는 링크들을 중복 제거해서 새 탭으로 여는 Manifest V3 확장입니다.

## 설치

1. Brave에서 `brave://extensions`를 엽니다.
2. 오른쪽 위 `Developer mode`를 켭니다.
3. `Load unpacked`를 누르고 이 폴더를 선택합니다.

## 사용법

1. 웹페이지에서 링크들이 있는 영역을 마우스로 드래그합니다.
2. macOS에서는 `Command+Shift+L`을 누릅니다.
3. 드래그 사각형과 겹치는 `http`/`https` 링크들이 현재 탭 오른쪽에 비활성 새 탭으로 열립니다.

단축키는 `brave://extensions/shortcuts`에서 바꿀 수 있습니다. 다른 운영체제의 기본값은 `Alt+Shift+L`입니다.

## 동작 기준

- 같은 URL은 한 번만 엽니다.
- 링크 전체가 영역 안에 들어오지 않아도, 링크의 화면상 사각형이 드래그 영역과 겹치면 대상입니다.
- 숨겨진 링크, `mailto:`, `javascript:` 같은 비웹 URL은 열지 않습니다.
