# 동아리 카지노

카지노 테이블 위에 게임이 트럼프 카드로 펼쳐지고, 조이콘으로 한 장을 골라 하는 통합 사이트입니다.

## 파일 구성

```
game-hub/
├── index.html        노트북 화면 (홈 화면 + 게임 실행 + 입력칸)
├── joycon.js         조이콘 읽기 (버튼, 스틱, 모션)
├── pad-form.js       학번 입력용 화면 자판
├── config.js         간판 제목, 조준 감도, 조이콘 설정
├── games.json        게임 목록. 여기에 추가하면 카드가 한 장 늘어납니다
├── hub-sdk.js        모든 게임이 불러오는 공용 스크립트
├── joy-guide.js      연습 때 조이콘을 누르고 움직이는 법을 보여주는 그림
└── games/
    ├── fruit/        과일 자르기 자리 (지금은 연결 테스트 화면)
    ├── rhythm/       리듬 게임 자리 (지금은 카메라 테스트 화면)
    ├── voidlane/     공허항로 (횡스크롤 슈팅)
    ├── joker/        조커 룰렛 (딜러와 겨루는 카드 심리전). 규칙과 난이도는 rules.js, 조커가 때리는 장면은 attacks.js, 아이템을 쓰는 장면은 items.js, 딜러의 몸짓은 idle.js
    ├── timer/        딱 맞춰 초 (시간 맞추기). 라운드 설정은 파일 위쪽 ROUNDS
    └── _template/    새 게임 만들 때 복사해서 쓰는 틀
```

## 실행하기

조이콘은 HTTPS 주소나 localhost에서만 읽을 수 있습니다. GitHub Pages가 가장 간단합니다.

1. GitHub에 저장소를 만들고 `game-hub` 폴더 안의 파일을 전부 올립니다.
2. 저장소의 Settings > Pages에서 main 브랜치를 선택하고 저장합니다.
3. 몇 분 뒤 `https://아이디.github.io/저장소이름/` 주소를 노트북 크롬이나 엣지에서 엽니다.

노트북에서만 돌릴 때는 폴더에서 `python -m http.server 8080`을 실행하고 `http://localhost:8080`을 엽니다.

## 조이콘 연결하기

1. 노트북 블루투스 설정에서 장치 추가를 누르고, 조이콘 옆면의 작은 동기화 버튼을 길게 눌러 연결합니다.
2. 게임 센터 화면의 `조이콘 모션 연결`을 누르고 목록에서 조이콘을 고릅니다. 한 번 허용하면 같은 브라우저에서는 다음부터 자동으로 연결됩니다.

2번을 건너뛰고 아무 버튼이나 눌러도 됩니다. 이때는 조준을 스틱으로 합니다. 다른 게임패드도 같은 방식으로 쓸 수 있습니다.
조준이 반대로 움직이면 `config.js`의 `flipYaw`, `flipPitch`를 `true`로 바꾸세요.

## 부스에서 띄우기

주소창 없이 전체화면으로 띄우고, 조이콘으로 게임을 켜도 소리가 바로 나게 하려면 크롬을 이렇게 실행합니다.

Windows (명령 프롬프트):
```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --autoplay-policy=no-user-gesture-required --user-data-dir=%LOCALAPPDATA%\gamehub https://아이디.github.io/저장소이름/
```

Mac (터미널):
```
open -na "Google Chrome" --args --kiosk --autoplay-policy=no-user-gesture-required --user-data-dir=/tmp/gamehub https://아이디.github.io/저장소이름/
```

처음 한 번은 카메라 권한 팝업이 뜹니다. 허용하면 그 뒤로는 묻지 않습니다. 키오스크 모드를 끝내려면 Alt+F4 (Mac은 Cmd+Q).

## 조작

조이콘은 한 쪽만, 어깨 버튼이 화면을 향하게 세워 쥡니다.

| 동작 | 오른쪽 조이콘 | 왼쪽 조이콘 |
|---|---|---|
| 게임 고르기 | 스틱 | 스틱 |
| A (시작, 발사) | A, ZR | ▶, ZL |
| B | B | ▼ |
| 조준 맞추기 | X | ▲ |
| 홈으로 (길게) | + | − |

공허항로는 조이콘 한 쪽을 가로로 눕혀 쥐거나 양쪽을 함께 씁니다. 버튼은 게임 안의 연습이 조이콘 그림으로 알려주고, + 버튼(왼쪽 조이콘은 −)으로 건너뜁니다.
공허항로는 세 스테이지이고, 기체는 스테이지가 넘어가도 늘지 않습니다. 레벨업 카드 "긴급 수리"로만 하나 늘어납니다.
과일 자르기는 1·2단계에서 폭탄을 자르면 10점이 깎이고, 3단계부터는 바로 끝납니다. 몇 단계부터 끝낼지는 `games/fruit/index.html`의 `LETHAL_LV`에서 바꿉니다.
조커 룰렛은 스틱 위·아래로 카드를 받을 쪽을, 좌우로 아이템을 고르고 A로 결정합니다. 모션을 연결했다면 조이콘을 위로 휙 들어도 뒤집힙니다. 딜러의 하트, 카드 장수, 아이템은 `games/joker/rules.js`의 `STAGES`에서, 고르는 제한 시간은 `games/joker/game.js`의 `TURN_SEC`에서 바꿉니다.

