# Impulze — Development Workflow

## Responsibility split

### Product direction and review

The product owner and ChatGPT product-design workflow are responsible for:

- Product vision and scope.
- Preserving the complete 160-feature roadmap.
- Information architecture and navigation.
- UI/UX direction and design standards.
- Screen specifications and interaction requirements.
- Prioritization and phase planning.
- Reviewing implemented screens and identifying product gaps.
- Maintaining product documentation and GitHub task priorities.

### Engineering

Claude is the lead engineering agent and is responsible for:

- Repository inspection and technical decisions.
- Architecture and implementation.
- Frontend and backend coding.
- Database, authentication, provider and blockchain integrations.
- Security, performance, accessibility, and reliability.
- Debugging and fixing bugs.
- Tests, type checks, linting, builds, and deployment verification.
- Updating technical documentation and feature statuses.

Claude should not independently change the approved product identity or remove roadmap features. When a product decision is genuinely required, explain the trade-offs and request approval.

## Engineering rules

1. Inspect the current repository before changing it.
2. Preserve working behaviour and existing tests.
3. Use shared engines for business logic; do not duplicate scoring or detection logic across pages, API routes, bots, and webhooks.
4. Never fabricate production data or claim an integration works without testing it.
5. Keep API secrets server-side and out of Git.
6. Use migrations for database changes.
7. Validate untrusted inputs and enforce authorization on the server.
8. Build loading, empty, error, stale, disconnected, and permission states.
9. Do not leave inert controls presented as working features.
10. Keep all 160 features represented in the roadmap, even when implementation is phased.
11. Record actual test results and distinguish implemented, tested, and verified.
12. Do not deploy or overwrite production configuration without verifying the target and obtaining approval where needed.

## Definition of done

A feature is not complete merely because a screen or component exists.

For each feature, document:

- User outcome and workflow.
- Data sources and provider limitations.
- Backend and persistence requirements.
- Frontend behaviour and responsive states.
- Security and authorization considerations.
- Tests performed.
- Known limitations.
- Current status.

## Development reporting

At the end of each phase, report:

- What changed.
- Files and modules affected.
- Features completed.
- Tests run and exact results.
- Build and deployment status.
- Live integrations verified or not verified.
- Remaining blockers.
- Next recommended engineering task.

Never report a successful build, test, live integration, or deployment unless it was actually run and its result observed.
