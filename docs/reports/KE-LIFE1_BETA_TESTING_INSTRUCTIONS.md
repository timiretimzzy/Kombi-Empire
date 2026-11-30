# Kombi Empire — Copy-Ready Beta Test Message

## Short announcement

> Kombi Empire's next public beta is live. You can now play it in your browser on desktop or mobile.
>
> This is an actively developed beta, so some things will still be rough while we improve them. We want your honest feedback: bugs, confusing controls, performance problems, strange driving behavior, and ideas that would make the game more fun.
>
> Open the beta here: https://timire.co.zw/kombi-empire/
>
> Launch the game here: https://timire.co.zw/kombi-empire/play/
>
> No website password or invite code is needed.

---

## Player test instructions

### 1. Start a fresh run

1. Open `https://timire.co.zw/kombi-empire/play/`.
2. Start a new campaign.
3. Follow the first-shift objective: get the kombi, enter Management Mode, then go out and carry passengers.

### 2. Try the driving

- Drive around Harare Central, Mbare and one other district.
- Board passengers at a rank or bus stop.
- Follow the destination shown in the HUD and GPS arrow.
- Drop the passengers at the correct stop and collect the fare.
- Try driving on a long, open road and see how the kombi behaves at higher speed.
- Watch for traffic, street activity, ZRP checks and speeding warnings.

### 3. Try desktop and mobile

- Desktop: use a current version of Chrome, Firefox or Edge.
- Mobile: open the game on your phone browser and try the touch controls.
- If the page asks for sound permission, tap the game once to enable audio.

### 4. What to report

Please tell us about:

- Anything that crashes, freezes, disappears or cannot be clicked.
- Controls that feel confusing, too sensitive or hard to use.
- Passengers, money, routes or GPS directions that do not make sense.
- Traffic or pedestrians that look broken or behave strangely.
- Slow performance, long loading times or sound problems.
- Anything that makes Harare feel convincing — or anything that makes it feel fake.
- Ideas that would make the game more enjoyable.

### 5. Include this information with technical reports

When reporting a problem, please include:

- What you expected to happen.
- What actually happened.
- The steps to make it happen again.
- A screenshot or short recording if you can.
- Your device and browser name/version.
- Whether you were on desktop or mobile.
- The area of the game: welcome page, Management Mode, driving, passengers, audio or saves.

Do not worry about technical wording. Plain descriptions are the most useful.

---

## Internal note for the Product Owner — not for player copy

Public beta build: `v0.9.0-rc.7` (after successful deployment).

Known limitations that may generate feedback:

- Real Harare roads are OSM-derived, but buildings and land-use areas are still procedural rather than real footprints.
- Mobile ZRP patrols affect enforcement but are not represented by dedicated visible patrol vehicles.
- City council officers are possible in the street-life simulation but were not observed in the sampled rank evidence.
- Human feel validation is deliberately beginning after deployment.

Capture all observations in `docs/ops/BETA_FEEDBACK_REGISTER.md` using the mandatory nine-field schema in `docs/ops/05_BETA_FEEDBACK_LOOP.md:20-32`. Do not close a real player report merely because an automated test passes.
