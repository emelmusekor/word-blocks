# 단어 블록

내려오는 블록을 옮기고 돌려서, 영어 낱말을 짝이 되는 그림이나 뜻 옆에 붙여 터뜨리는 게임입니다.

- 게임: https://emelmusekor.github.io/word-blocks/
- 선생님 안내: https://emelmusekor.github.io/word-blocks/teacher.html
- 대상: 초등 4학년과 6학년 영어

## 파일

| 파일 | 내용 |
|---|---|
| `index.html`, `style.css` | 화면 |
| `core.js` | 블록이 쌓이고 터지는 규칙 |
| `game.js` | 그리기, 소리, 조작 |
| `qgen.js` | 문제 만들기 |
| `ui.js` | 시작, 단원, 결과 화면과 저장 |
| `tools/validate.js` | 답이 둘인 문제를 찾는 검사. `node tools/validate.js`로 실행합니다 |
| `content.js` | 단원별 낱말, 문장, 묻고 답하기 |
| `classlink.js`, `classlink-config.js` | 반 기록을 선생님 화면으로 보내는 기능과 서버 주소 |
| `teacher.html` | 선생님 안내 |

## 고치기

`index.html`을 브라우저에서 열면 바로 실행됩니다. 낱말과 문장은 `content.js`에서 고칩니다. `content.js`와 `classlink.js`는 [수업 게임 허브](https://emelmusekor.github.io/play/)의 영어 게임들이 함께 사용하는 파일이라서, 한 게임에서 고치면 다른 게임에도 같은 파일을 넣어 주세요. main 브랜치에 올리면 위 주소에 반영됩니다.
