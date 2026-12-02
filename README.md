# KTX-산천

**한국어** · [English](README.en.md)

호남고속선 익산–정읍 일대의 풍경을 참고한 KTX-산천 브라우저 데모입니다. 열차를 따라가거나, 콘크리트 고가교를 멀리서 바라보거나, 객실 창가에 앉아 풍경을 볼 수 있습니다.

[브라우저에서 탑승하기](https://kjs850.github.io/ktx-sancheon/) · [호남평야 드론 뷰](https://kjs850.github.io/ktx-sancheon/?cam=honam) · [감독 모드](https://kjs850.github.io/ktx-sancheon/?director=1) · [터널 시퀀스](https://kjs850.github.io/ktx-sancheon/?cam=tunnel-entry&director=1)

![노을 속 전차선 아래를 달리는 KTX-산천](media/ktx-sancheon.jpg)

## 원작

이 프로젝트는 Prasenjit(StarKnightt)의 **The Golden Line**을 바탕으로 만든 한국 고속철도 각색입니다. 원작의 실시간 3D 렌더링, 이어지는 지형, 노을 조명과 카메라 시스템을 활용하고, KTX-산천 10량 편성, 객실, 전차선, 콘크리트 고가교와 합성 전동음을 만들었습니다. 선두부는 실차 사진을 참고해 코드로 모델링했습니다.

- [원작 저장소](https://github.com/StarKnightt/golden-line) · [원작 데모](https://starknightt.github.io/golden-line/)
- [선두부 참고 사진](https://commons.wikimedia.org/wiki/File:Korail_ktx_sancheon_17.jpg) · [실차 정면 참고 사진](https://www.songjs.com/photo_04/717115)
- [MIT 라이선스 및 원작 저작권 고지](LICENSE)

## 배경

김제평야의 논 구획과 논둑길, 전북 농촌의 낮은 지붕과 비닐하우스, 정읍 쪽의 산기슭을 한 여정에 담았습니다. 선로와 마을의 위치는 브라우저에서 생성하는 가상의 배치입니다.

- [국가철도공단 호남고속철도 노선](https://www.kr.or.kr/sub/info.do?m=05010202) · [김제시 농업기술센터의 광활들 소개](https://www.gimje.go.kr/agro/index.gimje?menuCd=DOM_000000908006000000)
- [한국민족문화대백과사전 호남평야](https://encykorea.aks.ac.kr/Article/E0063712) · [정읍시 내장산 소개](https://www.jeongeup.go.kr/culture/board/view.jeongeup?boardId=BBS_0000001&dataSid=61&menuCd=DOM_000000601003000000)

## 조작

| 키 | 동작 |
| --- | --- |
| `1`–`4` | 추적, 선로 옆, 고가교, 객실 창가 |
| `5` / `6` | 터널 출구 / 터널 진입 |
| `D` | 감독 모드 |
| `C` | 열차 앞쪽 주행 시점 |
| `W` / `S` | 속도 높이기 / 낮추기 |
| `H` / `M` | 사진 모드 / 소리 전환 |

WebGPU를 지원하는 Chrome 또는 Edge에서 실행할 수 있습니다. 주행음은 첫 클릭이나 키 입력 후 재생됩니다.

## 로컬 실행

저장소 루트의 `index.html`을 브라우저에서 열면 바로 실행됩니다. 코드를 수정할 때는 아래 명령을 사용합니다.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
```

`pnpm build`는 단일 파일로 묶인 루트의 `index.html`을 갱신합니다.
