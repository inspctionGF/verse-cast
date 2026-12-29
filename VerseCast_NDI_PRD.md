# VerseCast NDI — Product Requirements Document

> **CONFIDENTIAL**

**Bible Verse Projection Platform with NDI Output**

| Field | Value |
|---|---|
| **Document type** | Product Requirements Document (PRD) |
| **Version** | 1.0 — Initial Release |
| **Status** | Draft — In Review |
| **Author** | Jean Kemy Morose |
| **Date** | June 2026 |
| **Classification** | Confidential — Internal Use Only |

---

## 1. Executive Summary

VerseCast NDI is a purpose-built software platform that enables churches, conferences, and live events to display Bible verses on any screen or broadcast output in real time. The system renders verse overlays at full 1080p and delivers them as an NDI (Network Device Interface) video stream over a local network, making it instantly available to OBS Studio, ProPresenter, vMix, Wirecast, and any NDI-compatible hardware — with no capture cards, no HDMI runs, and no additional cabling.

The platform targets the Haitian Christian community and francophone church context specifically, with native support for Haitian Creole Bible translations (KWK, version créole haïtienne), French (Louis Segond, Nouvelle Bible Segond), and English (KJV, NIV, ESV). It is designed to run entirely on a local network with no internet dependency during a service.

> **Core value proposition:** One operator, one laptop, every screen in the building — live Bible verses in 3 languages, pushed to OBS and stage displays via NDI, without touching a cable.

---

## 2. Problem Statement

### 2.1 Current Pain Points

Churches and event operators in Haiti and the francophone Caribbean face a specific combination of challenges when projecting Bible verses during services and conferences:

- Existing solutions (ProPresenter, EasyWorship, Logos) are expensive, licensed in USD, and designed for US/European infrastructure assumptions.
- None of the major products offer native Haitian Creole Bible translation support.
- NDI integration in existing tools is either locked behind Pro/Enterprise tiers or requires manual OBS plugin configuration that technical staff cannot maintain.
- Operators must manage multiple pieces of software simultaneously (song lyrics, countdown timers, verse display) with no unified control surface.
- Low-bandwidth environments mean cloud-dependent software regularly fails mid-service.

### 2.2 Opportunity

A lightweight, offline-first, NDI-native verse projection tool — built specifically for the Haitian church context — fills a gap that no existing product addresses. The addressable audience includes all churches, universities, and conference venues that already own projectors and computers but struggle with professional verse display.

---

## 3. Goals and Non-Goals

### 3.1 Goals

- Provide real-time Bible verse display at 1080p with a sub-200ms update latency from operator input to screen.
- Deliver the rendered output as an NDI source discoverable on the local network by OBS, ProPresenter, vMix, and compatible hardware.
- Support Haitian Creole (KWK), French (LSG, NBS), and English (KJV, NIV, ESV) Bible translations from a locally stored database.
- Enable a single operator to search, queue, and push verses without taking eyes off the preacher.
- Run 100% offline during a service — no internet required after initial setup.
- Integrate with OBS Studio via the obs-ndi plugin with zero manual configuration on the OBS side.
- Be deployable on a mid-range Windows or macOS laptop already owned by the church.

### 3.2 Non-Goals (v1.0)

- Song lyric or hymn display (out of scope for initial release).
- Multi-site or cloud sync between campuses.
- Mobile operator app (web-only control surface in v1.0).
- Bible reading plans, devotionals, or educational content.
- Hardware NDI encoder support (software NDI only in v1.0).
- YouTube/Facebook livestream integration (OBS handles this downstream).

---

## 4. User Personas

| Persona | Role | Technical Level | Primary Need |
|---|---|---|---|
| Projection operator | Controls what appears on screen during service | Low–medium | Fast verse search, one-click display |
| Media director | Oversees OBS scene, livestream, and NDI routing | Medium–high | Reliable NDI source, stable at 1080p60 |
| Pastor / speaker | Calls out references verbally or via stage monitor | None | Confidence monitor showing current verse |
| IT volunteer | Sets up system before service | Medium | Simple install, LAN-only, no firewall issues |
| Conference organizer | Books the system for events | None | Branded overlays, multilingual support |

---

## 5. Functional Requirements

### 5.1 Verse Search and Navigation

- Full-text search across all loaded Bible translations simultaneously.
- Reference-based navigation: input "Jn 3:16" or "Jean 3:16" and resolve to the correct verse.
- Auto-suggest book names in Creole, French, and English (e.g. "Tit" → Tit, Tite, Titus).
- Browse mode: navigate book → chapter → verse via a tree panel.
- Verse queue: stage up to 20 upcoming verses before pushing them live.
- Recent history: last 50 displayed verses accessible with one click.

