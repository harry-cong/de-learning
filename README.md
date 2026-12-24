# 광고 플랫폼 데이터 엔지니어링 학습 자료

백엔드 개발자를 위한 데이터 엔지니어링 학습 자료 + 로컬 실습 서비스.

## 구성
- `docs/` — 학습 문서 (정적 HTML, 더블클릭으로 열림)
  - `index.html` 홈 · `m1-event-model.html` · `m2-kafka.html` · `m3-stream.html` · `m4-storage.html`(저장소) · `m5-batch.html`(배치·워크플로) · `m6-ads.html`(광고 도메인 심화) · `m7-ops.html`(운영·데이터 품질) · `gcp.html`(GCP 수집·처리 아키텍처) · `tools.html`(도구 사전) · `glossary.html`(용어집)
  - 점선 밑줄 용어에 마우스를 올리면 설명 표시 (`glossary.js` 한 곳에서 관리)
- `lab/` — 실습 (외부 패키지 없음)
  - `core/` 실습 모형 ES 모듈 — 브라우저와 Node가 같은 코드를 씀
    - `api.js` 라우터(입력 상한 포함) · `sha256.js` 동기식 SHA-256/HMAC(실습 4 가명 키) · `kafka.js` 미니 Kafka · `stream.js` 미니 스트림 프로세서 · `events.js` 이벤트 퍼널 · `privacy.js` 개인정보 분리
    - `storage.js` 저장소 레이아웃(실습 5) · `batch.js` 정산 배치(실습 6) · `ads.js` pacing·빈도·어트리뷰션·IVT(실습 7) · `quality.js` 데이터 품질(실습 8)
  - `public/` 화면 (`lab.js`의 `api()`가 `core/api.js`를 브라우저 안에서 직접 호출 — 서버 API 없음)
  - `server.js` 로컬 정적 서버 (공개 사이트와 같은 URL 구조) · `test/` 단위 테스트 (`node --test lab/test/*.test.js`)

## 실습 서비스 실행
```
export PATH="$HOME/.local/node/bin:$PATH"   # 새 터미널은 ~/.zshrc에 이미 등록됨
cd lab && node server.js                     # http://localhost:3000 (문서 /, 실습 /lab/)
PORT=4000 node server.js                     # 포트 변경
```
`/lab/lab1.html?s=3`, `/lab/lab2.html?s=crash`, `/lab/lab3.html?s=4`, `/lab/lab5.html?s=1..5`, `/lab/lab6.html?s=A..F`, `/lab/lab7.html?s=1..5`, `/lab/lab8.html?s=1..5` 처럼 `?s=시나리오`를 붙이면 시나리오가 자동 실행된다.
서버는 127.0.0.1에만 바인딩된다(외부 접근 불가).

## 용어/도구 추가 방법
`docs/glossary.js` 배열에 `{k,g,a,t,d}` 항목을 추가하면 모든 페이지 본문에서 자동으로 호버 설명이 붙는다 (섹션당 첫 등장만).

## 배포 (GitHub Pages)
- 공개 주소: https://harry-cong.github.io/de-learning/
- `main` 브랜치에 푸시하면 `.github/workflows/pages.yml`이 `scripts/build-site.sh`로 `_site/`를 조립해 배포한다.
- 배포 구조: `/` 문서, `/lab/` 실습 화면, `/lab/core/` 실습 모형(브라우저에서 실행). 서버 코드는 배포하지 않는다.
- 실습 1~8 모두 브라우저 안에서 실행된다(방문자별 상태 분리, 서버로 보내는 데이터 없음).
- CI(`.github/workflows/pages.yml`): 아래를 모두 통과해야 배포된다. PR에서는 검사만 하고 배포하지 않는다.
  1. JS 문법 검사 · 2. 보안 규칙 `node scripts/check-html.mjs` · 3. 단위 테스트 `node --test lab/test/*.test.js`
  4. 빌드 `./scripts/build-site.sh` · 5. 내부 링크 `node scripts/check-links.mjs` · 6. 스모크 `node scripts/smoke.mjs`(헤드리스 Chrome으로 문서 12쪽 + 실습 시나리오 실행, 콘솔 오류 0건·기대 결과 확인)
  - 로컬에서도 같은 명령으로 실행 가능(모두 외부 패키지 없음). 스모크는 `CHROME=/경로/chrome`으로 Chrome 지정.
- Dependabot이 매주 GitHub Actions 업데이트 PR을 만든다(위 검사를 거친 뒤 사람이 병합).

## 보안 정책
- 서버 코드 없음(정적 파일만 배포), 외부 CDN·라이브러리·폰트 없음, 실습 데이터는 브라우저 탭 밖으로 나가지 않음.
- 모든 HTML에 CSP `<meta>`: `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'none'; manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'` + `Referrer-Policy: no-referrer`.
  - 인라인 `<script>`·`on*=` 속성 금지 → 페이지 스크립트는 `<페이지>.page.js`로 분리. 새 페이지도 같은 규칙(어기면 CI 실패).
  - `style-src 'unsafe-inline'`은 의도적 허용(스타일 속성이 많음). 스크립트 실행은 막히므로 위험이 낮다고 판단.
- 한계: GitHub Pages는 응답 헤더를 바꿀 수 없어 `frame-ancestors`(클릭재킹 방지)·HSTS 세부 설정은 적용 불가. 상태를 바꾸는 서버 동작이 없어 영향은 작다. 필요해지면 헤더를 지원하는 호스팅(Cloudflare Pages 등)으로 이전.
- 저장소 보호: `main` 삭제·강제 푸시 금지(ruleset), Actions 토큰 기본 읽기 전용, secret scanning·push protection, Dependabot 취약점 알림, CodeQL 코드 스캔.
