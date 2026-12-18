# VICE.DB 운영 가이드

## 1. 구조 한눈에 보기

```
Google Sheet (Vehicles, Map_Pins)  ──┐
images-src/vehicles/<id>.png       ──┼─▶ npm run build ─▶ dist/ (정적 HTML 74+페이지, sitemap.xml) ─▶ Cloudflare (Workers 정적 사이트)
                                     │   ① fetch-data   시트 → src/data/*.json
                                     │   ② process-images  스크린샷 → WebP 1280/640
                                     └   ③ vite build + prerender  페이지별 HTML·메타·sitemap
```

- 시트를 고친 뒤 **배포(빌드)가 한 번 돌아야** 사이트에 반영됩니다. 아래 "4. 자동 배포"를 설정하면 매일 자동 반영됩니다.
- 시트 다운로드가 실패해도 마지막으로 커밋된 `src/data/*.json`으로 빌드는 계속 성공합니다.

## 2. 시트 컬럼

### Vehicles 탭
| 컬럼 | 필수 | 설명 |
|---|---|---|
| id | ✅ | URL이 됩니다 (`/vehicles/<id>/`). **한번 정하면 바꾸지 마세요** (검색 순위가 초기화됨). 소문자-하이픈 |
| name, manufacturer, class, real_car | ✅ | name에 제조사를 포함해도 됩니다 (중복 표시 안 됨) |
| price, speed, accel, handling | | 숫자. 성능은 0~100 |
| free_spawn, pin_id | | Yes/No, Map_Pins의 pin_id |
| description | | **차별화 포인트.** 2~4문장, 직접 몰아본 느낌·용도·팁 |
| **verified** | 추가 | `Yes` = 게임에서 직접 확인 or 신뢰 출처 2곳. 비우면 "Unverified" 경고 표시 |
| **source_url** | 추가 | 미검증일 때 근거 링크 |
| **updated** | 추가 | `2026-11-21` 형식. sitemap lastmod에 사용 |
| **image_credit** | 추가 | 직접 찍은 사진이 아닐 때만 (예: `Rockstar Games Newswire`) |
| image_url | ❌ 사용 안 함 | 실물차 스톡사진은 더 이상 표시하지 않음. 열 삭제해도 됨 |

### Map_Pins 탭
기존 컬럼 + **verified** (Yes/비움).

## 2-1. 위치 핀 + 유튜브 영상 등록 (핵심 작업)

사이트의 중심은 **위치 지도**입니다. 핀마다 짧은 설명과, 그 장소가 나오는 유튜브 영상의 **해당 시간**을 연결합니다.

### Map_Pins 탭 열
| 열 | 필수 | 설명 |
|---|---|---|
| pin_id | ✅ | 고유 번호 (예: `pin-101`). 바꾸지 마세요 |
| category | ✅ | `Weapon` / `Collectible` / `Money Spot` / `Free Car` / `Property` / `Activity` |
| title | ✅ | 짧은 이름 (예: `Rocket Launcher Drop`). URL이 됩니다 |
| region | ✅ | 지역 이름 |
| map_x, map_y | ✅ | 좌표. 지도 주소 끝에 `?coords`를 붙여 열고 위치를 클릭하면 값이 복사됩니다 → `https://gta6vicedb.com/?coords` |
| description | ✅ | **직접 쓴 2~3문장 길안내.** 예: "공항 남쪽 격납고 2층, 계단 옆 상자. 밤엔 경비 2명." 영상 내용을 옮겨 적지 말고 내 말로 |
| video_url | | 유튜브 공유 링크. 영상에서 **공유 → "시작 시간" 체크 → 복사** (예: `https://youtu.be/AbCdEfGhIjK?t=192`) |
| channel_name, channel_url | | 비워두면 빌드 때 유튜브에서 자동으로 채움 |
| verified | | 내가 게임에서 직접 확인했으면 `Yes` |
| slug | | 비워두면 title로 자동 생성. 한번 정하면 바꾸지 마세요 |
| updated | | `2026-12-01` 형식 |
| linked_car_id | | 무료 차량 핀이면 차량 id |

> 기존 시트에 열이 없다면 `sheet-video-columns.gs` 스크립트로 한 번에 추가합니다 (Apps Script → `addVideoColumns` 실행).

