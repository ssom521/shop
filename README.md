# 바람상점

## 소개

바람상점은 교육용 쇼핑몰입니다. 상품 목록을 보고 상품을 검색하거나 장바구니에 담을 수 있습니다. 실제 결제 기능은 없고 개인정보를 저장하지 않습니다.

## 파일 역할

| 파일 | 역할 |
| --- | --- |
| `README.md` | 프로젝트 소개와 실행 방법을 안내합니다. |
| `.env.example` | 환경 변수 예시 파일입니다. |
| `.github/copilot-instructions.md` | Copilot이 이 프로젝트를 다룰 때 참고할 지침입니다. |
| `.github/workflows/ci.yml` | 테스트를 실행하고 `main`에 변경이 올라오면 GitHub Pages에 배포합니다. |
| `.gitignore` | Git에서 `node_modules`와 `.env`를 제외합니다. |
| `PRODUCT.md` | 상품과 프로젝트의 기본 정보를 정리합니다. |
| `app.js` | 상품 표시, 검색, 장바구니 화면을 동작시킵니다. |
| `cart.js` | 장바구니 수량과 합계를 계산합니다. |
| `docs/비밀값_점검표.md` | 저장소의 비밀값 점검 내용을 기록합니다. |
| `docs/장애보고서_v2.md` | 수량 입력 장애 사례와 조치 내용을 기록합니다. |
| `images/mug_photo.png` | 머그컵 이미지를 담고 있습니다. |
| `images/note_photo.png` | 노트 이미지를 담고 있습니다. |
| `images/pouch_photo.png` | 에코백 이미지를 담고 있습니다. |
| `index.html` | 쇼핑몰의 페이지 구조를 담고 있습니다. |
| `package.json` | 프로젝트 실행 및 테스트 명령을 정합니다. |
| `products.json` | 상품 이름, ID, 가격을 담고 있습니다. |
| `search.js` | 상품 검색 기능을 처리합니다. |
| `storage.js` | 브라우저에 장바구니를 저장하고 다시 불러옵니다. |
| `style.css` | 쇼핑몰 화면의 모양을 정합니다. |
| `tests/cart.test.mjs` | 장바구니 기능을 테스트합니다. |
| `tests/search.test.mjs` | 상품 검색 기능을 테스트합니다. |
| `tests/storage.test.mjs` | 장바구니 저장과 불러오기를 테스트합니다. |

## 준비

- Windows
- VS Code
- Node.js 22 이상
- Git

## 실행

VS Code Copilot에게 다음과 같이 요청합니다.

> 이 쇼핑몰을 내 컴퓨터에서 볼 수 있게 띄워 줘

또는 VS Code 터미널에서 다음 명령을 실행하고, 터미널에 표시된 로컬 서버 주소를 엽니다.

```powershell
npm start
```

`index.html`을 더블클릭해서 열지 마세요.

## 테스트

```powershell
npm test
```

PowerShell에서 `npm test` 실행이 막히면 다음 명령을 사용합니다.

```powershell
npm.cmd test
```

테스트는 총 20개입니다.

## 배포

[바람상점 GitHub Pages](https://ssom521.github.io/shop/)

## 장애 사례

[장애 보고서 v2](docs/장애보고서_v2.md)

## 한계

실제 결제, 회원 기능, 주문 접수 기능은 없습니다. 브라우저에 표시되는 합계는 보여 주기용입니다. 실제 서비스에서는 서버에서 금액을 다시 계산해야 합니다.
