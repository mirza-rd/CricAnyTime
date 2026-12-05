# Phase 0 data spike: Cricinfo (2026-12-05)

## Result

Cricinfo's free data is good enough to drive the visualiser, including shot direction.

## How the data is reached

- The public match commentary page
  `https://www.cricinfo.com/series/<slug>-<seriesId>/<slug>-<matchId>/ball-by-ball-commentary`
  embeds the match state and the **latest 20 balls** as JSON in `<script id="__NEXT_DATA__">`.
  The slugs can be anything; Cricinfo resolves the page from the trailing ids.
- Path inside the JSON: `props.appPageProps.data.match` (match info) and
  `props.appPageProps.data.content.recentBallCommentary.ballComments` (balls, newest first).
- The site's own JSON API (`hs-consumer-api.cricinfo.com`) returned **HTTP 403** to plain requests,
  even from a normal browser session; it is protected by bot management. We do not use it.
- 20 recent balls is enough for live use: polling every 8 to 15 seconds can never miss a ball.
  It is not enough to rebuild a whole finished match; "catch-up" will show the last ~3 overs.

## Fields available per ball (full-coverage matches)

| Field | Example | Use |
| --- | --- | --- |
| `oversActual`, `overNumber`, `ballNumber`, `inningNumber` | 19.6, 20, 6, 2 | Ordering, over strip |
| `totalRuns`, `batsmanRuns`, `isFour`, `isSix` | 4, 4, true, false | Outcome animation |
| `wides`, `noballs`, `byes`, `legbyes`, `penalties` | 0 | Extras |
| `isWicket`, `dismissalType`, `dismissalText.short/long/fielderText`, `outPlayerId` | caught, "c Hetmyer b Hunain Shah" | Wicket animation |
| `wagonX`, `wagonY`, `wagonZone` | 328, 263, 3 | Shot direction (needs calibration, below) |
| `pitchLine`, `pitchLength` | ON_THE_STUMPS, FULL_TOSS | Delivery animation |
| `shotType`, `shotControl` | PULL, 1 (controlled) / 2 (not) | Batter pose, edges |
| `batsmanPlayerId`, `nonStrikerPlayerId`, `bowlerPlayerId` | ids | Who is where |
| `title`, `commentTextItems[].html` | "Tom Curran to van Beek", text | Ticker, text fallback |
| `totalInningRuns`, `totalInningWickets`, `timestamp` | 150, 7 | Scoreboard, pacing |

Match object includes `format` (T20/ODI/TEST), `state` (PRE/LIVE/POST), `statusText`, `floodlit`
(day/night), `ballsPerOver`, `ground`, `teams[].score`, `liveDay`, `liveSession`, `hasFollowon`.

## Coverage varies

- Full-coverage matches (internationals, big T20 leagues such as ILT20): wagon-wheel, line, length,
  shot type and text on almost every ball (19 of 20 balls in the recorded fixture).
- Low-coverage matches (seen: Sheffield Shield on 2026-12-05): runs, extras and wickets only; no
  wagon data and no commentary text. The visualiser falls back to inferred directions and labels them.

## Open items

1. **Wagon-wheel calibration.** `wagonX/wagonY` look like pixel positions on a ~360-unit wagon-wheel
   image, and `wagonZone` (1 to 8) looks like octants, but the centre and orientation are not yet
   pinned down (and may depend on batter handedness). Record a full innings of a covered match,
   pair each ball's x/y with the commentary's named fielding position, and fit the transform.
   Until then the app uses the text keyword table and keeps the raw values.
2. **Can a Cloudflare Worker fetch the page?** Not tested yet (needs a Cloudflare account). If the
   page is blocked from cloud IPs, fall back to "companion mode": a small userscript in your own
   browser reads the Cricinfo tab you have open and hands the data to CricAnytime.
3. Player names and handedness: the commentary page gives player ids and the "Bowler to Batter"
   title; squads and batting hands come from the match's scorecard or squads page (next step).

## Bangladesh matches (checked 2026-12-05)

Bangladesh is the first team to support. Five recent Bangladesh matches were checked through the
same commentary-page route; all returned 20 balls with line, length and shot type on every ball,
commentary text on 18 to 20 balls, and wagon-wheel positions on 10 to 18 (dot balls usually have none).

| Match | Format | Wagon / 20 | Text / 20 |
| --- | --- | --- | --- |
| South Africa v Bangladesh, 2nd ODI (1525637/1525665) | ODI | 14 | 20 |
| South Africa v Bangladesh, 2nd Test (1525637/1525663) | Test | 10 | 20 |
| Bangladesh v Sri Lanka, Asian Games 3rd place (1552449/1552778) | T20 | 17 | 18 |
| Bangladesh v West Indies, 2nd Test, home (1553291/1553296) | Test | 16 | 20 |
| Bangladesh v Zimbabwe, UAE tri-series (1555109/1555117) | ODI | 18 | 20 |

- The match object also gives each team's `primaryColor` (Bangladesh: `#0860C4` in white-ball,
  `#ed3507` in Tests), which the cartoon kits can use.
- Next live Bangladesh match: **South Africa v Bangladesh, 3rd ODI, Newlands**, starts
  2026-12-07 11:30 UTC (day/night). Then three T20Is on 10, 12 and 13 December.
