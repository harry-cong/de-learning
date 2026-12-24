# 작업 인수인계 문서 (HANDOFF)

작성 시점: 2026-10-08 (최종 갱신 2026-12-12) · 위치: 저장소 루트(`de-learning/`)
다른 모델/세션이 이어서 작업할 수 있도록 지금까지의 요구사항, 결정, 현황, 남은 일을 정리한다.

## 1. 사용자와 목표
- 사용자: 15년 이상 경력의 **백엔드 개발자**. 회사에서 **광고 플랫폼** 구축 중이며 데이터 엔지니어링 실무 기술/개념을 학습하려 함.
- **답변/자료 원칙**: 백엔드 개발자가 이해하기 쉽게 **예시를 자세히** 들어 설명. 비유는 트랜잭션, 샤딩, 멱등성, 큐, binlog 등 백엔드 개념으로.
- 사용자 환경: 저사양 Linux 머신(zsh). **Docker/무거운 툴 설치 금지**, 개념 습득과 사용 예시 중심의 간소화된 실습. 한국어로 응답.

## 2. 사용자가 명시한 요구사항 (누적)
1. 전체 학습 자료는 **HTML 형식**.
2. 실습은 **별개의 웹서비스**로 만들어 **로컬에서 실행**.
3. **시각화를 최대한 활용**(SVG 다이어그램 등).
4. **주요 용어는 마우스 호버 시 설명** 표시.
5. 모듈 내용을 **더 자세히 보강**하고, **주요 툴(서비스) 개념 설명** 추가.
6. 작업 중 지시: node 설치(완료), 다른 에이전트로 모듈 1~3 검수(완료, 결과 반영).
7. (2026-10-08 추가) **모듈 4~7 작업은 사용자 요청으로 일시 중단.** 대신 모듈 1~3에 "회원 개인정보와 광고 행태 데이터 분리" 구조·프로세스를 반영(완료).
   - 사용자 전제: "광고용으로 쓰려면 개인정보와 결합되면 안 된다" → 자료에서는 "기본은 분리, 결합은 별도 명시적 동의 + 가명처리 구역을 통한 구간화 속성만 허용하는 예외 경로"로 정리하고, 법적 판단은 법무/CPO 확인 필요하다고 명시.

8. (2026-10-14 추가) **GCP 환경 기준 수집·처리 아키텍처·서비스·기술 상세**를 추가 → `docs/gcp.html` 신규(17절: 오픈소스↔GCP 매핑, Hot/Warm/Cold 레퍼런스 아키텍처, 용량 산정, Cloud Run 수집기(Go), Pub/Sub 심화·gcloud 설정, Pub/Sub vs Managed Kafka, CDC/파일 수집, Dataflow(Beam Python 예시·트리거·update/drain), BigQuery ELT(DDL·멱등 정산 SQL)·Dataproc·Dataform, 저장소 비교·Bigtable row key, 서빙, Composer DAG, 개인정보 3구역 = 프로젝트+VPC SC+정책 태그, 모니터링 지표, 비용, 로드맵, 체크리스트·퀴즈 5). NAV·index 카드·tools.html 링크, glossary.js에 GCP 그룹 28개(총 126개) 추가. 수치·가격은 공식 문서 재확인 필요하다고 페이지에 명시.

