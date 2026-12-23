#!/usr/bin/env bash
# 정적 사이트 조립: _site/ 아래에 배포할 파일만 모은다.
#   /        ← docs/ (학습 문서)
#   /lab/    ← 실습 (2단계에서 브라우저 실행 버전으로 추가 예정)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir -p _site
cp -r docs/. _site/
# 정적 호스팅에서 Jekyll 처리 비활성화 (밑줄 파일 등 그대로 서빙)
touch _site/.nojekyll
echo "built: $(find _site -type f | wc -l) files"
