# KTX-Sancheon

[한국어](README.md) · **English**

A browser-based KTX-Sancheon ride inspired by the countryside along South Korea’s Honam High-Speed Railway between Iksan and Jeongeup. Follow the train, watch it cross a concrete viaduct from afar, or take in the scenery from a window seat.

[Start the ride](https://kjs850.github.io/ktx-sancheon/) · [Honam Plain drone view](https://kjs850.github.io/ktx-sancheon/?cam=honam) · [Director mode](https://kjs850.github.io/ktx-sancheon/?director=1) · [Tunnel sequence](https://kjs850.github.io/ktx-sancheon/?cam=tunnel-entry&director=1)

![A KTX-Sancheon running beneath overhead wires at sunset](media/ktx-sancheon.jpg)

## Original project

This project adapts Prasenjit (StarKnightt)’s **The Golden Line** for a Korean high-speed rail setting. It builds on the original’s real-time 3D renderer, continuously generated terrain, sunset lighting, and camera system. The adaptation adds a 10-car KTX-Sancheon, a passenger cabin, overhead wires, concrete viaducts, and synthesized electric traction sounds. The lead car’s nose was modeled in code using photographs of the real train as references.

- [Original repository](https://github.com/StarKnightt/golden-line) · [Original demo](https://starknightt.github.io/golden-line/)
- [Three-quarter reference photo](https://commons.wikimedia.org/wiki/File:Korail_ktx_sancheon_17.jpg) · [Front-view reference photo](https://www.songjs.com/photo_04/717115)
- [MIT license and original copyright notice](LICENSE)

## Scenery

The route brings together the rice paddies and farm lanes of the Gimje Plain, low-roofed farmhouses and plastic greenhouses from rural Jeonbuk, and foothills inspired by the Jeongeup area. The browser generates a fictional layout for the tracks and villages.

- [Korea National Railway’s Honam High-Speed Railway overview](https://www.kr.or.kr/sub/info.do?m=05010202) · [Gimje Agricultural Technology Center’s guide to the Gwanghwal fields](https://www.gimje.go.kr/agro/index.gimje?menuCd=DOM_000000908006000000)
- [Encyclopedia of Korean Culture entry on the Honam Plain](https://encykorea.aks.ac.kr/Article/E0063712) · [Jeongeup’s guide to Naejangsan](https://www.jeongeup.go.kr/culture/board/view.jeongeup?boardId=BBS_0000001&dataSid=61&menuCd=DOM_000000601003000000)

## Controls

| Key | Action |
| --- | --- |
| `1`–`4` | Chase camera, trackside, viaduct, window seat |
| `5` / `6` | Tunnel exit / tunnel approach |
| `D` | Director mode |
| `C` | Forward view from the front of the train |
| `W` / `S` | Speed up / slow down |
| `H` / `M` | Photo mode / toggle sound |

Use Chrome or Edge with WebGPU support. Click or press a key to start the sound.

## Run locally

Open `index.html` at the root of the repository in your browser to start the ride. To work on the source, use these commands.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
```

`pnpm build` refreshes the self-contained `index.html` at the repository root.