공허항로는 모두 같은 시드로 시작해서 같은 카드를 고르면 같은 카드가 이어집니다. 시드는 `games/voidlane/index.html`의 `FAIR_SEED`입니다.
오빗 디펜스는 노트북만으로도 할 수 있습니다. 마우스나 방향키로 겨누고, 클릭이나 스페이스로 출격·발사, X로 일시정지, Esc로 홈에 돌아갑니다.
컨트롤러 게임은 90초 동안 입력이 없으면 자동으로 홈으로 돌아갑니다.

진행자는 노트북 키보드의 방향키와 Enter로 고르고, Esc로 홈에 돌아올 수 있습니다. 공허항로처럼 게임이 Esc를 쓰는 중에는 1초쯤 길게 누르면 됩니다.

## 게임 추가하기

1. `games/_template` 폴더를 복사해서 `games/새게임이름`으로 만듭니다.
2. 게임 파일을 그 폴더에 넣고, `index.html`에 `<script src="../../hub-sdk.js"></script>`를 넣습니다.
3. `games.json`에 한 줄 추가합니다.

```json
{
  "id": "snake",
  "title": "스네이크",
  "desc": "짧은 설명 한 줄",
  "path": "games/snake/index.html",
  "input": "controller",
  "mode": "sdk",
  "pad": "dpad",
  "emoji": "🐍",
  "icon": "games/snake/card.svg",
  "padHint": "스틱으로 움직이세요"
}
```

| 항목 | 값 |
|---|---|
| `input` | `controller` (조이콘으로 조작) 또는 `camera` (카메라로 조작) |
| `mode` | `sdk` (hub-sdk.js로 입력을 받는 게임) 또는 `compat` (마우스·키보드 게임을 그대로 넣을 때) |
| `pad` | 조작 방식. `motion` (조준+A/B), `dpad` (방향+A/B), `camera` (A/B만) |
| `desc` | 카드를 골랐을 때 아래에 크게 나오는 설명. 한 줄에 들어가게 짧게 씁니다 |
| `icon` | 카드 가운데 그림 경로 (선택). 배경이 투명한 정사각형 그림이 좋습니다. 없으면 `emoji`가 들어갑니다 |
| `card` | 숫자와 무늬 대신 카드 왼쪽 위에 세로로 쓸 영어 낱말 (선택). 예: `"JOKER"`. 없으면 A, K, Q… 순서로 붙습니다 |
| `map` | `compat` 게임에서 조이콘 버튼을 어떤 키로 바꿀지. 예: `{"A": "Space", "B": "Escape"}`. `"click"`은 마우스 클릭 |

## 게임에서 쓰는 SDK

```js
Hub.on('pointer', ({x, y, speed}) => {})  // 조이콘 조준 위치 0~1, 휘두르기 속도
Hub.on('button', ({key, down}) => {})     // 'A' 'B' 'UP' 'DOWN' 'LEFT' 'RIGHT'
Hub.on('exit', () => {})                  // 홈으로 나가기 직전

Hub.on('calibrate', ({a, b}) => {})       // X로 조준을 맞췄을 때
Hub.on('motion', ({a, b, g}) => {})  // 조이콘 방향(도). a 좌우, b 상하, g는 항상 0. 조준을 직접 계산하는 게임용
Hub.on('controller', ({connected}) => {}) // 조이콘 연결이 끊기거나 다시 붙었을 때
Hub.on('form', ({values}) => {})          // 큰 화면 입력칸에서 보낸 값
Hub.on('formSkip', () => {})

Hub.ready()                // 로딩이 끝나면 호출
Hub.submitScore({name, score})
Hub.exit()                 // 게임이 스스로 홈으로 돌아갈 때

// 화면 아래 안내 바꾸기, 입력칸 띄우기
Hub.setPad('motion', { title: '과일 자르기', hint: 'A를 누르면 시작합니다.' })
Hub.setPad('form', {
  title: '기록을 남기시겠어요?', big: '2,480',
  fields: [{ id: 'sid', label: '학번', inputmode: 'numeric', maxlength: 10 }],   // numeric이면 숫자만 입력됨
  submit: '순위표에 올리기', skip: '기록 없이 넘어가기'
})
```

게임 파일을 게임 센터 밖에서 그냥 열면 개발 모드로 동작합니다. 마우스가 조준, 클릭·Z·스페이스가 A, X·Esc가 B입니다. 조이콘 없이도 개발과 테스트를 할 수 있습니다.

## 게임 만들 때 약속

- 파일 경로는 상대경로로 씁니다 (`./img/apple.png`)
- 화면은 창 크기에 맞춰 늘어나게 만듭니다
- `alert()`, `prompt()`는 쓰지 않습니다
- 기록에는 학번만 받습니다. 이름은 묻지 않습니다
- 새 사람이 시작하면 짧은 연습부터 나오고, B로 건너뛸 수 있게 합니다
- 연습은 시범이나 긴 설명 없이 바로 해보게 하고, 조작은 `joy-guide.js`의 조이콘 그림으로 보여줍니다 (예: `JoyGuide.show({ tap: 'A', text: '멈추기' })`, 끝나면 `JoyGuide.hide()`)
- 홈으로 나가는 기능은 게임에 따로 만들지 않습니다 (+ 길게 누르기로 통일)
