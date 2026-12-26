# How to run the checks (for the next chat or maintainer)

Pretend people and a pretend Firebase only. Nothing here touches the real Tester data, the live tracker or a spreadsheet.

## Set up once
1. Make a work folder outside this repository, for example `/home/claude/nm`. Copy `checks/firebase.json` and `checks/fb.rules` into it.
2. In it: `npm install acorn firebase@13.5.1 firebase-tools`. Java 21 or newer is needed for the pretend Firebase.
3. `pip install playwright`, then `python3 -m playwright install chromium webkit`.

## Build the pages
`NODE_PATH=<work folder>/node_modules node tools/build.js <copy of the tracker backup>`. Tester v1.9 is made from branch `next-0.23` of the private backup. Raise PAGE in `tools/build.js`, VERSION in `lib/bridge.js` and the number in `index.html` with every change.

## Without a browser
- `node checks/scenarios.mjs <day> [volunteers] [phones] [laptops]`: whole pretend days (random, sessions, rush, moves, nosignal, stuck, nolaptop, modules, worst)
- `node checks/rotation.mjs [volunteers] [phones] [laptops] [seed]`: 3 to 5 teams per place in one duty
- `node checks/preset-days.mjs`: the locked preset on other dates, and from an older saved day
- `node checks/stress.mjs 1|2|4`, `node checks/side-by-side.mjs <backup folder> [days]` (the same days through the tracker's own rules)

## In a browser
Start the pretend Firebase in the work folder: `npx firebase emulators:start --project sinulog-tester --only auth,firestore`. Start the pages here: `python3 -m http.server 5173 --bind 127.0.0.1`. Then `python3 checks/<name>.py`:
pages, modules, picture, preset, stuck, and `PEOPLE=277 python3 checks/shift.py` (not before about 1:15 AM). `reopen.py` needs only this folder.
