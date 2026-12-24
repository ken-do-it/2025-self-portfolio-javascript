# 서울문화산책 · Hiken

[운영 사이트](https://www.hiken.org/)에서 한국어·영어·일본어·스페인어로 서울 문화행사를 검색하고 지도와 일정으로 확인할 수 있습니다.

## 유지보수 기준

- 한지 배경과 비취 강조색은 `src/styles/tokens.css`에서 관리합니다. 포스터는 전체 이미지를 보존하고 상세 화면에서 전체 제목을 제공합니다.
- 새 기능은 실제 사용자 요청이 있을 때 검토합니다. 장애, 잘못된 정보, 접근성 문제, 보안 업데이트는 재현 절차와 회귀 검사를 함께 남깁니다.
- 운영 비밀값은 Vercel과 로컬의 무시된 `.env.local`에만 둡니다. 예시에는 실제 값을 넣지 않습니다.

## 로컬 점검

Node.js 24에서 `npm ci` 후 `npm run dev`로 타입, 테스트, 배포 파일을 확인하고 서버를 시작합니다. 별도 터미널에서 첫 실행 시 `npx playwright install chromium webkit firefox`로 검사 도구를 준비합니다.

```sh
npm run test:layout
npm run test:mobile -- http://127.0.0.1:4173/ 390 chromium
npm run test:mobile -- http://127.0.0.1:4173/ 375 webkit
npm run test:mobile -- http://127.0.0.1:4173/ 412 firefox
npm run test:mobile -- http://127.0.0.1:4173/ 1280 chromium
npm run test:recovery
```

실제 행사 검색 결과가 필요한 테스트입니다. 실패하면 데이터 공급 상태와 화면 오류를 구분합니다. 배포와 복구는 [운영 문서](../DEPLOYMENT.md)를 참고하세요.
