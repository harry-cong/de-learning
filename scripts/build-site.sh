#!/usr/bin/env bash
# 정적 사이트 조립: _site/ 아래에 배포할 파일만 모은다. (로컬 서버 server.js와 같은 URL 구조)
#   /           ← docs/        학습 문서
#   /lab/       ← lab/public/  실습 화면
#   /lab/core/  ← lab/core/    실습 모형 ES 모듈 (브라우저에서 실행)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir -p _site/lab/core
cp -r docs/. _site/
cp -r lab/public/. _site/lab/
cp lab/core/*.js _site/lab/core/
touch _site/.nojekyll   # Jekyll 처리 비활성화 (파일을 그대로 서빙)
echo "built: $(find _site -type f | wc -l) files"
