# Phase 2 verification

Verified on native Windows 11 on **2026-12-10 (Asia/Colombo)**. Scope: [Phase 2 requirements](../backend/phase_2.md), with the supplied `ui style.mp4` visual reference. The backend contract and database schema remain unchanged from Phase 1.

## Executed checks

| Check                                    | Result                                 |
| ---------------------------------------- | -------------------------------------- |
| Backend pytest                           | 33 passed                              |
| Frontend Vitest                          | 40 passed across 6 files               |
| Production-mode Edge Playwright          | 37 passed                              |
| Backend Ruff lint and format             | Passed                                 |
| Backend mypy and pip check               | Passed                                 |
| Frontend ESLint, TypeScript and Prettier | Passed                                 |
| Next.js production build                 | Passed; all requested routes generated |
| npm audit, runtime dependencies          | Zero vulnerabilities                   |

Run commands are in the [README](../README.md). Browser tests require the production frontend at port 3000 and backend at port 8000. They use installed Edge without downloading a browser. API outage/error scenarios intercept requests in their own test context. Unit/database tests use temporary data.

## Behavior exercised

- Landing scenario changes display the matching fixture outcome; workflow stages and FAQ controls work. Owned product screenshots load.
- Registration validates name, email, password length and confirmation. Login/recovery show honest preview feedback. Valid forms create no HTTP POST, cookies, session or password storage.
- Custom text remains local, counts Unicode code points, validates empty/over-limit input, and never inherits a sample result. Sample selection is an explicit separate action.
- A real local JPEG decodes and previews without upload. SVG, oversized and undecodable files are rejected; clearing removes the preview.
- Accepting a sample rewrite leaves the original moderation outcome and pending count unchanged.
- Approval/rejection applies to the selected pending sample and reconciles dashboard, history, result notes and queue counts. Review notes stay attached to their own submission when filters change.
- History combines outcome/category/search filters, paginates and recovers from empty results. Analytics date filtering uses the same rows; 7 December has one sample submission.
- User editing validates duplicate email and supports role/active changes. Profile edits update the matching user and reset restores the fixture.
- Policies save temporarily and never run an invented moderation engine.
- Malformed responses show an error/retry; pending requests show a stable loading state; empty fixtures and missing results have useful next actions.
- Theme/sidebar persistence, blocked preference storage, dialog initial/return focus, focus containment, mobile navigation and reduced-motion handling were exercised.
- All 11 workspace route templates plus landing/login fit 1440, 768 and 390px viewports in both themes.
- The existing nine service-status scenarios still pass at `/status`, including a real browser-originated request to FastAPI/SQLite, outages, keyboard navigation and a JavaScript-disabled explanation.

## Dataset and trust boundaries

`frontend/public/preview/workspace.json` is a static, clearly labelled fixture. Initially it contains **12 submissions: 6 approved, 3 pending review and 3 blocked**, covering **1–7 December 2026**. Category flags overlap, so their counts do not form a partition of submissions. Selectors calculate totals, trends and category counts from those records.

Zod validates fixture responses and form inputs. The shared request helper owns the five-second timeout, cancellation and sanitized failures. It does not substitute samples after a backend failure. Preview data comes from the frontend's own origin; `/status` separately calls the real backend.

Text and image limits are preview defaults: 5,000 Unicode code points and a 5 MiB PNG/JPEG respectively. Progress is real local FileReader progress, not upload progress. Decoding checks that a selected file can render. Future backend upload validation remains required.

## Visual review

The requested reference uses a peach/sand ground, coral actions, translucent rounded surfaces and a glass workspace. The existing SafeGuard shield and locally bundled Geist remain; reference-video branding is not copied. Light and dark themes share this system.

The explicitly invoked frontend-design and taste-skill workflows informed the build. Planning used seed `2601210`, with `product-performs` for the public page and `framed-sheet` for the workspace. User reference requirements override the skills' general bans on warm palettes and glass.

Local ignored artifacts:

- `.taste-skill/phase2-plan-20261210/`: direction sheets, reference frames and landing inspection.
- `.taste-skill/phase2-inspect-initial/` and `.taste-skill/phase2-inspect-dashboard/`: measured dashboard review before/after fixes.
- `.taste-skill/phase2-review/final/`: seven page families at three widths in both themes, plus contact sheets.
- `frontend/test-results/`: last-run status and traces retained on failure.

Dashboard inspection reported **zero failures** and three warnings: the reference's coral lead panel occupies more color than the skill's neutral preference; 12px metadata/axes are below its preferred 13px; the sticky sidebar and scrolling content have unequal bottom edges. Those are intentional design choices. Primary form/content text is larger, status always includes words, and charts expose readable data tables.

Landing review fixed undersized product imagery on narrow screens, small supporting text and excessive framing. Motion respects reduced motion. The working scenario selector remains the principal product demonstration; screenshots supplement it rather than claiming live analysis. Final landing inspection reported **zero failures and two warnings**: no video and fewer animated elements than the skill prefers. Four owned product captures and the live selector fit this preview better than footage of another product; motion remains restrained. Final screenshot critique scored 7.6/10, with the familiar product-gallery composition as the main aesthetic limitation.

Product imagery in `public/preview/screens/` consists of captures of this implementation. The image fixture uses an owned Phase 1 status-screen capture. No stock-photo license, external font service or live Azure credential is required.

## Limits

Tests used Edge on one Windows machine; Firefox, Safari, physical phones and a dedicated screen-reader audit were not run. Viewport checks are not a claim of universal accessibility or browser support.

This phase does not validate real authentication, moderation accuracy, Azure availability, uploads, authorization, moderation policy enforcement or multi-user persistence. Business writes, emails and deployment are deliberately absent. The preview is useful for UI review and later integration; it must not be used to moderate real traffic.
