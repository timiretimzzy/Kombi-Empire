# Changelog

All notable changes to **Kombi Empire** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added — Assignment KE-D0 (Engineering Foundation & Browser Prototype)
- Established full project documentation suite (`AGENTS.md`, `README.md`, `docs/00` through `docs/09`).
- Completed hands-on source code audit of `amilich/isometric-city`, `lo-th/3d.city`, `KenneyNL/Starter-Kit-City-Builder`, and `godot-gdunit-labs/gdUnit4`.
- Recorded Architecture Decision Records (ADRs) selecting TypeScript + Vite + HTML5 Canvas 2.5D Isometric Renderer + IndexedDB persistence with strict simulation/rendering decoupling.
- Implemented rendering-independent simulation foundation (`gameClock`, `vehicles`, `routes`, `passengers`, `economy`, `employees`, `persistence` serialization).
- Built Harare-inspired 2.5D isometric visual prototype featuring Mbare-to-CBD commuter rank, asphalt roads with markings & speed humps, contemporary Zimbabwean architecture (CBD towers, terracotta/ochre rank canopy, market stalls, vendor umbrellas, jacaranda & acacia trees, billboards, street signage), animated pedestrians, and multiple operating kombis with directional sprites and headlight/brake lighting.
- Built commercial-style game HUD (top resource bar, left navigation rail, contextual right inspector panel for selected kombis & rank, bottom time/speed/event ticker controls) with camera pan, zoom, and object selection.
- Added Vitest unit/integration test suite and Playwright browser smoke tests with FPS/performance telemetry.
