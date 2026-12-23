# 광고 플랫폼 데이터 엔지니어링 학습 자료

백엔드 개발자를 위한 데이터 엔지니어링 학습 자료 + 로컬 실습 서비스.

## 구성
- `docs/` — 학습 문서 (정적 HTML, 더블클릭으로 열림)
  - `index.html` 홈 · `m1-event-model.html` · `m2-kafka.html` · `m3-stream.html` · `m4-storage.html`(저장소) · `m5-batch.html`(배치·워크플로) · `m6-ads.html`(광고 도메인 심화) · `m7-ops.html`(운영·데이터 품질) · `gcp.html`(GCP 수집·처리 아키텍처) · `tools.html`(도구 사전) · `glossary.html`(용어집)
  - 점선 밑줄 용어에 마우스를 올리면 설명 표시 (`glossary.js` 한 곳에서 관리)
- `lab/` — 실습 웹서비스 (Node.js, 외부 패키지 없음)
  - `server.js` 서버 · `kafka.js` 미니 Kafka · `stream.js` 미니 스트림 프로세서 · `events.js` 이벤트 퍼널 · `privacy.js` 개인정보 분리
  - `storage.js` 저장소 레이아웃(실습 5) · `batch.js` 정산 배치(실습 6) · `ads.js` pacing·빈도·어트리뷰션·IVT(실습 7) · `quality.js` 데이터 품질(실습 8) · `public/` 화면

## 실습 서비스 실행
```
export PATH="$HOME/.local/node/bin:$PATH"   # 새 터미널은 ~/.zshrc에 이미 등록됨
cd lab && node server.js                     # http://localhost:3000
PORT=4000 node server.js                     # 포트 변경
```
`/lab1?s=3`, `/lab2?s=crash`, `/lab3?s=4`, `/lab5?s=1..5`, `/lab6?s=A..F`, `/lab7?s=1..5`, `/lab8?s=1..5` 처럼 `?s=시나리오`를 붙이면 시나리오가 자동 실행된다.
서버는 127.0.0.1에만 바인딩된다(외부 접근 불가).

## 용어/도구 추가 방법
`docs/glossary.js` 배열에 `{k,g,a,t,d}` 항목을 추가하면 모든 페이지 본문에서 자동으로 호버 설명이 붙는다 (섹션당 첫 등장만).

## 배포 (GitHub Pages)
- 공개 주소: https://harry-cong.github.io/de-learning/
- `main` 브랜치에 푸시하면 `.github/workflows/pages.yml`이 `scripts/build-site.sh`로 `_site/`를 조립해 배포한다.
- 현재 배포 범위: 학습 문서(`docs/`). 실습은 브라우저 실행 버전으로 옮기는 중이며, 그 전까지는 로컬 서버로 실행한다.
