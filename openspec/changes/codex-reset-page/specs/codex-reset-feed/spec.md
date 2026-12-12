# Spec Delta

## Purpose

Defines the JSON contract for the Codex reset feed consumed by the tracker page
and produced by an external scraping agent, fixing the fields, semantics, and
derivation rules so the page and the agent can evolve independently.

## ADDED Requirements

### Requirement: Feed document shape

The feed MUST be a JSON object carrying a schema version, a generation
timestamp, and an array of reset records.

#### Scenario: Well-formed feed

- **WHEN** the feed is fetched
- **THEN** it exposes `schemaVersion`, `generatedAt`, and `resets`, and the tracker renders from `resets`

#### Scenario: Malformed or missing required field

- **WHEN** the feed is not valid JSON, or lacks `resets`, or an entry lacks a required field
- **THEN** the page treats the feed as invalid and falls back to its prerendered data instead of rendering broken output

### Requirement: Reset record fields

Each reset record MUST carry: `id`, `type`, `confirmed`, `announcedAt`,
`tweetUrl`, `textEn`, `textZh`, and `machineTranslated`. It MAY carry
`effectiveAt` and `source`.

#### Scenario: Fully specified banked reset

- **WHEN** a record has type `banked`, `effectiveAt: null`, and both translation fields present
- **THEN** the page can render its facts, Chinese translation, and source link

#### Scenario: Effective time present for a scheduled reset

- **WHEN** a `scheduled` record includes an `effectiveAt` timestamp
- **THEN** `effectiveAt` is the deadline by which the announced reset lands ("reset lands by …"), not a moment the reset already took effect

### Requirement: Type vocabulary

A record's `type` MUST be one of `regular`, `banked`, or `scheduled`.

#### Scenario: Unrecognized type value

- **WHEN** a record's `type` is outside the allowed vocabulary
- **THEN** the page ignores that record

### Requirement: Pending resets are not completed resets

A `scheduled` record MUST represent an announced-but-pending reset: the source
publishes it before the reset lands, with `effectiveAt` set to the deadline. The
page MUST surface it as an upcoming reset only and MUST NOT count it as a
completed reset in the history, statistics or latest-reset detail.

#### Scenario: Feed carries a pending reset alongside completed resets

- **WHEN** the feed contains a `scheduled` record and one or more completed records
- **THEN** the page shows the `scheduled` record as an upcoming reset and derives the history, statistics and latest reset from the completed records only

#### Scenario: Pending reset is the newest record

- **WHEN** the `scheduled` record has the latest `announcedAt` in the feed
- **THEN** the page still reports the newest completed record as the latest reset

### Requirement: Time representation

All timestamps in the feed (`generatedAt`, `announcedAt`, `effectiveAt`) MUST be
UTC ISO-8601 strings with a trailing `Z`.

#### Scenario: Timestamp missing the UTC marker

- **WHEN** a timestamp is not a UTC ISO-8601 string ending in `Z`
- **THEN** the page treats the affected record or feed as invalid

### Requirement: Confirmed-only display and derivation

The page MUST display and derive statistics only from records whose `confirmed`
is `true`; unconfirmed records MAY remain in the feed and MUST be excluded from
the history and statistics.

#### Scenario: Feed mixes confirmed and unconfirmed records

- **WHEN** the feed contains both `confirmed: true` and `confirmed: false` records
- **THEN** the history and statistics include only the confirmed ones

### Requirement: Stable identity and deduplication

Each record's `id` MUST be stable and unique, and the same underlying reset MUST
appear at most once in the feed.

#### Scenario: Agent re-emits an existing reset

- **WHEN** the producing agent emits a reset already present in the feed
- **THEN** it is identified by the same `id` and does not create a duplicate entry

### Requirement: No derived values in the feed

The feed MUST NOT contain derived values such as aggregate statistics or
today-status; the page derives these from `resets`.

#### Scenario: Consumer needs statistics

- **WHEN** the page needs totals, intervals, or today-status
- **THEN** it computes them from `resets` rather than reading them from the feed

### Requirement: Empty feed is valid

The feed MUST allow an empty `resets` array.

#### Scenario: No resets recorded yet

- **WHEN** `resets` is an empty array
- **THEN** the page renders its empty state without error

### Requirement: Stable endpoint

The feed MUST be served at the fixed path `/data/codex-resets.json`; how the
producing agent stores and publishes the file (static file, redeploy, or a
server-side store) is outside this contract.

#### Scenario: Page locates the feed

- **WHEN** the page loads
- **THEN** it reads the feed from `/data/codex-resets.json` regardless of how the agent produced it
