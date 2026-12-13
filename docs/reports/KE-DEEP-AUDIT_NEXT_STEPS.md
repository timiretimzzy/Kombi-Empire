# KE-DEEP-AUDIT — Recommended Next Steps

- **Date:** 2026-12-13
- **Current baseline:** `0.9.0-rc.10 @ ca2dc7e` (preserve this deployed release as the rollback point)
- **Product Director recommendation:** do a first-hour coherence initiative before adding further content.

## Priority 0: Must Fix

| Order | Recommendation | Why it matters / expected player impact | Complexity | Dependencies | Acceptance criteria | Recommended owner |
|---:|---|---|---|---|---|---|
| 1 | Make M1.1 the single first-shift guide and merge or suppress the legacy five-step strip while the campaign mission is active. | New players currently receive two instructions to enter Driving Mode. One trusted “next action” should reduce hesitation and keep the player focused on taking the first job. | Small | Agree the step sequence from launch through return; preserve free-play and legacy-save behavior. | At launch, exactly one prominent primary instruction. In an uncoached run, players enter Drive, board, follow route, deliver, and return without asking which guide to follow. Existing mission and save tests pass. | Gameplay Designer + UI/UX Auditor |
| 2 | Add a mobile collision rule for toasts and open drawers. | The fresh 390×844 mission-board capture shows “Welcome to Harare” obscuring lower mission content. First-use feedback should not block the action surface. | Small | Add vertical-overlap measurement to current mobile campaign test. Decide whether drawer state suppresses toast or relocates it. | At 390×844 and 360×800, toast rectangle never intersects active drawer or primary controls; drawer scroll remains usable; no horizontal overflow. | UI/UX Auditor |
| 3 | Complete control-conflict edge coverage for the implemented brake priority. | The forward and stop-hold paths are verified, but reverse overlap and conflict release are not. This closes ambiguity without revisiting the physical tuning model. | Small | Existing handling test; define expected behavior if both controls remain held while reversing. | Explicit tests cover forward + both, stopped + both, reverse + both, release after stop, and threshold deadbands. No changes to acceleration/braking constants. | Driving Engineer + Technical QA Verifier |

## Priority 1: Major Experience Improvements

| Order | Recommendation | Why it matters / expected player impact | Complexity | Dependencies | Acceptance criteria | Recommended owner |
|---:|---|---|---|---|---|---|
| 1 | Put driving HUD cues into a strict priority order: turn instruction, one immediate action, passenger state; move secondary systems into the on-demand drawer. | Turning, boarding, mission, passenger, contract and tutorial cues are individually useful but compete together on the road view, particularly on phones. A calmer center view should improve navigation and driving comfort. | Medium | State inventory and screenshot measurements in a scripted first-trip path. Preserve accessibility descriptions and protected test IDs. | For M1.1, wrong stop, enforcement, pickup, and destination states at 390×844, there is one primary action cue, no overlapping primary boxes, and the road remains readable. | UI/UX Auditor + Driving Engineer |
| 2 | Run five uncoached first-hour sessions before tuning mission timings or expanding Chapter 1. | Current automated tests establish that panels and state transitions exist, not that players understand or enjoy them. A small sample will identify real stalls and whether players want a second shift. | Small | Neutral moderator script; fresh save; no coaching; obtain five consented testers. Log observations in `docs/ops/BETA_FEEDBACK_REGISTER.md`. | At least 4/5 testers complete the first paid Mbare delivery without moderator rescue; each can explain who/what they are serving, the next step, fare outcome, and whether they would continue. Report raw notes and completion times; do not treat as market validation. | Game Director + Independent QA Facilitator |
| 3 | Playtest and measure camera transitions and mobile steering comfort before changing physics. | The numeric model and desktop HUD have strong test coverage, but live user comfort and camera switching are not validated. Unmeasured tuning risks undoing the improved handling. | Small–Medium | Human drive session on desktop and a physical phone/controller; capture camera changes and stop/turn scenarios. | Players can brake predictably, understand reverse selection, change camera without disorientation, and complete a route. Any parameter change requires a controlled before/after sweep and regression. | Driving Engineer + Product Owner |

## Priority 2: Product Differentiation

