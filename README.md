# OSINT Studio — Telegram Mini App + Offline Arcade (Static UI)

Static frontend assets for the Telegram Mini App and the offline arcade hub.

- `index.html`, `static/tg_webapp/app.css`, `static/tg_webapp/app.js`, `static/vendor/echarts.min.js`
- `static/arcade/index.html` + `games.json` + open-source games under `static/arcade/games/`
- All arcade assets are local; no CDN, analytics or external hosts are loaded at runtime.
- Game licenses and NOTICE files are preserved next to each game under `static/arcade/games/`.
- No backend secrets, tokens, databases or user data are stored in this repository.
- The app connects to its self-hosted API with Telegram `initData` verification.
