# KVADRATI / კვადრატი

Online property game for 2-12 players. Buy a square and its window lights up in your colour.

## Play

```
npm install
npm run build
npm start
```

Open http://localhost:8787. The console also prints an address for people on the same Wi-Fi.

To play with friends anywhere, host it (any Node host or Docker works, one process, WebSockets on):

- **Render / Railway / Fly**: build `npm install && npm run build`, start `npm start`. They set `PORT` themselves.
- **Docker**: `docker build -t kvadrati . && docker run -p 8787:8787 kvadrati`

Rooms live in memory, so restarting the server ends running games.

Builds that players publish are kept as files in `data/builds`. Where the disk is wiped with every restart (Render's free
plan does that), give the server a Postgres database instead: put its address into the environment variable `DATABASE_URL`.
The free plan of Neon is enough, and the table is made at the first start. To take a build down for good, delete its file,
or its row in the table `kvadrati_builds`, and restart the server.

## Admin

`/admin` steps into any running game (money, property, floors, the lift; everybody sees it in the log) and puts text, pictures, videos and
sounds on the screens of a room. It is off until the environment variable `ADMIN_KEY` holds a secret of at least 24 characters. For
`npm run dev` it is read from `.env.admin`, which Git ignores. Uploaded files live in memory: 20 MB each, 60 MB together, gone after a restart.

## Develop

- `npm run dev`: server and client with live reload on http://localhost:5173
- `npm test`, `npm run check`
- Add `?as=2`, `?as=3`… to the address to be several players in one browser

| Folder | What |
| --- | --- |
| `shared/` | rules, bots, boards and texts, used by both sides |
| `shared/content/` | countries, Georgia, Tbilisi, cards. Edit texts here |
| `server/` | rooms, WebSockets, autopilot |
| `client/src/` | the interface |
| `tools/art/` | Blender scripts for the home scene, the courtyard and the materials (only needed to change them) |
| `tools/audio/` | scripts that made the sounds and music |

## Better art and sound

`CODEX_PROMPT.md` lists every picture and `AUDIO_PROMPT.md` every sound effect that can be upgraded. Files dropped in
`client/src/art/raster/` and `client/src/sound/sfx/` replace the built-in versions on the next build; nothing else has to change.

The background music is fixed: `client/src/sound/music/weather.mp3` always, `remix.mp3` once a game gets tense
(the rule is in `client/src/sound/Music.tsx`). The other files in that folder are not used.
