# Kept design: roll call and requests answered on a phone at the station

This is how modules 03 and 05 worked in Tester v1.5 and v1.6 (last commit with it: da535d7). Taken out of use in v1.7 on 25 Dec 2026, because officers have the app but are not at the stations, and a Team Leader is not always an officer. Fritz wants to explore it another time. Nothing in this folder is loaded by the pages.

## How it worked
- **03 Roll call.** Base pressed Start a roll call. Every phone with the app showed a bar, "Roll call. Who is at your station?", with an Answer button, and buzzed once. The officer chose the station, took the tick off anyone missing, and tapped Send. Base saw which stations had answered, and who was missing.
- **05 Requests.** On the phone: Field > Ask Base, with what, where and a note. Base pressed On the way, then Done, and that phone was told each time. A request made with no signal was sent later.

## What it needs
- One signed-in phone with the app at every station, for the whole duty.
- An approved Google Account for each of those phones (the access rule in the Firebase console).
- Every extra phone uses more of the free daily reads. Stress test, 277 volunteers, everything at once: 10 phones 48%, 20 phones 98%, 40 phones 178%.

## Ideas to look at first
- Team Leaders who are not officers would need a smaller page: only their own station, with no volunteer details.
- Keep the Answer bar in view while scrolling. Fritz could not find it in his test (the main cause was an old dashboard version).

## To bring it back
1. Copy `03-roll-call.js` and `05-requests.js` from this folder to `mods/`.
2. In `lib/mods.js`, put `'scanner'` back in the `on` list of 03 and 05, with the old descriptions (see commit da535d7).
3. Put `modules-check-v1.6.py` back as `checks/modules.py`, raise the version everywhere, and run the checks.
