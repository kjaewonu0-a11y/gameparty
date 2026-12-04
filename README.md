# 게임 파티! — 소스 (source 브랜치)

`main` 브랜치는 웹 앱 배포본(GitHub Pages)이에요. 이 브랜치는 원본 소스·빌드 도구·테스트예요. **서명 키는 들어 있지 않아요.**

- `src/` 게임 소스 (engine · dice3d · yut3d · yacht · hwatu · yut · board · rummy · mjcore · mahjong · story · net · app …)
- `tools/build.py` 단일 HTML 빌드 (`--test`는 검사용 코드 포함) · `tools/apk/` APK 생성·서명 · `tools/web/webgen.py` 웹 앱 폴더
- `tests/` 규칙 단위 테스트(node) · Playwright 자동 플레이 · 온라인(로컬 미니 브로커)
- `docs/게임파티_가이드라인.md` 사양·진행 기록
- 이모지 에셋은 npm `@lobehub/fluent-emoji-3d@1.1.0`(MIT)을 `dl/emoji/`에 풀어서 씀 · 3D 라이브러리는 `dl/`에서 esbuild로 `src/lib3d.min.js`를 만듦

에셋 라이선스: Fluent Emoji 3D (MIT) · 주아체 Jua (SIL OFL) · three.js / cannon-es (MIT) · 화투 그림 Louie Mantia 하나후다 덱(dotty-dev 색 보정판, CC BY-SA 4.0) · 마작패 FluffyStuff riichi-mahjong-tiles (CC0)