### 5.2 Display Renderer

- Output canvas fixed at 1920×1080 px.
- Configurable typography: font family, size, weight, line height, text shadow.
- Configurable backgrounds: solid color, gradient, image upload (church logo or service theme).
- Verse reference shown separately from verse body with independent styling.
- Translation badge displayed in bottom corner (e.g. "KWK", "LSG").
- Smooth fade/slide transitions between verses (configurable, default 300ms).
- Black/Clear mode: hide verse content without closing the NDI stream.
- Logo/branding watermark layer with configurable position and opacity.

### 5.3 NDI Output

- The renderer window is captured and broadcast as an NDI source on the local network.
- NDI source name configurable (default: "VerseCast").
- Target frame rate: 30fps minimum, 60fps preferred.
- Audio: silent NDI stream (no audio track).
- NDI discovery works via mDNS on the local subnet — no static IP required.
- Fallback: if NDI SDK is unavailable, offer screen-capture mode via OBS Virtual Camera.

### 5.4 Multi-Language Support

- Bible database stored locally as SQLite; bundled translations at install: KWK, LSG, KJV.
- Additional translations downloadable in-app (NBS, NIV, ESV, others).
- Operator can display two translations simultaneously (e.g. KWK top, LSG bottom).
- UI labels and menus available in Haitian Creole, French, and English; switchable at runtime.

### 5.5 Operator Control Surface

- Single-page web app served locally at `http://localhost:3000` — accessible from any device on the same network.
- Keyboard shortcuts for all critical actions (next verse, clear, black).
- Live preview pane showing exactly what is currently on the NDI output.
- Stage monitor view: separate browser tab optimized for confidence monitor display.
- Theme presets: save and recall complete visual configurations per service or season.

---

## 6. Technical Architecture

### 6.1 System Components

| Component | Technology | Responsibility |
|---|---|---|
| Verse database | SQLite + better-sqlite3 | Stores all Bible translations locally; full-text search index |
| API server | Node.js + Fastify | REST + WebSocket endpoints; serves control UI |
| Control UI | React + Vite | Operator interface running in browser |
| Renderer | Chromium window (Electron) | Renders 1920×1080 verse overlay; source for NDI capture |
| NDI layer | grandiose (npm) or obs-ndi | Captures renderer canvas frames and broadcasts as NDI |
| Stage monitor | Browser tab served by API server | Read-only confidence display for pastor |

### 6.2 Communication Flow

The operator selects a verse in the control UI → the control UI sends a WebSocket message to the API server → the server broadcasts the verse payload to the renderer and stage monitor → the renderer updates the canvas → the NDI layer captures the updated canvas frame and publishes to the network.

All communication is local (loopback or LAN). No external API calls occur during a service.

### 6.3 NDI Integration Options

| Approach | Complexity | Dependencies | Recommended For |
|---|---|---|---|
| Electron + grandiose npm | Medium | NDI SDK runtime, Node native addon | Best long-term; cleanest integration |
| OBS + obs-ndi plugin | Low | OBS Studio, obs-ndi plugin | Quick start; operator manages OBS scene |
| Screen capture passthrough | Very low | None | Fallback only; adds latency |

> **v1.0 recommendation:** Ship with OBS + obs-ndi as the primary integration path. The renderer opens in a dedicated Electron window at 1920×1080; OBS captures it as a Window Capture source and the obs-ndi plugin broadcasts it to the network. This eliminates the need to compile native Node addons and works on any OS where OBS is available.

---

## 7. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Verse update latency (input → NDI output) | < 200 ms |
| NDI frame rate | 30 fps minimum, 60 fps target |
| NDI resolution | 1920 × 1080 px |
| Offline capability | 100% functional with no internet after initial install |
| Cold start time (app launch → NDI ready) | < 15 seconds |
| Max RAM usage (full runtime) | < 400 MB |
| Bible database query time (full-text search) | < 100 ms for any translation |
| Supported OS | Windows 10/11, macOS 12+ |
| Minimum CPU | Intel Core i3 8th gen or equivalent |
| Installer size | < 150 MB (Bible translations downloaded separately) |
| LAN requirement | Standard 100 Mbps Ethernet or Wi-Fi 5; no static IP needed |

---

## 8. User Stories

### 8.1 Core Stories (v1.0)