9. (2026-12-12 추가) **모듈 4~7 재개·작성 완료** (사용자 요청 "모듈 4 - 7 을 이어서 생성해줘").
   - 문서: `docs/m4-storage.html`(13절), `m5-batch.html`(13절), `m6-ads.html`(11절), `m7-ops.html`(13절). 각 모듈 퀴즈 5개 + 실습 링크. NAV(`site.js`), 홈 카드(`index.html`, 모듈 3 뒤), m3 → m4 다음 링크 추가.
   - 실습: 실습 5 `/lab5`(storage.js: 20만 행 × 16열, 행/컬럼/+dt 파티션/+정렬·통계 4방식 읽기량, 인코딩별 크기, 작은 파일. 시간은 ×5000 환산 + 파일당 20ms), 실습 6 `/lab6`(batch.js: 7일 클릭, append/overwrite/merge, 원자적 쓰기, dedup, rolling, 재시도·실패 주입, 백필, 실시간 vs 원장 대사), 실습 7 `/lab7`(ads.js: pacing 리포트 지연·in-flight 보정, 빈도 제한 atomic/async/local, 어트리뷰션 4모델·윈도우·리포트 시점·포스트백 dedup, IVT 규칙 정밀도/재현율), 실습 8 `/lab8`(quality.js: 시간 파티션 240개 요약 지표, 조용한 장애 6종 + 정상 프로모션, 규칙 7종, 계절성/고정 기준선, WAP, 클라이언트 측 Avro 스키마 호환성 검사기). API `/api/st/*`, `/api/b/*`, `/api/ad/*`, `/api/q/run`.
   - `glossary.js`에 저장·배치·광고·운영(새 그룹) 용어 60개 추가(총 186개, 키·별칭 충돌 없음 확인).
   - 헤드리스 Chrome으로 모든 시나리오(lab5 s=1..5, lab6 A..F, lab7 P1..P5·빈도·어트리뷰션·IVT, lab8 s=1..5, 스키마 검사)와 문서 4개 렌더·용어 주석·HTML 태그 짝 확인 완료.

