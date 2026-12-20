# CLF Note · Next.js 정적 웹

Node 24에서 `npm ci` 후 `npm run dev`를 실행합니다. [개발 화면](http://127.0.0.1:5173/)에서 확인하세요.

## CLF Note API 연결

- `npm run dev` 실행 후 이메일과 비밀번호로 로그인합니다. Cognito 공개 앱 클라이언트에서 이메일 로그인, ALLOW_USER_SRP_AUTH와 토큰 갱신을 지원해야 합니다. Hosted UI나 리디렉션을 사용하지 않습니다.
- Amplify가 탭별 sessionStorage에 인증 세션을 관리합니다. API에는 Access Token만 Bearer로 전달합니다. 개발 모드에서는 수동 토큰 연결도 가능합니다.
- 개발용 `000` / `000`은 서버에 연결하지 않는 로컬 예시 모드입니다.
- Next.js 개발 서버는 `/api/`를 [Swagger 서버](https://d2wpgxbf6jk67.cloudfront.net/api/swagger-ui/index.html)로 전달합니다. 배포 시에도 같은 출처의 `/api/` 경로가 백엔드로 전달되도록 설정해야 합니다.
- 비밀번호, 토큰, 앱 클라이언트 시크릿을 프론트엔드 소스나 환경 파일에 넣지 마세요.
- Node 24에서 `node --test tests/api.test.mjs`로 API 요청 형식을 검증합니다.

## 빌드와 검증

```sh
npm run lint
npm test
npm run build
node tests/browser.mjs
```

브라우저 테스트는 설치된 Chrome으로 out/ 정적 파일을 읽고 API 응답을 모의합니다. `npm run preview`는 Python 3으로 4173 포트에서 정적 파일만 제공합니다. 실제 API가 필요한 로컬 테스트는 개발 서버를 사용하세요. 이전 Vite의 dist/는 배포하지 않습니다.

## 배포

GitHub Actions의 CLF Note static web을 수동 실행합니다. 기본값은 검증과 빌드 산출물 보관입니다. 배포할 때만 publish를 선택합니다.

- 저장소 변수 NEXT_PUBLIC_MCP_URL에 실제 MCP 주소를 설정합니다. 비어 있으면 설정 화면에 예시 주소가 표시됩니다.
- production 환경에서 WEB_BUCKET, CLOUDFRONT_DISTRIBUTION_ID, WEB_DEPLOY_ROLE_ARN을 설정합니다. 웹 전용 버킷과 production 환경으로 제한한 GitHub OIDC 역할을 사용합니다. 배포 역할에는 대상 버킷 목록 조회와 파일 업로드, 대상 배포 조회와 무효화 생성·조회 권한이 필요합니다.
- CloudFront 기본 원본은 웹 버킷, 기본 루트 객체는 index.html입니다. /api/*는 백엔드 원본으로 보내고 캐시를 비활성화합니다. Authorization, Content-Type, 쿼리 문자열을 전달하고 GET, POST, PATCH, DELETE 및 OPTIONS를 허용합니다. /api/* 오류를 index.html로 대체하지 않습니다.
- AI 질문과 기록 저장은 브라우저에서 120초, 그 외 요청은 30초를 기다립니다. CloudFront와 ALB 제한은 인프라 담당자와 별도 확인합니다.
- 복구 시 이전 정상 커밋의 워크플로를 다시 실행하고 캐시 무효화 완료 후 화면을 확인합니다. 예전 해시 파일은 삭제하지 않습니다.

## 배포 후 확인

실제 URL, 배포 커밋, MCP 주소와 확인 시각을 기록합니다. 두 테스트 계정으로 로그인, 연속 질문, 저장, 상세 이동, 피드백, 검색, 추천 질문, 세션 삭제 후 QA 유지, 새로고침과 사용자별 데이터 격리를 확인합니다. CloudFront 오류율·응답 시간과 NAT 사용량·비용은 AWS에서 확인합니다.
