# 12 — Modular Vehicle & Customization Architecture (`KE-D1`)

## 1. Visual Progression Mandate
In **Kombi Empire**, vehicles are the player's signature investment. Every meaningful upgrade must deliver three synchronized consequences:
1. **Financial Consequence:** Validated purchase/installation cost deducted from company cash (zero negative cash, zero duplicate purchases).
2. **Gameplay Consequence:** Measurable changes to speed, reliability, fuel efficiency, passenger comfort, capacity, or maintenance durability.
3. **Visible 3D Consequence:** Real geometry swaps or PBR material updates visible immediately in BOTH the **3D Vehicle Inspection Studio** and the **live Harare 3D city**, persisted across browser reloads.

---

## 2. Three Visually Distinct Toyota HiAce Generations
Each `KE-01` kombi variant has its own dedicated editable Blender `.blend` source and runtime `.glb` body shell reflecting unmistakable Southern African commuter silhouettes:

| Variant ID | Model Name | Real-World Reference Silhouette | Base Price | Capacity | Visual Distinguishing Features |
| --- | --- | --- | ---: | ---: | --- |
| `old_hiace` | **Old HiAce (1998 H100)** | RZH125R High-Roof Cab-Over | `$4,500` | 15 pax | Upright flat-front nose, matte-charcoal bumper wrapping recessed square halogen headlights + big amber corner indicators, twin roof brow clearance lamps, curved-front cab window, pressed steel wheels |
| `standard_hiace` | **Standard HiAce (2007 H200)** | H200 Siyaya / Commuter High-Roof | `$8,200` | 18 pax | Stepped creased front fascia, wide bold twin-bar chrome trapezoidal grille, tall clear wrap-around headlights, signature H200 stepped-down front door window sill, body-colored bumper with lower intake & fog pods, chrome wing mirrors |
| `newer_hiace` | **Newer HiAce Quantum (2018)** | H200 Facelift Executive High-Roof | `$14,500` | 18 pax | Sleek modern twin-bar grille, angular LED DRL signature headlights, sculpted fog-lamp bumper with lower chin lip, flared wheel arches, plush sculpted executive seating visible through panoramic tinted glass |

---

## 3. Data-Driven Component Slot Architecture (`src/game/vehicles/components.ts`)
Every fleet vehicle holds an `installedComponents: Record<VehicleComponentSlot, string>` and `ownedComponentIds: string[]`, driven strictly by the central `VEHICLE_COMPONENT_CATALOG` (zero hardcoded upgrade logic in UI):

| Slot | Options (Component IDs) | Visual 3D Representation | Gameplay Impact |
| --- | --- | --- | --- |
| `engine` | `eng_stock`, `eng_rebuilt`, `eng_turbo_diesel` | Exhaust/underbody badge + performance telemetry | Speed `+10% / +20%`, reliability `+0.05 / +0.08`, fuel efficiency |
| `suspension` | `susp_standard`, `susp_reinforced`, `susp_comfort_air` | Ride-height stance & lower shock/spring coil trim | Condition wear reduction `-22%`, comfort `+0.10 / +0.18` |
| `wheels` | `wheel_steel`, `wheel_alloy_5spoke`, `wheel_premium_bitone` | **Actual 3D Wheel Mesh Swap** (`wheel_steel.glb` / `wheel_alloy.glb` / `wheel_premium.glb` mounted on all 4 axle sockets!) | Comfort `+0.04 / +0.08`, reliability `+0.02`, visual prestige |
| `front_bumper` | `bumper_stock`, `bumper_nudge_bar`, `bumper_offroad_guard` | **Actual 3D Mesh Attachment** (stock fascia vs chrome nudge bar vs matte-black HiAce OE bullbar guard + auxiliary fog pods!) | Accident/wear durability `+18% / +30%` |
| `headlights` | `light_halogen`, `light_warm_led`, `light_drl_xenon` | **3D Emissive Material & Color Temperature Swap** (warm amber halogen → bright white LED → crisp cyan-white DRL signature) | Night/dusk reliability & visibility |
| `roof` | `roof_clean`, `roof_rack_utility`, `roof_expedition_rack` | **Actual 3D Mesh Attachment** (clean crown vs tubular Harare utility luggage rack + spare tyre vs heavy-duty expedition basket rack with cargo) | Route revenue/luggage bonus `+6% / +10%` |
| `interior` | `int_vinyl_bench`, `int_comfort_cloth`, `int_executive_leather` | **Actual 3D Interior Seat Material & Color Swap** (visible through windshield & side windows: utility brown vinyl → blue commuter cloth → black & tan executive leather!) | Comfort `+0.12 / +0.24`, boosts fare tolerance |
| `windows` | `win_clear`, `win_commuter_tint`, `win_executive_privacy` | **3D Glass Alpha & Tint Material Update** (clear glass showing full cabin → medium green-grey tint → dark privacy tint) | Comfort `+0.05 / +0.09` |
| `sound` | `snd_radio`, `snd_street_bass`, `snd_hi_fi_system` | Dashboard speaker/console accent + commuter appeal | Passenger boarding appeal & comfort `+0.05 / +0.10` |
| `paint` | Primary paint, racing stripe, accent trim, livery presets | Live PBR clearcoat body & stripe material recoloring | Brand identity & company reputation polish |

---

## 4. Interactive 3D Vehicle Inspection Studio & Garage
- **Garage Panel:** Fleet overview, buy new vehicles (`Old HiAce`, `Standard HiAce`, `Newer HiAce`), sell vehicles (with resale calculation based on condition + installed components), repair damage (improving visual cleanliness/wear material!), refuel, and customize/upgrade components.
- **3D Vehicle Inspection Mode:** Smooth 360° interactive orbit rotation, close-up zoom, quick camera presets (`Front 3/4`, `Side Profile`, `Rear 3/4`, `Elevated`, `Interior Front`), **Before/After Live Preview** before purchasing a component, and instant synchronization back to the operating city kombi!
