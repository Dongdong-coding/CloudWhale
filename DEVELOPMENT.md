# 다른 컴퓨터에서 구름고래 이어서 만들기

**작업 브랜치는 [`dev/continue`](https://github.com/Dongdong-coding/CloudWhale/tree/dev/continue)입니다.** `main`에는 공개된 18버전의 기준 코드를 보관합니다. 개발 중인 게임과 [공개 게임](https://cloudwhale-skyride.cada-official.chatgpt.site/?race=18)은 별도로 실행됩니다.

## 1. 처음 한 번만 준비하기

1. [Git](https://git-scm.com/downloads)과 [Node.js](https://nodejs.org/) 22.13 이상을 설치하세요. 이 프로젝트의 실행과 테스트에는 Node.js에 포함된 npm과 SQLite를 사용합니다.
2. 공개 저장소이므로 HTTPS를 쓰면 GitHub 로그인이나 토큰 없이 `clone`, `fetch`, `pull`을 할 수 있습니다. 다른 계정으로 로그인된 컴퓨터에서도 같은 주소로 받으세요.
3. macOS 터미널이나 Windows PowerShell에서 프로젝트를 둘 상위 폴더로 이동한 뒤 아래 명령을 실행하세요.

```sh
git clone --branch dev/continue https://github.com/Dongdong-coding/CloudWhale.git
cd CloudWhale
git branch --show-current
node --version
npm start
```

브랜치 이름이 `dev/continue`이고 터미널에 로컬 주소가 뜨면 [http://127.0.0.1:8787/](http://127.0.0.1:8787/)를 여세요. 동동을 고르면 **1 물대포 · 2 흡수 · 3 물보라**가 보입니다. 웹과 대결 서버가 함께 실행됩니다. 별도 패키지 설치나 운영 계정 설정은 필요 없습니다.

**GitHub Desktop을 쓴다면** File → Clone Repository에서 `Dongdong-coding/CloudWhale`을 선택하세요. 복제 후 Current Branch에서 `dev/continue`를 고르고 저장소 폴더를 터미널로 열어 `npm start`를 실행하세요.

### Codex에 복사해서 붙여넣기

```text
구름고래(CloudWhale) 프로즌케이브 개발을 이어서 해줘.
공개 저장소는 https://github.com/Dongdong-coding/CloudWhale.git 이고 작업 브랜치는 dev/continue야.
현재 작업 폴더에 이 저장소가 없으면 HTTPS로 dev/continue 브랜치를 복제해 줘.
이미 있으면 원격 주소와 git status를 확인하고, 기존 작업을 보존하며 dev/continue에서 git pull --ff-only origin dev/continue로 최신 코드를 받아 줘.
README.md와 DEVELOPMENT.md를 읽고 Node.js 22.13 이상에서 npm test를 실행해 줘.
npm start로 게임을 실행하고 브라우저에서 시작 화면을 확인한 뒤 테스트 결과와 로컬 주소를 알려줘.
여기까지는 로그인이나 원격 푸시, 공개 배포 없이 진행해 줘.
```

## 2. 컴퓨터를 옮길 때

### 작업을 마치는 컴퓨터

터미널에서 `Ctrl+C`로 서버를 끄고, 현재 브랜치와 변경 파일을 확인하세요. 테스트가 성공하면 올릴 파일만 선택해서 커밋하세요. **원본에 푸시하려면 쓰기 권한이 있는 GitHub 계정으로 인증해야 합니다.** 로컬 작업과 커밋은 로그인 없이 가능하며, 저장소가 공개되어 있으므로 개인 정보나 인증 파일은 커밋에서 제외하세요. 아래 예시는 동동의 스킬을 수정한 경우입니다.

```sh
git status -sb
git diff
npm test
git add web/crew.js tests/progression.cjs
git diff --cached --stat
git commit -m "동동 스킬 조정과 판정 테스트"
git push origin dev/continue
git status -sb
```

마지막 출력에 `dev/continue...origin/dev/continue`가 표시되고 `ahead`나 남은 수정 파일이 없는지 확인하세요. 커밋만 해 두면 다른 컴퓨터에서 받을 수 없습니다.

### 이미 복제해 둔 컴퓨터

저장소 폴더에서 다음 명령을 실행하세요. `git status`에 미완성 변경이 보이면 먼저 해당 작업을 커밋하거나 따로 보관하세요.

```sh
git status -sb
git fetch origin
git switch dev/continue
git pull --ff-only origin dev/continue
npm start
```

양쪽 컴퓨터에 서로 다른 커밋이 있으면 `--ff-only`가 중단됩니다. `git log --oneline --left-right HEAD...origin/dev/continue`로 양쪽 작업을 확인한 뒤 병합하세요. 강제 푸시와 강제 초기화는 피하세요.

## 3. 로컬에서 확인하기

| 하고 싶은 일 | 방법 |
| --- | --- |
| 코드 수정 후 다시 실행 | 실행 중인 서버에서 `Ctrl+C`를 누르고 `npm start`를 다시 실행한 뒤 브라우저를 새로고침합니다. |
| 혼자 플레이 | 캐릭터 선택 → 혼자 비행 → 빨강·주황·초록 신호 후 출발. 왼쪽 클릭으로 상승하고 우클릭 또는 X로 스킬을 씁니다. Z는 방어막, C는 가속입니다. |
| 2인 대결 | 일반 창과 시크릿 창에서 같은 로컬 주소를 엽니다. 각각 다른 선수로 친구와 대결을 누르고 첫 창에서 출발합니다. |
| 계정 확인 | 로컬에서 테스트용 아이디와 비밀번호를 각각 6자 이상으로 만들어 가입하세요. 서버를 종료하면 메모리 DB의 계정과 경기 기록이 사라집니다. 브라우저에 저장한 설정과 손님 기록은 남을 수 있습니다. |
| 전체 자동 검사 | `npm test`로 비행·스킬·판정·계정 테스트와 배포용 빌드, 두 선수의 대결 시작을 확인합니다. |
| 배포 파일만 생성 | `npm run build` 실행 후 `build/dist/server/index.js`와 `build/dist/.openai/hosting.json`을 확인합니다. |

로컬 서버는 이 컴퓨터의 `127.0.0.1`에서만 연결됩니다. 휴대폰으로 공개 게임을 플레이할 때는 위의 공개 게임 링크를 사용하세요. 로컬에서는 새 코드가 바로 보이도록 서비스 워커의 오프라인 캐시를 사용하지 않습니다.

## 4. 파일 찾기

| 수정할 부분 | 파일 |
| --- | --- |
| 캐릭터와 스킬, 물대포·흡수·물보라 | `web/crew.js` |
| 비행 속도, 상승·하강, 충돌, 체력과 아이템 | `web/flight.js` |
| 고리, 터널, 적, 보물상자 생성 | `web/course.js`, `web/ice.js` |
| 경기 시간, 공격과 순위 판정, 유령과 환생 | `web/duel.js`, `web/race.js`, `Hosted/worker/room.js` |
| 화면, 키보드·터치, 시각 효과와 효과음 | `web/index.html`, `web/game.js`, `web/game.css`, `web/visuals.js`, `web/fx.js` |
| 로그인, 기록, 대결 통신 | `web/profile.js`, `web/online.js`, `Hosted/worker/pilots.js`, `Hosted/worker/room.js` |
| DB 구조와 초기화 SQL | `Hosted/db/schema.ts`, `Hosted/drizzle/` |
| 원화, 음원, 앱 아이콘 | `Design/`, `Music/`, `web/art/`, `ios/App/Assets.xcassets/` |
| 회귀 테스트 | `tests/progression.cjs`, `tests/referee.cjs`, `tests/accounts.cjs`, `tests/local.mjs` |

**18버전 확인 기준**은 150초 동안 멀리 가기, 선두 확정 후 5초 추격입니다. 동동의 두 번째 스킬은 화면 가장자리에 걸친 아이템까지 흡수합니다. 물보라와 씽싱의 불사조는 각각 3초로, 초당 120회 계산할 때 360회입니다. 물보라 중 새로 들어오는 적과 작은 구조물도 처리하며 같은 상대는 한 번만 맞습니다.

## 5. 이미지와 iOS 앱

이미 변환한 이미지와 사운드가 포함돼 있어 평소에는 다시 만들 필요가 없습니다. 원화를 편집했다면 아래 도구 중 필요한 것만 실행하고 생성된 파일의 변경 내역을 확인하세요.

```sh
npm install --no-save --package-lock=false sharp
node tools/pack-racers.cjs
node tools/pack-cave.cjs
git status --short
```

첫 번째 변환기는 캐릭터·스킬·아이콘을, 두 번째는 얼음동굴 이미지와 충돌 경계를 다시 만듭니다. 예전 테마용 도구는 현재 이미지를 덮어쓸 수 있습니다.

macOS에서는 Xcode로 `ios/CloudWhale.xcodeproj`를 열고 CloudWhale 스킴과 시뮬레이터를 선택해 실행하세요. 실기기에서는 Signing & Capabilities에서 팀과 번들 ID를 확인하세요. `ios/`와 `web/`은 같은 상위 폴더에 두세요. 앱은 `ios/App/GameApp.swift`의 공개 주소를 먼저 열고 접속에 실패하면 번들에 넣은 웹 파일로 연습 모드를 엽니다. 로컬 수정 사항은 먼저 브라우저에서 확인하세요.

## 6. 공개 버전과 동기화하기

- GitHub에 푸시해도 공개 게임은 바뀌지 않습니다. 기준 배포는 Sites 18버전, 배포 원본 커밋은 `b3b3e975af827e59404e50e3d27149914497d372`입니다. GitHub와 배포 저장소의 커밋 번호는 다릅니다.
- **웹 소스는 루트의 `web/` 한 곳에서 수정하세요.** `Hosted/web/`은 배포용 복사본이라 GitHub에서 제외했습니다. `npm run build`는 임시 폴더에서 `Hosted/build.cjs`를 실행합니다. 기존 Sites 작업 폴더와 운영 DB를 건드리지 않습니다.
- 배포 시에는 Sites의 최신 소스를 별도로 열고, 루트 `web/`을 그 소스의 `web/`으로, `Hosted/`의 서버 소스와 DB 변경을 대응하는 위치로 옮겨 차이를 검토하세요. 기존 프로젝트와 DB 바인딩 `DB`를 유지하고 변경된 마이그레이션을 확인하세요. 배포 소스 루트에서 `node build.cjs`를 실행한 뒤 버전을 저장·배포하고 공개 링크에서 다시 확인하세요.
- 새 버전에서는 `web/sw.js`의 캐시 이름과 파일 목록, HTML·CSS·JS·매니페스트의 `?v=`와 `?race=` 주소, iOS 앱 주소 및 빌드 번호를 함께 확인하세요. 대결 통신 규격을 바꾸면 `web/online.js`와 `Hosted/worker/room.js`의 버전도 일치시켜야 합니다.

## 자주 막히는 곳

| 증상 | 해결 방법 |
| --- | --- |
| 복제할 때 로그인을 요구함 | `git clone --branch dev/continue https://github.com/Dongdong-coding/CloudWhale.git`을 사용하세요. 기존 복제본이 SSH 주소라면 이 프로젝트인지 확인한 뒤 `git remote set-url origin https://github.com/Dongdong-coding/CloudWhale.git`으로 전환하세요. |
| package.json을 찾을 수 없음 | `git branch --show-current`로 `dev/continue`인지 확인하고 `README.md`와 `package.json`이 있는 폴더에서 실행하세요. |
| node:sqlite 모듈 오류 | `node --version`을 확인하고 Node.js 22.13 이상으로 실행하세요. 실험 기능 경고만 표시되고 서버 주소가 뜨면 계속 진행할 수 있습니다. |
| 8787 포트 사용 중 | `npm start -- 8790`을 실행하고 [다른 포트](http://127.0.0.1:8790/)로 여세요. |
| 이전 화면이 계속 표시됨 | 로컬 서버를 다시 실행하고 주소가 공개 사이트가 아닌 `127.0.0.1`인지 확인한 뒤 새로고침하세요. |
