# Spec Delta

## Purpose

Defines how the fixed feed path `/data/codex-resets.json` is served at runtime:
Cloudflare KV is the live source, the committed static file is the fallback, and
only the feed path (plus `/api/*`) is routed to Functions.

## ADDED Requirements

### Requirement: Function serves the feed at the fixed path

The path `/data/codex-resets.json` MUST be served by a Pages Function that takes
precedence over the static asset at the same path.

#### Scenario: Request for the feed path

- **WHEN** a client requests `/data/codex-resets.json`
- **THEN** the Pages Function handles the request rather than the raw static file

### Requirement: KV is the live source

When the KV namespace bound as `CODEX_RESET_KV` holds the feed under the key
`feed`, the function MUST return that value as the response body.

#### Scenario: KV holds a fresh feed

- **WHEN** KV contains a valid feed at key `feed`
- **THEN** the function returns it with `content-type: application/json`

#### Scenario: A new generation is published

- **WHEN** the hourly job overwrites the KV key
- **THEN** subsequent requests serve the new generation without a redeploy

### Requirement: Static-seed fallback

When KV has no usable value — unbound namespace, empty value, or a read error —
the function MUST fall back to the committed static seed at the same path instead
of failing.

#### Scenario: Empty or unbound KV

- **WHEN** the namespace is empty or the binding is absent (e.g. local `vite dev`)
- **THEN** the request is served the committed static seed

#### Scenario: KV read error

- **WHEN** the KV read throws
- **THEN** the function still responds by serving the static seed

### Requirement: Bounded cache freshness

A KV-served response MUST carry a short revalidation window so a new generation
propagates quickly without a KV read per page view.

#### Scenario: Response headers

- **WHEN** the function returns the KV value
- **THEN** the response carries a `Cache-Control` with a short shared max-age

### Requirement: Selective function routing

Only the feed path and the existing API routes MUST be routed to Functions; all
other paths MUST remain static assets.

#### Scenario: Static path request

- **WHEN** a client requests a normal page or asset
- **THEN** the request is served as a static asset and does not invoke a Function

### Requirement: Redeploy-free hourly publish

The refresh job MUST be able to publish the feed to KV without a rebuild or
redeploy, and MUST fail without overwriting anything when `--kv` is requested
without a configured namespace id.

#### Scenario: Hourly publish succeeds

- **WHEN** the job runs with `--kv` and a configured namespace id
- **THEN** it writes the feed to the KV key after writing the local seed

#### Scenario: Missing namespace id

- **WHEN** the job runs with `--kv` but no `CODEX_RESET_KV_NAMESPACE_ID`
- **THEN** it exits non-zero before writing the local seed or KV
