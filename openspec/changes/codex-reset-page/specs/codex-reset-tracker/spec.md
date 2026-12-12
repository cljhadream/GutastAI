# Spec Delta

## Purpose

A public, Chinese-first static page that tells Codex users whether a usage reset
happened today, what the latest reset was, and the full reset history — so they
can decide whether to keep waiting or redeem a banked reset.

## ADDED Requirements

### Requirement: Today-status banner

The page MUST show whether a confirmed reset happened on the visitor's current
UTC date, evaluated against the visitor's clock so the answer stays correct
after the UTC day rolls over without a reload.

#### Scenario: A confirmed reset happened today

- **WHEN** the latest confirmed reset's announcement date equals the current UTC date
- **THEN** the banner states that Codex has been reset today and shows the reset type

#### Scenario: No confirmed reset today

- **WHEN** the latest confirmed reset's announcement date is before the current UTC date
- **THEN** the banner states that there is no new reset today, names the latest reset's type, and shows its relative time

#### Scenario: UTC day rolls over while the page is open

- **WHEN** the UTC date changes while the page stays open without a reload
- **THEN** the banner text updates to the new day's status within 60 seconds

#### Scenario: A pending reset is announced

- **WHEN** the feed contains an announced-but-pending `scheduled` reset
- **THEN** the banner still reflects the newest completed reset and does not report the pending reset as a reset that happened today

### Requirement: Upcoming (announced) reset banner

The page MUST show, separately from the completed history, the announced-but-
pending reset from the feed: a live countdown to its `effectiveAt` deadline, that
deadline rendered in the selected time zone, its Chinese translation, and a link
to the original announcement. The countdown MUST re-evaluate against the
visitor's clock. When the translation is machine-generated the page MUST label
it as machine-translated.

#### Scenario: A pending reset exists

- **WHEN** the feed contains a `scheduled` record with an `effectiveAt` deadline
- **THEN** the page shows the banner with a relative countdown ("about N hours"), the deadline labeled as the latest landing time, the translation, and a source link

#### Scenario: No pending reset

- **WHEN** the feed contains no `scheduled` record
- **THEN** the page renders no upcoming-reset banner and shows only the completed-reset content

#### Scenario: Deadline has passed

- **WHEN** the current time is at or after the pending reset's `effectiveAt`
- **THEN** the banner shows a fallback "landing shortly" text instead of a negative countdown

### Requirement: Latest-reset detail

The page MUST show the latest confirmed reset's type, its announcement time with
a relative time, its Chinese translation, and a link to the original
announcement. The visitor MUST be able to switch every displayed time on the
page between UTC and their local time. When the translation is machine-generated
the page MUST label it as machine-translated.

#### Scenario: Visitor switches the time zone

- **WHEN** the visitor selects local time
- **THEN** every displayed announcement time switches from UTC to the visitor's local time

#### Scenario: Latest reset is a banked reset

- **WHEN** the latest confirmed reset has type `banked`
- **THEN** the page also shows how to redeem it (Codex app profile → Usage, or the CLI `/usage` command)

#### Scenario: Latest reset is a regular reset

- **WHEN** the latest confirmed reset has type `regular`
- **THEN** the page shows the reset facts and source link, and no redemption hint

### Requirement: Aggregate statistics

The page MUST derive and display, from the confirmed reset history: the total
number of resets, the average interval between resets, and the longest wait
between resets. The time since the last reset MUST be shown as the latest
reset's relative time.

#### Scenario: Statistics derived from at least two resets

- **WHEN** the confirmed history has two or more records
- **THEN** the total, average interval, and longest wait are all shown with values

#### Scenario: Fewer than two resets

- **WHEN** the confirmed history has zero or one record
- **THEN** the page shows the counts it can compute and renders the interval-based statistics as unavailable instead of failing

### Requirement: Reset history list

The page MUST list every confirmed reset, newest first, each row showing its
type, announcement date, Chinese translation, and a source link.

#### Scenario: History is populated

- **WHEN** the confirmed history has records
- **THEN** the list renders them in descending order of announcement time

#### Scenario: History is empty

- **WHEN** the feed contains no confirmed resets
- **THEN** the page renders a friendly empty state and does not crash

### Requirement: Data source and resilience

The page MUST read its reset data from a single feed and MUST remain readable
when the feed cannot be fetched at runtime, by falling back to the data captured
during prerendering.

#### Scenario: Live feed available

- **WHEN** the page loads and the feed is reachable
- **THEN** the page renders from the fetched feed

#### Scenario: Feed unavailable at runtime

- **WHEN** the runtime fetch of the feed fails
- **THEN** the page still shows the reset status and history captured at build time

### Requirement: Locale and SEO

The page MUST be Simplified Chinese only, prerendered with its full content in
static HTML, served at its own dedicated URL with a canonical link, include
breadcrumb and FAQ structured data, and be listed in the site sitemap.

#### Scenario: Crawler without JavaScript

- **WHEN** a crawler fetches the page URL without executing JavaScript
- **THEN** it receives the full status, history, and FAQ content in the HTML

#### Scenario: Search engine discovery

- **WHEN** a crawler reads `sitemap.xml`
- **THEN** the page's URL is listed with a `lastmod` date
