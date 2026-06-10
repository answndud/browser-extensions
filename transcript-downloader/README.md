# YouTube Transcript Downloader Enhanced

YouTube 영상의 트랜스크립트를 편리하게 다운로드할 수 있는 크롬 익스텐션입니다.

## 기능

1. **버튼 클릭 다운로드**: YouTube 영상 페이지에서 "Show transcript" 버튼 옆에 있는 "Transcript download" 버튼을 클릭하여 다운로드
2. **우클릭 메뉴 다운로드**: YouTube 영상 링크를 마우스 우클릭하면 나타나는 "YouTube 트랜스크립트 다운로드" 옵션을 선택하여 다운로드

## 설치 방법

1. 크롬 브라우저에서 `chrome://extensions/` 페이지로 이동
2. "개발자 모드" 토글을 활성화
3. "압축해제된 확장 프로그램을 로드합니다" 클릭
4. 이 폴더(`transcript_downloader_enhanced`)를 선택

## 사용 방법

### 방법 1: 버튼 클릭
1. YouTube 영상 페이지로 이동
2. "Show transcript" 버튼 옆에 있는 빨간색 "Transcript download" 버튼 클릭
3. 자동으로 트랜스크립트가 텍스트 파일로 다운로드됩니다

### 방법 2: 우클릭 메뉴
1. YouTube 영상 링크에 마우스 우클릭
2. 컨텍스트 메뉴에서 "YouTube Transcript 다운로드" 선택
3. 새 탭에서 영상이 열리고 자동으로 트랜스크립트가 다운로드됩니다

## 지원 URL 패턴

- `https://www.youtube.com/watch?v=...`
- `https://youtube.com/shorts/...`
- `https://youtu.be/...`

## 특징

- 타임스탬프 없이 순수한 텍스트만 추출
- 비디오 제목을 파일명으로 사용
- 자동으로 자막 패널을 열어 트랜스크립트 추출
