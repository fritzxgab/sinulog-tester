# Sinulog Tester

The development version of the Sinulog Tour of Duty Tracker of Surf Life Saving Cebu, running on Firebase. Updates are tried here first; the tracker takes them only when they are fully tested and approved. For test runs only; it is not used for the deployment.

- Start page: https://fritzxgab.github.io/sinulog-tester/
- Phone scanner: `scanner/` · Map dashboard: `dashboard/` · Shared parts: `lib/` · Checks: `checks/`
- `lib/rules.js`, `lib/sample.js` (made-up Summary), `lib/fb/`, `scanner/` and `dashboard/` are made by `tools/build.js` from a copy of the tracker's code. Change the build, not those files, and raise `PAGE` in it each time.
- Who can get in is set in the Firebase console, project Sinulog Tester: Firestore Database > Rules.
- `archive/`: designs kept for later. The pages never load them.
- `mods/`: the modules, one file each. The list, the switches and how to remove one are explained at the top of `lib/mods.js`. Turn one off on the start page, part 9.
- The old tracker's Test Volunteers tab is only read. No spreadsheet is ever written to.
- Never add passwords, service account keys, names or other personal details to this repository. It is public.

To go back to the first version: restore commit 6b008aa.