| Order | Recommendation | Why it matters / expected player impact | Complexity | Dependencies | Acceptance criteria | Recommended owner |
|---:|---|---|---|---|---|---|
| 1 | Improve district identity inside the existing management diorama with a few recognizable, authored signatures (Mbare Musika market, CBD office frontage, Avondale jacaranda/commercial character). | The Harare promise depends on place recognition. Repeating the same three storefront families across labeled zones makes the district labels carry more identity than the visuals do. | Medium–Large | Art direction review; Blender 4.5 source/license compliance; fixed camera screenshots; batching budget. | A reviewer unfamiliar with the source can distinguish at least three labeled areas from the management camera; consistent left-hand traffic; zero placeholders; management stays under 120 steady draw calls. | Visual Experience Specialist + World Integrity Auditor |
| 2 | Give two existing Chapter 1 characters repeatable operational roles in the first shift (rank guidance, repair trade-off, or HCOA pressure). | The cast should be remembered for useful, consequential actions, not just journal entries. This improves Harare personality without requiring more characters or a cinematic story. | Medium | Use existing story characters/relationship state; do not duplicate mission authority. Validate dialogue and consequences with Zimbabwean readers. | Two missions include concise, context-specific character interactions with visible operational consequence; dialogue reads naturally and the consequence is understood without opening a lore panel. | Gameplay/Narrative Designer |
| 3 | Strengthen route cause/effect feedback in management using existing ledger and road data. | Connecting a clogged corridor or successful commuter run to the company’s cash/reputation makes the business systems legible and helps distinguish this game from generic tycoon menus. | Medium | Keep SimulationEngine authoritative; no duplicated UI calculations. Use current route, passenger, ledger, and map source-of-truth data. | Player can identify which route caused a delay/profit change from one clear visual and one short explanation; ledger still reconciles to zero. | Gameplay Designer + UI/UX Auditor |

## Priority 3: Later Development

| Recommendation | Why defer | Complexity | Dependencies | Acceptance criteria before starting | Suggested owner |
|---|---|---|---|---|---|
| Additional cities, multiplayer, large fleet-capacity expansion | They add scope before the current first-shift value is proven. | Large | G10 first-hour validation and stable retention evidence. | First-hour clarity and return intent meet the agreed product threshold; map/rendering and backend gates are resourced. | Product Director + Project Orchestrator |
| More passive milestones, contract types, daily challenges, and story chapters | Current layers need consolidation; adding more counters makes the “what next?” question worse. | Medium–Large | Campaign is the authoritative required path; optional work is visibly optional. | New content fills a measured engagement gap from playtest data rather than increasing activity count. | Gameplay Designer |
| Broad asset population or generic building density | Draw calls are already near the management limit at developed rank and repetitive content can worsen visual noise without adding place identity. | Large | Art direction, license checks, batching/performance baseline. | Each asset has a named Harare purpose and passes visual, mobile, and performance review. | Visual Specialist + Technical Director |
| Audio expansion while audio is suspended | Explicit paused/suspended work must remain paused; this audit found no audio milestone authorization. | Medium | Product Owner unpauses KE-SOUND1. | Audio milestone explicitly reopened and asset license/mix/human-listening gate defined. | Audio Owner + Product Owner |
| Chunk optimization based only on bundle size | The production build emitted a large-chunk advisory, but no cold-network or first-interaction latency was measured here. | Medium–Large | Measure on representative hardware and network first. | Documented p75 cold load and first-input targets are missed, then an optimization shows measurable improvement without asset/streaming regressions. | Technical Experience Specialist |

## Recommended Implementation Order

1. Capture a precise, uncoached M1.1 script and measurable UI states.
2. Consolidate the campaign and legacy onboarding prompts.
3. Add mobile toast/drawer collision assertions and implement the smallest safe collision rule.
4. Close overlapping-control edge tests and independently verify.
5. Run five uncoached first-hour sessions; triage what actually blocks progress.
6. Address HUD priority and first-session friction observed in those sessions.
7. Only then commission a focused district-art pass and new character moments.

## If We Could Only Work on One Thing Next

**Unify the first-shift objective and onboarding from launch through the first paid delivery and return to management.** The local game already has a fitting premise, a real kombi, a named first route, passengers, destination navigation, and money/accounting consequences. The present gap is that the player has to interpret several overlapping instruction systems before enjoying that loop. Make that one shift clear, responsive, and memorable, then let human playtests tell us what is worth expanding.