### 어떤 핀이 페이지가 되나
- `video_url`이 있거나 `verified=Yes`인 핀만 **개별 페이지**(`/locations/<slug>/`)와 카테고리 페이지(`/weapons/` 등)에 나옵니다.
- 나머지 핀은 지도에만 표시됩니다 (근거 없는 핀이 검색에 노출되지 않도록).

### 이미지 규칙
- ✅ 내 Xbox 스크린샷: `images-src/locations/<slug>.png`로 업로드 (slug = 페이지 주소 마지막 부분)
- ✅ 스크린샷이 없으면 유튜브 공식 썸네일이 영상 링크로 자동 표시됨
- ❌ **다른 유튜버 방송 화면 캡처 금지** (그 유튜버 저작물. 허락받은 경우만, 그때는 image_credit 표기)

### 핀 1개 등록 흐름 (1~2분)
1. 영상에서 장소가 나오는 순간 일시정지 → 공유 → 시작 시간 체크 → 링크 복사
2. `https://gta6vicedb.com/?coords` 에서 같은 위치 클릭 → 좌표 복사
3. 시트에 한 줄 추가 (title, category, region, 좌표, 내 설명, video_url)
4. 다음날 05:17 자동 배포 (급하면 Actions → Run workflow)

## 3. 차량 이미지 (Xbox)

1. 게임 포토모드에서 촬영. **규칙: 차 측면 3/4 앞각도, 낮 시간, 차가 화면 중앙, HUD 끄기.** 16:9로 중앙 자동 크롭됩니다.
2. Xbox 설정 → 환경설정 → 캡처 및 공유 → **OneDrive 자동 업로드** 켜기. (캡처 해상도는 1080p SDR 권장: 파일이 작음)
3. PC/폰에서 OneDrive의 캡처 파일을 **차량 id로 이름 변경** (`grotti-cheetah.png`).
4. GitHub 저장소 → `images-src/vehicles/` → Add file → Upload files → Commit.
5. Cloudflare가 자동 빌드 → 해당 차량 페이지·카드·og:image에 반영.

> 한 번에 10~20대씩 몰아서: 차고/딜러에서 연속 촬영 → 이름 변경 → 한 번에 업로드.
> 금지: 실물 자동차 사진, AI 생성 이미지, 타 사이트·위키 이미지 복사.

## 4. 자동 정보 수집 + 자동 배포 (GitHub Actions)

`.github/workflows/daily-updates.yml`이 **매일 05:17 (KST)** 실행됩니다.

1. 시트 최신 데이터를 받아
2. GTA Wiki(gta.wiki, Fandom)의 GTA VI 차량 목록·최근 수정, Google News(최근 2일)와 비교해
3. GitHub 이슈 **"📋 GTA 6 updates 날짜"** 를 만듭니다 (이전 이슈는 자동 닫힘). GitHub 앱 알림을 켜면 폰으로 받습니다.
   - 🆕 위키에 있는데 DB에 없는 차량 (전날 이후 새로 생긴 것만)
   - ✏️ DB 차량의 위키 문서가 최근 48시간 내 실질 수정됨 (서식·오타 수정 제외) → 가격·스펙 변경 확인
   - 📰 최근 2일 뉴스
   - ❓ DB에 있는데 어느 위키에도 없는 차량 → 가짜/추측 데이터일 가능성, 확인 후 삭제 또는 이름 수정
4. 같은 시각 사이트 빌드(Cloudflare)를 트리거해 **전날 시트 수정이 자동 반영**됩니다.

### 자동 배포 1회 설정
1. Cloudflare → Workers & Pages → vice-db → Settings → Builds → **Deploy Hooks** → Add (이름: daily, 브랜치: main) → URL 복사
2. GitHub 저장소 → Settings → Secrets and variables → Actions → New repository secret
   - Name: `CLOUDFLARE_DEPLOY_HOOK` / Secret: 복사한 URL
   - 매일 배포는 Cloudflare만 빌드합니다. 남아 있는 `NETLIFY_BUILD_HOOK` 시크릿은 더 이상 쓰이지 않으니 삭제해도 됩니다.
3. 급할 때: Actions 탭 → "Daily GTA 6 updates" → Run workflow (수집+배포 즉시 실행)