| ID | As a… | I want to… | So that… | Priority |
|---|---|---|---|---|
| US-01 | Operator | Search for a verse by typing a partial reference or keyword | I can find the right verse in under 5 seconds | P0 |
| US-02 | Operator | Push the current verse to the NDI output instantly | It appears on stage and in OBS without delay | P0 |
| US-03 | Operator | Switch the display to Black with one keystroke | I can hide content between readings without stopping NDI | P0 |
| US-04 | Media director | See VerseCast as an NDI source in OBS | I can add it to my scene without any manual IP configuration | P0 |
| US-05 | Operator | Queue the next 3 verses while showing the current one | I'm always one click ahead during fast-paced readings | P1 |
| US-06 | Pastor | See the current verse on a confidence monitor at my podium | I can confirm what the congregation is reading | P1 |
| US-07 | Operator | Display the same verse in KWK and LSG simultaneously | Creole and French speakers can both follow | P1 |
| US-08 | Media director | Save a complete visual theme per service | I can reload Sunday's setup for Wednesday without reconfiguring | P1 |
| US-09 | IT volunteer | Install the app with a single installer file | I can set up a new laptop in under 10 minutes | P2 |
| US-10 | Operator | Scroll through the last 50 verses shown | I can re-display a verse that was shown earlier | P2 |

---

## 9. Future Roadmap (v2.0+)

- Song lyrics and hymn display module with same NDI output.
- Mobile operator app (React Native) for tablet-based control from the front row.
- Native NDI SDK integration via Electron + grandiose (removing OBS dependency).
- Multi-campus sync: push verses simultaneously to multiple LAN segments via NDI Bridge.
- AI-powered verse suggestion: surface related verses as the preacher speaks (speech-to-text integration).
- Church Management System (CMS) integration: pull the sermon passage automatically from the weekly schedule.
- Custom Bible translation import tool (for denominations with proprietary translations).
- Monetization: SaaS subscription model for cloud backup, multi-site, and priority support.

---

## 10. Release Plan

| Phase | Milestone | Duration | Deliverables |
|---|---|---|---|
| Alpha | Core verse engine + renderer | 4 weeks | SQLite Bible DB, WebSocket API, 1080p renderer, basic UI |
| Beta | NDI output + OBS integration | 3 weeks | OBS Window Capture flow, obs-ndi tested, LAN discovery |
| RC | Multi-language + themes + polish | 3 weeks | KWK/LSG/KJV, dual-translation view, theme presets, keyboard shortcuts |
| v1.0 | Public release to Haitian churches | 2 weeks | Installer, documentation in Creole + French, onboarding video |

> **Total estimated timeline:** 12 weeks from project kickoff to v1.0 public release, assuming one full-stack developer and one QA/operator tester with access to an active church AV setup for NDI testing.

---

## 11. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| NDI SDK license restrictions limit redistribution | Medium | High | Use obs-ndi (MIT-licensed) for v1.0; evaluate grandiose license for v2.0 |
| Chromium/Electron GPU acceleration disabled on some laptops | Medium | Medium | Implement software-render fallback; test on low-end hardware |
| Haitian Creole Bible (KWK) data quality / encoding issues | High | High | Source from multiple providers; manual QA of at least 200 verses pre-launch |
| Operator WiFi latency spikes during service | Medium | Low | Recommend Ethernet for control laptop; UI shows connection status badge |
| OBS scene rebuild required when obs-ndi version updates | Low | Medium | Document exact plugin version; pin in installer; write migration guide |
| Low adoption without in-person training | High | Medium | Produce Creole-language video tutorial; partner with 2 pilot churches for beta |

---

## 12. Open Questions

- Which Haitian Creole Bible translation(s) have freely distributable digital text? KWK licensing needs to be confirmed with the publisher before bundling in the installer.
- Should the control UI authenticate operators (username/password) to prevent unauthorized access on shared church networks?
- Is a macOS build required at launch, or can v1.0 be Windows-only given that most Haitian church AV stations run Windows?
- Should VerseCast support RTSP output (in addition to NDI) for venues that use IP cameras and RTSP-based mixing software?
- What is the preferred installer distribution channel — direct download, USB drive, or a local mirror for low-bandwidth environments?

---

## 13. Success Metrics

The following KPIs will be tracked from the first 60 days after v1.0 release:

| Metric | Target (60 days post-launch) |
|---|---|
| Pilot church deployments | ≥ 5 active churches using VerseCast in weekly services |
| Operator NPS score | ≥ 50 ("Would you recommend VerseCast to another church?") |
| Verse display latency (field measured) | ≤ 200 ms in 90% of sessions |
| NDI stability (uptime per service) | ≥ 99% — zero NDI stream drops in a 2-hour service |
| Creole verse search success rate | ≥ 95% of Creole reference lookups return the correct verse |
| Support tickets per deployment | ≤ 2 tickets per church in first 30 days |

---

*VerseCast NDI v1.0 PRD · Jean Kemy Morose · Confidential · June 2026*