10. (2026-12-23 추가) **외부 공개 배포**: GitHub에 소스 저장 + 무료 서비스로 배포, 검증된 기술·보안 중시, **점진적 진행**.
   - 결정: 서버 실습은 전역 상태를 모든 방문자가 공유하고 CPU 소모 요청이 있어 공개 서버로 부적합 → **실습을 브라우저 안에서 실행하는 완전 정적 사이트**로 전환, **GitHub Pages**(Actions 배포)로 호스팅. 외부 CDN/라이브러리 사용 안 함. 로컬 `node server.js`는 개발용으로 유지.
   - 저장소: https://github.com/harry-cong/de-learning (public, 기본 브랜치 main) · 사이트: https://harry-cong.github.io/de-learning/ (HTTPS 강제)
   - 단계: 0 저장소(완료) → 1 문서 배포(완료) → 2a 실습 1~3 브라우저화 → 2b 실습 4~8 브라우저화(privacy의 crypto → Web Crypto) → 3 보안 강화(인라인 스크립트 분리 + `<meta>` CSP, innerHTML·`?s=` 점검, Referrer-Policy) → 4 CI 품질 게이트(링크 검사, 헤드리스 스모크, Dependabot).
   - 배포 구조: `scripts/build-site.sh`가 `_site/` 조립(`/`=docs, 2단계부터 `/lab/`=실습). 워크플로 `.github/workflows/pages.yml`은 액션을 커밋 SHA로 고정, 기본 권한 contents:read, deploy 작업만 pages:write·id-token:write.
   - (2026-12-24, 2a 완료) 모형을 `lab/core/`로 옮겨 ES 모듈화(`lab/package.json` type=module). 라우팅·입력 상한은 `core/api.js` 한 곳(브라우저·서버 공용, 접두어별 지연 로딩). `public/lab.js`의 `api()`는 `IN_BROWSER` 정규식(현재 e|k|s = 실습 1~3)에 맞으면 브라우저에서 직접 실행, 아니면 `/api/*` fetch(공개 사이트에선 JSON이 아니면 "로컬 서버에서 실행" 안내 토스트). 2b에서 정규식에 p|st|b|ad|q 추가하면 됨.
   - URL 구조 통일: 로컬 서버도 `/`=docs, `/lab/`=public, `/lab/core/`=core (예전 `/docs/…`, `/lab1` 경로 폐기). 실습 페이지 링크는 전부 상대경로, `site.js`는 같은 사이트 `lab/`로 연결(file://로 연 경우만 localhost:3000/lab).
   - 검증: 정적 서버(`/de-learning/` 하위 경로, API 없음)에서 lab1 s=1..4, lab2 hot/crash/fix/replay, lab3 s=1..4 모두 정상 · lab5는 안내 토스트. 로컬 서버(PORT=3123)에서 실습 1~8 시나리오, 경로 탈출(`..`, `%2e%2e`) 404, 입력 상한 동작 확인.
   - (2026-12-24, 2b 완료) 실습 4~8도 브라우저 실행. `privacy.js`의 node:crypto → `core/sha256.js`(동기식 SHA-256/HMAC, 직접 구현) + 비밀키는 `crypto.getRandomValues`. 이유: Web Crypto(subtle)는 비동기 전용인데 모형이 `key()`를 동기 호출(생성자 포함). `lab/test/sha256.test.js`가 NIST·RFC 4231 벡터와 node:crypto 대조(CI에서 실행). 학습용 가명 키 계산에만 쓰고 실서비스엔 플랫폼 암호 라이브러리를 쓰라고 주석에 명시.
   - 서버 API(`/api/*`) 제거: `lab.js`의 fetch 경로 삭제, `server.js`는 정적 서빙만(잘못된 % 인코딩 → 400). `core/api.js`의 라우트 테이블은 브라우저 내부 호출용으로 유지.
   - 실습 5의 20만 행 생성은 페이지 로드 시 1회 약 0.8초(저사양 기준) → Web Worker는 복잡도 대비 이득이 작아 보류.
   - 검증: 정적 서버에서 privacy A~E, lab5 1~5, lab6 A~F, lab7 1~5·fasync, lab8 1~5 + 1~3 표본 — 서버 버전과 같은 결과(예: privacy A 80/80 → HMAC 0, C 118명/316건).
   - (2026-12-24, 3단계 완료) 인라인 스크립트 9개 → `<페이지>.page.js`(docs/glossary.page.js, lab/public/lab*.page.js·privacy.page.js). 모든 HTML에 CSP·referrer `<meta>`(정책 전문은 README "보안 정책"). `scripts/check-html.mjs`가 CI에서 CSP 필수 지시어·인라인 스크립트·on* 속성·javascript:·외부 스크립트/스타일·noopener 누락을 검사(일부러 위반을 넣어 탐지 확인). `?s=`는 `CSS.escape` 적용, privacy의 `SC[_q]`는 `Object.hasOwn`.
   - innerHTML 점검 결론: 자유 텍스트 입력이 없음(number 25·checkbox 18·select 31, 용어집 검색어는 화면에 다시 쓰지 않음) → 렌더 값은 모형이 만든 데이터뿐. 그래도 CSP가 주입 스크립트 실행을 막는 2차 방어.
   - 검증: 헤드리스 Chrome `--enable-logging=stderr`로 콘솔 수집(일부러 넣은 인라인 스크립트가 차단·기록되는 것 먼저 확인) → 문서 12페이지 + 실습 시나리오 10개 + 조작된 `?s=`(`__proto__`, 선택자 주입) 모두 콘솔 오류 0. file://로 연 문서도 정상.
   - 한계: Pages는 헤더 설정 불가 → frame-ancestors 미적용(README에 기록).
   - (2026-12-24, 4단계) CI 품질 게이트: `scripts/check-links.mjs`(_site 기준 href/src/import/css url/data-lab + #앵커 + 문서의 `?s=` 딥링크가 실습 버튼으로 존재하는지), `scripts/smoke.mjs`(내장 정적 서버로 /de-learning/ 하위 경로 재현 → Chrome `--dump-dom` + `--enable-logging=stderr`, 53케이스: 콘솔 메시지 0건·오류 토스트 없음·기대 문구). 둘 다 일부러 망가뜨려 탐지 확인(링크 4종, 인라인 스크립트·모듈 export 파손). PR 트리거 추가(배포 없음), Dependabot(github-actions, 매주, 그룹). 스모크 기대 문구는 DOM 원문 기준이라 숫자가 `<b>`로 감싸이면 정규식으로 써야 함.
   - 저장소 설정(2026-12-24): ruleset `protect-main`(기본 브랜치 삭제·강제 푸시 금지, 일반 푸시는 허용 — 필수 상태 검사는 직접 푸시를 막으므로 넣지 않음, 배포는 CI가 막음), Actions 기본 토큰 read·PR 승인 불가, Dependabot 취약점 알림, secret scanning·push protection(원래 켜져 있었음), CodeQL 기본 설정(javascript·actions, 첫 스캔 경보 0건).
   - 5단계 이후 후보(사용자 미승인): 툴팁 실제 마우스 동작 수동 확인, 헤더가 필요하면 Cloudflare Pages 이전 검토, tools.html·gcp.html ↔ 모듈 4~7 교차 링크, 모듈 4~7 별도 검수.

## 3. 현재 산출물 구조
```
de-learning/
├─ README.md            실행/구성 요약
├─ HANDOFF.md           (이 문서)
├─ docs/                정적 학습 문서 (file://로 열림)
│   ├─ index.html       홈: 애니메이션 파이프라인 SVG, 로드맵, 실습 실행법
│   ├─ m1-event-model.html   모듈1 이벤트 모델링 (10절 + 퀴즈)
│   ├─ m2-kafka.html         모듈2 수집 & Kafka (12절 + 퀴즈)
│   ├─ m3-stream.html        모듈3 스트림 처리 (12절 + 퀴즈)
│   ├─ tools.html            도구 사전 (Kafka, Debezium, Schema Registry, Flink, Spark, Kafka Streams,
│   │                        S3/Parquet, Iceberg, ClickHouse, BigQuery 등, Trino, Redis, Airflow, dbt, 운영도구, 선택 가이드)
│   ├─ glossary.html         용어집(검색, glossary.js에서 렌더)
│   ├─ glossary.js           용어 DB: {k,g,a,t,d} 약 90개  ← 호버 설명의 단일 소스
│   ├─ site.js               상단 내비 + 용어 자동 주석(호버 툴팁) + 실습 링크 처리
│   └─ style.css             공통 스타일(라이트/다크, SVG 대비 규칙 포함)
└─ lab/                 실습 웹서비스 (Node, 외부 의존성 0)
    ├─ server.js        로컬 개발 서버(/ 문서, /lab/ 실습, /lab/core/ 모형, /api/*), 127.0.0.1 바인딩, PORT 환경변수
    ├─ rng.js           시드 난수/해시
    ├─ kafka.js         미니 Kafka(파티션, 컨슈머 그룹, eager/cooperative 리밸런스, 커밋, replay, 과금 원장+dedup)
    ├─ stream.js        미니 스트림 프로세서(tumbling window, 워터마크, allowed lateness, side output, 체크포인트, 크래시 복구, upsert/append 싱크)
    ├─ events.js        실습1: 퍼널 생성기, 독립집계 vs 조인 리포트, 중복/유실/차원복사
    ├─ privacy.js / storage.js / batch.js / ads.js / quality.js   실습 4~8 모형
    └─ public/  index.html, lab1~3.html, privacy.html, lab5~8.html, lab.css, lab.js
```

### 동작 방식 핵심
- **용어 호버**: 본문 `<main data-gloss>` 안의 텍스트를 `site.js`가 `glossary.js`의 별칭(a)으로 매칭해 `<span class="term">`으로 감쌈. **h2 섹션마다 용어의 첫 등장만**. 제외 대상: pre/code/svg/a/h1~h3/label/.panel/.kpis/.legend/.log/.member/th/버튼류. 새 용어는 `glossary.js` 배열에 추가만 하면 됨.
- **문서 → 실습 링크**: `<a class="lablink" data-lab="lab2">` 형태. site.js가 `http://localhost:3000/lab2`로 연결(`data-labhost`로 변경 가능, lab 페이지에서는 `self`).
- **실습 시나리오 딥링크**: `/lab/lab1.html?s=1..4`, `/lab/lab2.html?s=hot|crash|fix|replay`, `/lab/lab3.html?s=1..4` (README 참고).
- **SVG 다크모드 규칙**: 파스텔 박스 안 글자는 `class="bt"`(고정 #111), 박스 밖 글자는 기본(`var(--fg)`). 새 SVG도 이 규칙 유지.
- 모든 SVG는 `<div class="svgw">`로 감싸 모바일에서 가로 스크롤(최소폭 640px).

## 4. 실행/검증 방법
```
export PATH="$HOME/.local/node/bin:$PATH"     # node v24.21.0, ~/.local/node (sudo 불가라 tarball 설치, ~/.zshrc 등록됨)
cd lab && node server.js                       # http://localhost:3000
```
- 문법 검사: `node --check lab/*.js`, HTML의 `<script>`를 추출해 `node --check`.
- 렌더/동작 확인(헤드리스): `google-chrome --headless=new --disable-gpu --no-sandbox --virtual-time-budget=8000 --dump-dom "http://localhost:3123/lab2?s=crash"` 또는 `--screenshot=파일.png`. 딥링크(`?s=`)로 시나리오를 자동 실행해 결과 DOM 확인.
- 지금까지 확인된 사실: 실습 3개 페이지 로드·시나리오 결과 정상(크래시 후 append 싱크는 이중 집계, upsert 싱크는 정확; 커밋 전 크래시 시 중복 과금, dedup으로 해결). 문서 페이지 렌더 정상.

## 4.5 개인정보 분리 내용 위치 (2026-10-08 반영)
- `docs/m1-event-model.html` 8절: 법·정책 배경(가명정보 특례 범위, 맞춤형 광고 가이드라인, ATT/광고ID 옵트아웃), 데이터 분류표, **3구역 아키텍처(A 회원 / B 가명처리·동의 / C 광고, A↔C 직접 연결 금지)**, ad_key = HMAC(비밀키, ADID)·목적별 키·키 교체, 동의 스냅샷 스키마와 용도별 근거표, 수집~파기 10단계 프로세스, 회원정보 결합 예외 경로(시퀀스), 안티패턴. 이벤트 예시의 `user_hash`는 전부 `ad_key`로 교체(m1~m3).
- `docs/m2-kafka.html` 10절: Kafka는 개별 삭제가 어려움 → 들어가기 전 차단, 클러스터 분리, consent/user-attr(compacted+tombstone)/erasure/quarantine 토픽, 암호화·ACL·스키마 금지 필드·PII 탐지.
- `docs/m3-stream.html` 10절: Privacy Gate 잡(동의 상태 keyed join, 더 제한적인 동의 우선, fail-closed, personalization/measurement/quarantine 라우팅), 철회 전파 경로표, k-익명성·민감 카테고리 차단.
- `docs/tools.html` "개인정보 보호" 절(KMS/Vault, CMP, Presidio/Macie/Cloud DLP, Ranger 등 카탈로그, Iceberg 행 삭제), `glossary.js` 개인정보 그룹 24개 용어 추가(총 98개).
- **실습 4 (개인정보)** `/privacy` 추가 완료: `lab/privacy.js`(A 회원 200명 → B 수집 게이트웨이(HMAC/SHA-256/raw 키, allowlist, PII 격리) → C 프라이버시 게이트(동의 판정 restrictive/snapshot, 세그먼트·Redis·레이크, k-익명·민감 차단, 철회 전파, 레이크 삭제 배치, 재식별 공격)), `lab/public/privacy.html`, API `/api/p/*`. 시나리오 `?s=A..E`(해시 재식별 / 디버깅 필드 유입 / 철회 후 지연 이벤트 / 철회 전파 / 작은·민감 세그먼트) 모두 헤드리스 검증 완료. 문서 m1·m2·m3의 개인정보 절과 docs/index, lab 홈에서 링크.

## 5. 남은 작업 (우선순위 순)
0. (완료 2026-12-12) 모듈 4~7 + 실습 5~8. 남은 선택 사항: `tools.html`에 모듈 4~7 교차 링크(현재 없음), `gcp.html`과 모듈 4~7의 상호 링크 보강, 모듈 4~7 별도 에이전트 검수.
1. 사용자의 다음 지시 대기.
2. **보강본(모듈 1~3 + 도구 사전 + 실습)에 대한 재검수**: 첫 검수는 이전 버전(단일 HTML 시뮬레이터)에 대해 수행됨. 새 버전은 아직 별도 에이전트 검수 전. 사용자에게 제안한 상태이며 아직 답변 없음.
3. 이전 검수의 낮은 우선순위 지적 중 새 구조에서 해당되는 것 재확인: 다크모드 대비(버튼은 다크에서 어두운 글자로 CSS 처리됨), 모바일 SVG 가독성(가로 스크롤로 대응), 입력값 범위 검증(서버 일부 clamp 있음, UI는 최소).
4. (선택) 호버 툴팁의 실제 마우스 동작은 헤드리스에서 검증하지 못함 → 브라우저에서 수동 확인 필요(`.term` mouseover → `#tip` 표시, 모바일은 탭).

## 6. 주의사항/함정 (이미 겪은 것)
- 2026-10-08 기준 사용자 PC의 3000 포트에 **이전 버전 실습 서버(node server.js, 22:08 시작)** 가 떠 있었음 → 새 기능(/privacy)을 보려면 사용자가 재시작해야 함. 테스트는 `PORT=3123`으로.
- **`pkill -f "node server.js"`를 쓰면 같은 명령줄을 가진 자기 셸이 죽는다**(exit 144). 서버 종료는 PID를 특정해서 하거나 백그라운드 작업 ID로 관리.
- 이 머신은 `sudo` 비밀번호가 필요해 패키지 설치 불가 → 사용자 영역(`~/.local`)에만 설치. 기본 `node`는 PATH에 없을 수 있으니 위 export 필요.
- 임시 파일/스크린샷은 세션 scratchpad(`/tmp/claude-1000/.../scratchpad`)에 둠. 이전 버전 단일 파일 시뮬레이터(m1~m3, common.js, style.css)는 scratchpad의 `old/`로 옮겨 둠(프로젝트에는 없음, 필요 없음).
- 광고 도메인 설명의 정확성 주의: (a) 캠페인 단위 CTR은 조인 없이 독립 집계 가능, 조인 필수는 노출 전용 차원/어트리뷰션/어뷰징 검증, (b) 프로듀서 재전송은 idempotence로 방지되고 실제 중복은 컨슈머 재처리/클라이언트 재시도/replay, (c) Redis SETNX만으로 dedup은 유실/TTL 문제 → DB unique 제약과 한 트랜잭션, (d) "정확히 한 번 = 최소 한 번 전달 + 멱등 처리" 프레이밍 유지, (e) 마지막 윈도우는 워터마크가 안 닿으면 미확정으로 표기.
- 실습 모형은 단순화(단일 브로커, 복제 없음, 하트비트/세션 타임아웃 없음, range 할당, 단일 스레드)이며 화면과 index에 명시됨. 새 실습도 "무엇을 단순화했는지" 표시할 것.

## 7. 작업 스타일 메모
- 사용자는 계획(plan mode) 승인 흐름을 사용함. 큰 방향 변경 시 요구사항을 이 문서 2절에 추가할 것.
- 기능을 바꾸면 **헤드리스 Chrome으로 직접 실행해 결과를 확인**한 뒤 보고. 확인하지 못한 것은 솔직히 구분해서 보고(예: 호버 동작).
- 새 페이지/스크립트 규칙: 인라인 `<script>`·`on*=` 금지, `<head>`에 CSP·referrer meta 복사, 외부 리소스 금지. `node scripts/check-html.mjs`로 확인.
- 커밋 규칙: 2026-12-23부터 git 저장소(origin = GitHub harry-cong/de-learning). main 푸시 = 공개 사이트 배포이므로 검증 후 푸시. 단계별 계획 진행은 사용자 승인됨.
