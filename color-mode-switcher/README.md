# Color Mode Switcher

웹사이트의 컬러 모드를 사이트별로 전환하는 Chromium 기반 브라우저 확장 프로그램입니다.

## 기능

- **Off**: 아무 설정도 적용하지 않음
- **System**: 운영체제 컬러 모드에 맞춰 자동 적용
- **Light**: 현재 사이트를 밝은 모드로 보정
- **Dark**: 현재 사이트를 어두운 모드로 보정
- **Default**: 현재 사이트는 전역 기본값을 사용
- **사이트 제외**: 특정 사이트에서는 확장 동작을 끔
- **대비 보정**: 보이지 않거나 묻히는 텍스트를 자동으로 재조정
- **재분석**: 동적으로 로드된 페이지 영역의 색상 대비를 다시 계산

## 설치 방법

1. 브라우저에서 `chrome://extensions`, `brave://extensions`, 또는 `edge://extensions` 열기
2. 개발자 모드 활성화
3. 압축해제된 확장 프로그램 로드 선택
4. `color- mode-switcher` 폴더 선택

## 단축키

- macOS: `Command+M`으로 제안되어 있지만, 일부 브라우저에서는 macOS의 창 최소화 단축키가 우선할 수 있습니다.
- Windows/Linux: `Ctrl+M`

## 파일 구조

```text
color- mode-switcher/
├── manifest.json      # 확장 프로그램 설정
├── settings.js        # 저장소와 설정 key 정책
├── theme-engine.js    # 테마 적용, 대비 보정, 동적 DOM 처리
├── content.js         # 페이지와 확장 메시지 연결
├── inject.css         # 초기 주입용 최소 스타일
├── popup.html         # 팝업 UI
├── popup.css          # 팝업 스타일
├── popup.js           # 팝업 동작
├── background.js      # 서비스 워커
└── icons/             # 아이콘 폴더
```

## 개인정보

Color Mode Switcher는 외부 서버로 데이터를 전송하지 않습니다. 사이트별 모드, 전역 모드, 제외 사이트, 대비 보정 설정은 브라우저의 로컬 저장소에만 저장됩니다.