> 위키 내용은 **확인용 링크**로만 씁니다. 위키 문장을 시트에 복사하지 말고, 사실(가격·제조사 등)만 확인해 직접 쓰세요.

## 5. 하루 루틴 (10~15분)

1. 아침에 오늘의 업데이트 이슈 열기
2. 🆕 항목 중 실제 게임에서 본 차량부터 시트에 추가 (id 규칙: `제조사-모델`, 소문자-하이픈)
3. ✏️ 항목은 링크 열어 가격·분류 변화만 확인 → 시트 수정, `updated` 날짜 갱신
4. 직접 확인한 항목 `verified=Yes`, 플레이 중 찍은 스크린샷 업로드
5. 처리한 항목 체크 → 다음날 05:17 자동 배포
6. 주 1회: Search Console 실적 확인 → 검색 들어오는 차량의 description 보강

## 6. 애드센스 신청 체크리스트

- [ ] 이 변경사항 배포 후 Search Console에 `https://gta6vicedb.com/sitemap.xml` 제출
- [ ] 차량 30대 이상 `verified=Yes` + 직접 스크린샷 + description 3문장 이상
- [ ] About / Privacy / Terms / Contact 페이지 확인 (About의 운영자 소개를 본인 상황에 맞게 수정)
- [ ] Search Console에 색인된 페이지가 수십 개 이상 보일 때 신청
- [ ] 승인 후: `public/ads.txt` 추가 (`google.com, pub-XXXXXXXX, DIRECT, f08c47fec0942fa0`), `AdSlot.tsx`에 광고 코드 연결

## 부록. Netlify → Cloudflare 이전 (1회, 약 30분 + DNS 반영 대기)

저장소 루트의 `wrangler.jsonc`로 **Workers 정적 사이트**(dist 폴더를 그대로 서비스)로 배포합니다.
무료 한도: 정적 파일 요청 무제한, 버전당 파일 20,000개(현재 약 900개), 파일당 25 MiB.

### 1단계. 프로젝트 만들기 (사이트는 아직 Netlify에서 계속 운영)
1. https://dash.cloudflare.com → **Workers & Pages** → Create → **Import a repository** → `sagong76/vice-db`
2. 빌드 설정
   - Project name: `vice-db` (wrangler.jsonc의 name과 같아야 함)
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - (Node 버전은 저장소의 `.node-version` = 22를 자동으로 씀)
3. Deploy → 3~5분 뒤 `https://vice-db.<계정이름>.workers.dev` 생성
   - 주소는 vice-db → Settings → Domains & Routes 에서 확인
4. 확인: 지도·핀 팝업, `/weapons/`, `/vehicles/`, 없는 주소(`/abc`)가 404 페이지, `/sitemap.xml`

### 2단계. 도메인 옮기기
1. Cloudflare 홈 → **Add a domain** → `gta6vicedb.com` → Free 플랜
2. 기존 DNS 레코드를 자동으로 가져옴. 목록을 확인 (특히 **MX/TXT** 메일·구글 인증 레코드는 그대로 둠)
3. 안내된 **네임서버 2개**를 도메인 구입처의 네임서버 설정에 입력 → 수 분~24시간 내 활성화 메일
4. vice-db → Settings → Domains & Routes → **Add → Custom domain** → `gta6vicedb.com`, `www.gta6vicedb.com`
   - Netlify를 가리키던 기존 A/CNAME 레코드가 있으면 먼저 삭제해야 추가됨
5. https://gta6vicedb.com 응답 헤더에 `server: cloudflare`가 보이면 완료

### 3단계. 마무리
1. 위 "자동 배포 1회 설정"대로 `CLOUDFLARE_DEPLOY_HOOK` 시크릿 등록 → Actions에서 Run workflow로 확인
2. 문의 메일: 도메인 → **Email → Email Routing** (무료) → `contact@gta6vicedb.com`을 본인 메일로 전달
   - 문의 폼은 Netlify Forms 대신 방문자의 메일 앱을 여는 방식으로 바뀜
3. Google Search Console: 도메인 그대로라 재등록 불필요. sitemap 한 번 다시 제출
4. 1주일 정상 운영 확인 후 Netlify 사이트 삭제, GitHub 시크릿 `NETLIFY_BUILD_HOOK` 삭제, 저장소의 `netlify.toml` 삭제
