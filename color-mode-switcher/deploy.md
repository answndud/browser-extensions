# Chrome Web Store 배포 가이드

Color Mode Switcher를 Chrome Web Store에 배포하기 위한 체크리스트입니다.

## 배포 전 확인

- `manifest.json`의 이름이 `Color Mode Switcher`인지 확인
- macOS 단축키가 `Command+M`으로 제안되어 있는지 확인
- 아이콘 PNG 준비: `icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`
- 스크린샷 준비: 1280x800 또는 640x400
- 개인정보 처리방침 URL 준비
- 배포 ZIP 생성

## ZIP 생성

```bash
cd /Users/alex/project/browser-extensions

zip -r color-mode-switcher.zip "color- mode-switcher" \
  -x "*.DS_Store" \
  -x "*/.git/*" \
  -x "*.md"
```

## 스토어 등록 정보

| 필드 | 값 |
|------|----|
| 이름 | Color Mode Switcher |
| 요약 | 웹사이트의 라이트, 다크, 시스템 컬러 모드를 사이트별로 전환합니다 |
| 카테고리 | 접근성 |
| 언어 | 한국어 |

## 상세 설명 예시

```text
Color Mode Switcher

웹사이트의 컬러 모드를 원하는 방식으로 전환하세요.

주요 기능:
- System, Light, Dark 모드 지원
- 기본 Off 상태에서는 사이트에 영향 없음
- 사이트별 설정 저장
- 전역 기본 모드 설정
- 특정 사이트 제외
- 묻히는 글자색을 줄이는 대비 보정
- 동적 페이지 재분석

개인정보:
- 외부 서버 연결 없음
- 설정은 브라우저 로컬 저장소에만 저장
```

## 개인정보 처리방침 예시

```markdown
# 개인정보 처리방침

Color Mode Switcher는 개인정보를 수집하지 않습니다.

## 로컬 저장 데이터

- 사이트별 컬러 모드 설정
- 전역 기본 컬러 모드
- 제외 사이트 목록
- 대비 보정 설정

위 데이터는 브라우저 로컬 저장소에만 저장되며 외부 서버로 전송되지 않습니다.
```
