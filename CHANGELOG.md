# Changelog

All notable changes to the Weaviate Studio extension will be documented in this file.

The format is based on [Keep a Changelog](https://keep.achangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.12.0] - 2026-12-18

### ✨ Added

- **Follow cross-references** — Expanding a collection lists **Cross-references** with each property and the collection it points to, such as `writtenBy → Author`. Data Explorer shows those properties as short IDs, and clicking one opens the target. The detail panel lists the same references by name. The schema Properties tab includes the reference properties. (PR #96)
- **Optional vector columns** — Vector columns stay hidden until you tick them in the Columns menu. A cell shows the width, such as `[384 dims]`, and clicking it copies the vector as JSON. Each vector in the detail panel has its own Copy button. (PR #98)
- **Boost rescoring** — Check **Boost** on a near-text, similar-object, raw-vector, or hybrid search (Weaviate ≥ 1.39) to rescore toward a property match, a number, or recency. The other results stay in the list. Diversify remains off hybrid search. (PR #99)
- **Object TTL** — Right-click a collection's Object TTL item to turn TTL on, change the duration and the clock it follows (creation time, last update, or a date property), and turn it off. Creation-time and update-time TTL need timestamp indexing, and the server needs `OBJECTS_TTL_DELETE_SCHEDULE`. (PR #99)
- **Vector index choices on new collections** — Add Collection can set the index type (HNSW, HFresh, Flat), filter strategy (Acorn, Sweeping, PathSeer), RQ bits (1, 4, or 8), and a rescore factor. The choice is stored on the collection. HFresh is 1.38+, 4-bit RQ and PathSeer are 1.40+, and rescore factor is 1.41+. (PR #99)
- **Index descriptions in the tree** — Each vector is labeled with its index, quantizer, and filter strategy, such as `hnsw · rq-4 · sweeping`. (PR #99)
- **Drop a vector index** — Drop Vector Index asks for confirmation first. Cancel leaves the index in place. A read-only connection blocks the action before the dialog. Objects stay; the embeddings for that vector are removed. (PR #99)
- **Incremental backups** — Create Backup accepts a base backup ID (Weaviate ≥ 1.37). The second backup records that base. (PR #99)
- **Cancel a restore** — Start a restore and press **Cancel restore**. The panel stays on that restore and shows its status, including CANCELED. (PR #99)
- **API-key expiration** — Add User can set an expiration on Weaviate 1.41 or newer. This is an Enterprise feature; a server without a license returns 403 and the panel shows that error. (PR #99)

### 🐛 Fixed

- **Incremental backups ignored their base** — The create request sent `incrementalBaseBackupID`, which Weaviate does not read. It now sends `incremental_base_backup_id`, so the stored backup records its base. (PR #100)

### 📚 Documentation

- **Profiling sandbox on Weaviate 1.41.3** — The profiling compose file enables filesystem backups, an object-TTL schedule, and dynamic users without a license. Book indexes timestamps so creation-time TTL can be saved. Setting an API-key expiration on that sandbox returns 403.
- **Grok Build** — Installation and release docs name Grok Build, installed from Open VSX alongside VSCodium.

## [1.11.0] - 2026-11-14

### ✨ Added

- **MMR diversity selection in Vector Search** — Check **Diversify** beside **Profile** to re-rank `nearText`, `nearObject`, and `nearVector` results with maximal marginal relevance (server ≥ 1.39). A balance slider trades diversity (0) for relevance (1), and servers below 1.39 show a disabled control with a `1.39+` hint instead of failing at query time. Hybrid search stays MMR-free until `weaviate-client` 3.15. (PR #90)
- **Import data into a collection** — **Import** accepts JSON or CSV from a local file, a URL, or pasted text, reports per-object failures, and respects explicit `id` and `vector` values in the payload; rows without a vector are vectorized at import time by the collection's vectorizer. (PR #92)
- **Edit and delete rows from the object table** — Edit object properties with PATCH semantics and delete with two-step confirmation, both disabled on read-only connections. (PR #92)
- **Deep links in the preview harness** — `npm run preview:webview` now accepts `?open=1&mode=hybrid` alongside `?version=` and `?dark=1`, so any search tab can be opened directly for review.

### 🔧 Improved

- **Rebuilt Vector Search panel** — Every mode labels its field and shows the embedding and search flavour in a metadata line, Metric / Max distance / Results sit under a sentence-case **Search options** heading, the run button spans the panel with the copy-as-code panel beside it, and Profile / Diversify share one plain checkbox row. (PR #90)
- **Max distance is a decimal stepper** — The threshold reads `1.00` and can be nudged by 0.05 with −/+ buttons, clamped to 0–2, while remaining editable for exact values. It replaces the duplicate distance slider that used to hide behind a More options disclosure.
- **Search options are shared across all four tabs** — Metric, Max distance, Results, Profile, and Diversify keep their values when switching between Semantic, Similar, Raw Vector, and Hybrid; only the query input changes.

### 🐛 Fixed

- **MMR searches were rejected by a 1.39 server** — The request omitted the candidate limit, so Weaviate answered `MMR limit must be at least 1`. The payload now always sends a limit, defaulting to the result count and clamped to the query limit, and the generated TypeScript/Python snippets show the same value.
- **Result cards titled inconsistently** — Objects without a `title` property used the first text property under 100 characters, so one collection could headline different cards with content and category depending on the order the server returned properties in. The title now comes from the longest text property, which is stable across searches.

### 📚 Documentation

- **Sandbox on Weaviate 1.39.13** — The profiling sandbox moved to 1.39.13 for MMR testing and the Go 1.26 certificate patch (CVE-2026-111943), and `sandbox/verify-mmr.mjs` compares plain and diversified ordering against a live server.

## [1.10.0] - 2026-08-14

### ✨ Added

- **Query Profiling in Data Explorer** — Per-query timing breakdowns for vector, keyword, and hybrid searches, powered by Weaviate's query profiling API (server ≥ 1.36.9). Enable **Profile** in the Vector Search panel, run a search, and select **View profile** to inspect per-shard timing data: total time, vector search (HNSW layer traversal, rescoring), filter evaluation, object hydration, and BM25 scoring stages. Multi-shard collections include shard and node attribution. (PR #87)

### ⚠️ Breaking

- **VS Code 1.101 or later is now required** — The extension runtime requirement was raised from VS Code 1.80 to 1.101 to support the Node.js runtime required by the upgraded Weaviate client. Users on earlier VS Code releases must upgrade before installing this version.

### 🔧 Improved

- **Compact, persistent query profiling** — The opt-in **Profile** checkbox now sits beside **Run Vector Search** instead of occupying a large panel. After a profiled search completes, select **View profile** to reveal the per-shard timing breakdown only when needed. The preference is remembered across collection changes and Data Explorer panel reopens.
- **Upgraded weaviate-client** from v3.11.0 to v3.14.0 — adds query profiling support (`returnMetadata: ['all', 'queryProfile']`), boost parameter for queries, diversity selection for near-queries, and search cancellation.

### 📚 Documentation

- **Profiling workflow and sandbox guidance** — Updated the README, Data Explorer guide, component documentation, and public sandbox guide with the current Profile → Run Vector Search → View profile workflow and the text-searchable profiling sandbox.

## [1.9.1] - 2026-07-16

### 🐛 Fixed

- **Target vector selection in RAG search** — Fixed an issue where target vector selection and multi-target combination weren't properly supported in the Generative Search panel, causing errors when querying multi-vector collections. (PR #86, fixes #77)
- **Array scalars treated as GraphQL cross-references** — Fixed query generation incorrectly treating array scalar data types (e.g. `text[]`, `int[]`) as cross-references, which produced broken generated queries with invalid syntax. (PR #84)
- **Telemetry dashboard metrics** — Fixed user counting, error detection, and feature matching in telemetry dashboards. Also fixed an environment variable mismatch (`APPLICATION_INSIGHTS_CONN_STRING` vs `APPLICATION_INSIGHTS_CONNECTION_STRING`) in the CI pipeline that prevented telemetry connection string injection at build time. (PR #83)

### 🔧 Improved

- **Schema-aware GraphQL query generation hardened** — Additional polish for the schema-aware query generation system: N+1 fetch prevention, immutability improvements, hostname sanitization, ASCII-only validation messages, and endpoint builder polish. (PR #85)
- **Multi-tenancy follow-ups** — Hardened tenant pattern matching and cleaned up edge cases in the multi-tenancy management workflows. (PR #82)

## [1.9.0] - 2026-07-14

### ✨ Added

- **Auto-Tenant Configuration check** — flags multi-tenant collections where `autoTenantCreation` and/or `autoTenantActivation` is off (a common source of "tenant not found" / "tenant is inactive" errors), with a one-click **Enable on all** action from the Checks tab.
- **Empty Tenants (Active) check** — finds ACTIVE (in-memory) tenants holding zero objects — the ones wasting RAM. INACTIVE/OFFLOADED tenants are correctly excluded. Per-collection actions: **Inactivate empty tenants** (offload to disk, keep the tenant) and **Delete empty tenants**.
- **Edit Multi-Tenancy panel** — toggle the two auto-tenant flags from a webview form opened from the Multi Tenancy tree node. The tree shows a warning badge (icon + "auto-tenant off") when flags are off, and individual flag rows get a right-click **Toggle** action.
- **Manage Tenants panel** — bulk set tenants to ACTIVE / INACTIVE / OFFLOADED or delete them: selection by checkbox list or wildcard/regex pattern (`*acme*`, `^tenant-\d+$`) with live match preview, filters by name/status and object count (`count=0`, `10<count<50`), natural sort order, and a virtualized list that stays smooth with thousands of tenants. OFFLOADED is gated on Weaviate ≥ 1.26.0 + the `offload-s3` module, re-checked server-side so the UI gate can't be bypassed. Patterns are capped at 200 characters so a pathological regex cannot stall the panel.
- **Run Checks tree action** next to Refresh Connection Info on active connections.
- **Read-only gating** on every mutating action — controls disabled in the UI and re-guarded in the extension host.

## [1.8.0] - 2026-07-01

### ✨ Added

- **Empty Shard Ratio check** — flags collections (single- and multi-tenant) where ≥10% of shards/tenants are empty (Warning) or ≥50% (Critical). Replicas are collapsed by shard name so a lagging replica is not mistaken for an empty shard. (PR #78)
- **Async Replication Disabled check** — lists replicated collections (replication factor > 1) that do not have async replication enabled; without it, replica drift is never automatically reconciled. (PR #78)
- **Replication ratio metrics** — the Replication Imbalance section now shows a per-collection and per-shard replication completeness percentage (e.g. `94% replicated`), computed per shard to avoid per-node-total masking. Imbalanced collections also show their async replication status. (PR #78)
- **Race-condition fix for large clusters** — on large clusters the verbose node fetch could complete after the collections fetch, causing health checks to run against empty node data. Node fetch now triggers a serialized check recompute so results always reflect complete shard data. (PR #78)

### 🐛 Fixed

- **`weaviate.cancelBackup` command not found** — the command was declared in `package.json` and wired into the in-progress backup context menu but never registered via `vscode.commands.registerCommand`. Right-clicking an in-progress backup and choosing Cancel Backup now works correctly. (PR #79)

## [1.7.4] - 2026-05-17

### 🐛 Fixed

- **Telemetry events not reaching Azure Application Insights** — The `TelemetryService` was checking `vscode.env.isTelemetryEnabled` which returns `true` for all telemetry levels (`"error"`, `"crash"`, `"all"`). However, the `@vscode/extension-telemetry` library's internal `telemetryLogger.logUsage()` requires VS Code telemetry level to be **exactly `"all"`** to send usage events. This caused false positives: initialization appeared successful but events were silently dropped. Fixed by explicitly checking `vscode.env.telemetryLevel === 'all'` with a fallback for VS Code < 1.81. Users now receive a clear console message if telemetry is disabled due to an incorrect telemetry level.

## [1.7.1] - 2026-05-09

### Changed

- Updated `weaviate-add-collection` dependency to use the official Weaviate repository (`weaviate/weaviate-add-collection`) instead of the personal repository (`dudanogueira/weaviate-add-collection`) (PR #75)

## [1.7.0] - 2026-04-30

### ✨ Added — Multi-Vector Search (Muvera) (PR #74)

- **Multi-Target Vector Search UI** — Full support for Weaviate's named-vector / Muvera search in the Data Explorer
  - **Target Vector selector** in Vector Options drawer — check one or more named vectors per collection; each item shows the vectorizer badge (`text2vec-weaviate`, `none`, etc.)
  - **Auto-selection** — all named vectors are pre-selected when opening a multi-vector collection, preventing the "no target vectors provided" error for first-time users
  - **Join Strategy selector** — choose how distances from multiple vector spaces are combined:
    - `Minimum` (default conservative merge)
    - `Sum`, `Average`
    - `Manual Weights`, `Relative Score` (reveal the Weight Editor for per-vector tuning)
  - **Weight Editor** — sliders for fine-grained per-vector distance weighting with a "Normalize" button
  - **Copy as Code** — generated TypeScript / Python snippets include the correct `multiTargetVector` combination call
  - Requires Weaviate **v1.26+** for near queries and **v1.27+** for hybrid; a version-gate notice is shown on older servers

### ✨ Added — Backup Wildcard Support (PR #71)

- **Wildcard option for backup creation** — Select all collections at once using a wildcard (`*`) instead of individually picking each one, dramatically speeding up full-instance backups
- **Improved Backup UX** — Cleaner backup creation flow with better visual feedback and validation during the backup/restore lifecycle

### ✨ Added — Cluster Panel Improvements (PR #72)

- **3 new collection health checks** available from the Cluster Panel and directly from the collection group in the sidebar:
  - **Multi-Tenancy schema check** — detects collections that would benefit from enabling multi-tenancy and surfaces an actionable suggestion
  - **Empty shards check** — flags shards with zero objects that may indicate misconfiguration or stale state
  - **Replication imbalance check** — identifies uneven shard distribution across nodes that could affect availability and query latency
- **Parallel health checks** — all checks now run concurrently, significantly reducing the time to load the full cluster health report
- **Multi-panel support** — multiple Cluster Panel instances can now be open simultaneously (e.g., for comparing two connections side-by-side)
- **Open Checks from collection group** — new button in the collection group header lets users jump directly into the health check view for a specific connection without navigating to the Cluster Panel first
- **Readonly `.weaviate` file example** — added a reference example showing how to configure a read-only connection via a `.weaviate` file
- **Better handling for large clusters** — improved latency and loading states when the cluster has many collections with slow schema responses

### 🐛 Fixed

- **Server version detection broken on weaviate-client v4** — `getServerVersion()` was calling the v3-only `misc.metaGetter().do()` API which silently threw on v4, returning `null`. The version gate therefore always showed the "requires v1.26+" warning even on v1.37+ servers. Fixed by preferring the v4 `client.getMeta()` method with a fallback to the v3 API (`DataExplorerAPI.ts`) (PR #74)

- **Multi-target search payload never included selected vectors** — `useVectorSearch.ts` built the search payload using only `searchParams.targetVector` (a legacy single-string field), completely ignoring `selectedTargetVectors`, `joinStrategy`, and `vectorWeights` from context state. All checked vectors were silently discarded, producing the Weaviate error _"class has multiple vectors, but no target vectors were provided"_. Fixed by reading multi-target state from context and building the correct payload: (PR #74)
  - 1 vector selected → single-string `targetVector`
  - 2+ vectors selected → `{ combination, targetVectors, weights? }` object consumed by `multiTargetVector.*()` SDK factory methods

### 🎨 Changed — Vector Search UX

- **Max Distance default raised from `0.5` to `1.0`** — cosine distance `0.5` is strict (~0.75 certainty) and silently dropped many valid results. At `1.0` the distance filter is **omitted from the query entirely**, letting Weaviate return pure top-N results. Users can tighten the slider; the label shows **"1.00 (no filter)"** at the default position
- **Distance slider** now has three range labels: `0 (exact)` · `1.0 (no filter)` · `2 (distant)` for clear semantic guidance
- **Run Vector Search button** is disabled when a multi-vector collection has no target vectors checked, with a clear validation guard instead of a cryptic server error

### Internal

- Added `sandbox/populate_cloud_muvera.py` — reproducible test fixture for multi-vector cloud collections using `text2vec-weaviate` (built-in, no external API key required)
- Added `sandbox/check_modules.py` — utility to inspect available vectorizer/generative modules on a Weaviate Cloud instance

## [1.6.0] - 2026-03-21

### 🔭 Added - Telemetry System

- **Azure Application Insights Integration** — Anonymous usage analytics for product improvement

  - Centralized `TelemetryService` singleton with queue-based event batching and automatic retries
  - Connection string injection at build time via CI/CD secrets; gracefully disabled for local development
  - IP address scrubbing and PII sanitization to ensure no sensitive data leaves the user's environment
  - Event deduplication and offline buffering for reliable delivery

- **Lifecycle Events** — Track extension activation and health

  - `extension.activated` — Extension startup
  - `extension.deactivated` — Extension shutdown
  - `extension.unhandledError` — Unhandled exceptions for stability monitoring

- **Connection Telemetry** — Monitor connection patterns and reliability

  - Tracks connection type (Cloud vs Custom), transport, and outcome

- **Feature Activation Events** — Track when users open major feature panels

  - `queryEditor.opened` — GraphQL Query Editor panel
  - `ragChat.opened` — Generative Search (RAG) panel
  - `collection.createOpened` — Create Collection panel
  - `backup.opened` / `backup.restoreOpened` — Backup and Restore panels
  - `cluster.opened` — Cluster Information panel
  - `alias.opened` — Alias Management panel
  - `rbac.roleOpened` / `rbac.userOpened` / `rbac.groupOpened` — RBAC management panels

- **Operation Completion Events** — Track successful user actions
  - `queryEditor.queryCompleted` — GraphQL query executed
  - `ragChat.requestCompleted` — RAG chat response received
  - `collection.createCompleted` — New collection created
  - `backup.completed` — Backup create/restore operations

### Added - Telemetry Developer Experience

- Telemetry event definitions in `TelemetryTypes.ts` with comprehensive event naming conventions
- Contribution guide section for adding new telemetry events to panels
- `.env` support for local telemetry testing with Application Insights connection string
- Automated CI/CD injection of telemetry connection string without exposing secrets

### Changed

- **CI/CD Pipeline** — Enhanced GitHub Actions workflow with telemetry connection string injection
- **Webpack Configuration** — Added `dotenv-webpack` for secure client-side environment variable handling
- **Git Ignore** — Added `.env` to prevent accidental secret commits

### Internal

- Built-in telemetry sanitizer for scrubbing potentially sensitive data from events
- Comprehensive test coverage for telemetry service with mock-based unit tests

## [1.5.0] - 2026-03-14

### Added - Generative Search

- **Generative Search Panel** — Ask natural-language questions about your Weaviate data directly in VS Code
  - Chat-style UI with question/answer bubbles and collapsible "Retrieved Context" section
  - Multi-collection support via pill-based selector — auto-add on selection from dropdown, remove with × button
  - Summary label ("3 collections selected") when ≥ 3 collections are active to reduce visual clutter
  - Validation hint ("Select at least one collection to start") when no collection is selected; Ask button disabled until valid
  - **RAG options**:
    - **Top results per collection**: Configurable dropdown (3, 5, 10, 20) wired to Weaviate `limit` parameter
    - **Query timeout**: Adjustable timeout (30s, 60s, 2min, 5min) for long-running queries with local vectorizers
    - **Show retrieved context objects**: Toggle to hide/show context per chat entry
  - **Answer tools**:
    - **Copy button**: Copy full answer to clipboard
    - **Markdown toggle**: Switch between formatted view and raw markdown source
  - **Query metadata**: Displays sourced collections and execution time below each answer (e.g., "📚 From: Books, PodcastSearch ⏱️ Completed in 2m 34s")
  - Only RAG-capable collections (those with a generative module such as `generative-openai`, `generative-cohere`, etc.) are listed; collections without generative config are filtered out
  - Right-click a collection in the sidebar → **"Generative Search"** to open the panel with that collection pre-selected
  - If the Generative Search panel is already open, right-clicking another collection adds it as a new pill without clearing the existing selection
  - Per-collection retrieval with non-blocking error handling; per-collection errors are surfaced inline
  - Source attribution: each retrieved context object displays its originating collection name as a badge label; context sections are grouped by collection
  - Uses Weaviate's server-side generative config — no additional LLM API keys required in the extension
  - Retrieved context objects display first 3 text properties, UUID, and distance/certainty/score metrics
  - Click telescope icon (🔭) on any context object to open it in the Data Explorer
  - Loading spinner, error states, and empty state messaging consistent with the rest of the extension
  - Clear chat button to reset conversation history and collection selection
  - Enter to send, Shift+Enter for newline
  - New command: `weaviate.openRagChat` with `$(comment-discussion)` icon on collection tree items
  - Inline icon and context menu entry on collection items (alongside Data Explorer and Query Editor)
  - VS Code setting: `weaviate.ragQueryTimeout` (default: 120000ms) for default timeout; UI dropdown overrides per query

### Added - RBAC & Security

- **Role-Based Access Control (RBAC)** — Comprehensive management of users, roles, and groups
  - Integrated UI for creating, editing, and deleting RBAC Roles and Groups
  - User management with support for password-based OIDC and API key rotation
  - Status tracking (Active/Inactive) and role assignments for users
  - Native integration with Weaviate's RBAC system for secure instance management

### Added - Read-Only Mode

- **Read-Only Guards** — Prevent accidental modifications to critical Weaviate instances
  - Connection-level "Read-Only" toggle to disable all destructive and creative operations
  - Visual indicators in the tree explorer for read-only connections
  - Automatic blocking of commands like delete collection, add object, or schema updates when enabled

### Changed - Cluster & Performance

- **Enhanced Cluster Information Panel**
  - Search and filter functionality for nodes and shards to manage large-scale clusters
  - Detailed reindexing progress and vector indexing status tracking (READY, READONLY, INDEXING)
  - Improved shard health visualization and status badges
- **Embedding Configuration**
  - Improved support for configuring and visualizing collection-level vectorizers and embedding settings
- **Weaviate Client**
  - Updated to `weaviate-client@^3.11.0` for latest API support and performance improvements

### Fixed

- Various stability fixes for RAG chat retrieval and connection handling
- Improved error messaging for failed GraphQL queries and schema synchronization

## [1.4.0] - 2026-02-18

### Added - Data Explorer

- **Interactive Data Browser** - Visual table interface for browsing Weaviate collections

  - Sortable columns with ascending/descending order
  - Configurable pagination (10, 20, 50, 100 objects per page)
  - Column visibility management (show, hide, reorder)
  - Object detail panel with expandable nested properties
  - Support for all Weaviate data types (text, number, boolean, date, references, geo-coordinates, phone numbers, blobs, vectors)

- **Advanced Filtering System**

  - Visual filter builder with 10+ operators (Equal, Not Equal, Contains, Greater Than, Less Than, Like, ContainsAny, ContainsAll, IsNull, IsNotNull)
  - AND/OR logic for combining multiple filter conditions
  - Nested filter groups for complex queries
  - Filter presets - save, load, and delete frequently used filter combinations
  - Real-time active filter badges
  - Match mode toggle (AND/OR)

- **Vector Search (4 Modes)**

  - Text-based semantic search using nearText
  - Object-based similarity search ("Find Similar" action in object menu)
  - Direct vector embedding search for advanced users
  - Hybrid search combining BM25 keyword + vector semantic search
    - Alpha slider to balance keyword (0.0) vs semantic (1.0) weight
    - Score breakdown display (keyword score, semantic score, combined score)
    - Property selection for targeted search
    - Preset buttons (Keyword Only, Balanced, Semantic Only)

- **Data Export**

  - Export to JSON or CSV formats
  - Three export scopes: current page, filtered results, or entire collection
  - Export options: include/exclude metadata, vectors, flatten nested objects
  - Native VS Code save dialog integration
  - Large dataset warnings (>10,000 objects)
  - Progress indicators for long-running exports
  - Cancellable export operations

- **Performance Optimizations**

  - Virtual scrolling for collections with 100+ objects
  - React.memo optimization on frequently rendered components (CellRenderer, TableRow)
  - Optimized context subscriptions to prevent cascade re-renders
  - TableRow context subscription uses props instead of context to prevent cascade re-renders
  - FilterContext actions use refs to avoid recreation on every state change
  - CellRenderer memoized to prevent unnecessary re-renders on table updates
  - Race condition fixes in useDataFetch with proper dependencies
  - useDebouncedCallback stabilized to avoid recreating functions on every render
  - Infinite loop fix in data fetching caused by circular dependencies
  - Debounced search and filter inputs
  - Network request timeouts (30 second default)
  - Efficient ref-based state access in hooks

- **User Experience Enhancements**

  - Loading skeleton screens with shimmer animation
  - Error boundaries on all major components with recovery options
  - Keyboard shortcuts (Ctrl+F, Ctrl+K, Ctrl+E, Ctrl+R, Escape)
  - Keyboard shortcuts help tooltip
  - User preferences persistence per collection (columns, sort, filters, panel states)
  - Empty states with actionable suggestions
  - Accessibility support (ARIA labels, keyboard navigation, focus management)
  - High contrast mode support
  - Reduced motion support for animations
  - Updated toolbar icons for better visual clarity: Query Editor uses `$(edit)` (pencil) and Data Explorer uses `$(telescope)` (telescope)
  - Debug console.log statements controlled by DEBUG flag

- **Error Handling**

  - Silent API failures now throw proper errors with user-facing messages
  - Silent message handler failures now send error responses to webview
  - Missing API connection errors display user-friendly messages
  - postMessage to disposed webview handled gracefully
  - localStorage quota exceeded errors with automatic recovery
  - Network timeout handling for slow/unreliable connections

- **Security Hardening**

  - XSS vulnerability fix in webview initialization (unsafe string interpolation)
  - UUID format validation using regex pattern
  - Vector array size limit enforcement (max 65,536 dimensions)
  - Proper input sanitization in filter values

## [1.3.0] — 2025-12-26

### Added

- Cluster Information Panel for comprehensive cluster monitoring and management (PR #48):

  - Replaces "Server Information" with enhanced "Cluster Information" dashboard
  - Auto-opens cluster view on connection by default (configurable)
  - "Save and Connect" functionality in connection manager for streamlined workflow
  - Automatically closes cluster panel when disconnecting

- Nested Object support with enhanced tree view and Add Collection integration (PR #47):

  - Visual property type icons in tree view (text, number, boolean, date, object, geo coordinates, phone, blob)

- Docker Compose test sandbox for local Weaviate development (PR #46):

  - Pre-configured Weaviate server with text2vec-contextionary module
  - Automated backup/restore for test data persistence
  - Ready-to-use local development environment with backup capabilities

- React-based Add Collection interface as external module (PR #38):

  - Migrated to external React component package (weaviate-add-collection)
  - Enhanced collection creation workflow with improved UX and comprehensive feature exploration
  - Support for creating collections from scratch, cloning existing collections, and importing from JSON
  - Dedicated build step for add-collection webview
  - Updated CI/CD workflows to include add-collection build process
  - Developer documentation for working with external module dependency

- Enhanced GraphQL template system with intelligent, schema-aware query generation (PR #42):
  - 8 new dynamic query generators that adapt to collection schema (nearVector, nearText, hybrid, BM25, generative search, filter, aggregation, groupBy)
  - Auto-populated properties based on actual collection schema and data types
  - Support for 15+ popular embedding models with automatic dimension detection (OpenAI, Cohere, Sentence Transformers, BERT, PaLM, Ollama, AWS Bedrock)
  - Comprehensive error handling with graceful fallback to static templates
  - Multi-strategy vector dimension detection across Weaviate v1/v2 schema formats
  - Test coverage increased from ~40% to ~80% with 21 new test cases across 6 comprehensive test suites
  - Enhanced documentation with visual decision tree and troubleshooting guide covering 41 common mistakes
  - Retry logic with maximum attempt limits to prevent infinite loops

### Changed

- Connection Manager now supports "Save and Connect" workflow for faster connection setup (PR #48)
- Tree view refresh commands are now granular: separate refresh for backups, collections, nodes, and metadata (PR #41)
- Add Collection workflow now uses external React component for better maintainability (PR #38)

### Fixed

- Connection instantiation issue when no API key is provided for custom connections (PR #37)
- RQ compression not being exported correctly in Add Collection workflow (PR #40)
- Static query templates now dynamically generated based on collection schema (Issue #36, resolved in PR #42)

## [1.2.0] — 2025-10-21

### Added

- GraphQL Monaco Editor with Schema-Aware IntelliSense for enhanced query editing experience (PR #29)
- Support for .weaviate connection files to streamline connection setup (PR #17)
- Reranker functionality added to tree view for improved data ranking (PR #27)
- Query editor run/stop/clear commands added to command palette for better accessibility (PR #29)
- Test sandbox with Docker Compose setup for local development (PR #32)
- Pre-commit linting hooks to enforce code quality standards (PR #23)
- Icon and inline action for query collection command (PR #30)

### Changed

- Improved Monaco editor Enter key behavior and completion settings for better UX (PR #29)
- Enhanced connection flow with query cancellation support (PR #29)
- Updated output channel initialization with caching and error handling (PR #25)
- Disabled intrusive auto-completion behavior while maintaining helpful suggestion previews (PR #29)

### Fixed

- Handle null/undefined descriptions in tree view to prevent crashes (PR #34)
- Fixed GraphQL error overflow handling for better error display (PR #25)
- Fix clone/create schema dataType serialization by normalizing to server version (PR #20)
- Removed URL cache busting for Monaco workers (PR #29)

### Security

- Updated CSP to allow https: and blob: for connect-src for better security compliance (PR #29)

## [1.1.0] — 2025-09-28

### Added

- New connection model supporting both Cloud and Custom endpoints with advanced options (timeouts, skip init checks).
- Tree view enhancements: vector count, generative configuration, replication, multi‑tenancy, and more detailed property nodes.
- Command: `weaviate.deleteAllCollections` (with double confirmation) to remove all collections from a connected instance.
- Create Collection options: From scratch, Copy from existing collection, and Import from JSON file.

### Changed

- Migrated from `weaviate-ts-client@^2` to `weaviate-client@^3.8.0` and updated internal APIs to use the Collections API.
- Query Editor: schema loading now uses Collections API and falls back to direct HTTP when GraphQL client helpers are unavailable.
- Auto‑connect behavior: no longer auto‑connect on selection; prompts to connect when expanding a disconnected connection.
- Command ID rename: `weaviate.refreshConnections` → `weaviate.refresh`.
- Docs: Testing and Release guides generalized VSIX filenames and added compatibility/CSP checks.

### Fixed

- More robust connection persistence, validation, and name‑conflict handling.
- Improved error messages and fallback paths for GraphQL execution.

### Security

- Connection form no longer pre-fills API keys when editing, avoiding accidental exposure in the UI.
- Cloud connections now require an API key and enforce re-entry when the target cloud URL changes.
- GraphQL fallback uses Authorization: Bearer headers when an API key is present.

### Breaking

- Requires a Weaviate server that supports the Collections API. Older servers exposing only legacy class/schema endpoints are not supported by this version of the extension.
- Power users with custom keybindings targeting `weaviate.refreshConnections` should update them to `weaviate.refresh`.

## [1.0.2] — 2025-01-27

### Added

- Support for Open VSX publishing, including Grok Build and VSCodium
- Enhanced compatibility with VS Code-based editors

### Fixed

- Improved error handling in test scenarios
- Better console error management

## [1.0.1] — 2025-07-08

### Added

- WebviewNoncePlugin to fix CSP violation.

### Fixed

- Webview fails to load under strict CSP policy.

### Internal

- CI workflow now packages webview with nonce placeholders.

## [1.0.0] - 2025-07-08

### Added

- **Initial Release** - Complete Weaviate vector database management extension
- **Connection Management**:
  - Multi-instance connection support
  - Secure credential storage with VS Code's built-in secret storage
  - Connection health monitoring and automatic reconnection
  - Support for local and cloud-hosted Weaviate deployments
- **Advanced GraphQL Query Interface**:
  - Monaco Editor with full GraphQL syntax highlighting
  - Schema-aware auto-completion and validation
  - Real-time error detection and highlighting
  - 9 comprehensive query templates covering all major Weaviate operations
- **Enhanced Data Visualization**:
  - Intelligent table view with nested JSON flattening
  - Syntax-highlighted JSON viewer with collapsible sections
  - Real-time query results with instant feedback
- **Comprehensive Schema Management**:
  - Interactive collection and property browsing
  - Detailed schema viewer with multiple tabs (Overview, Properties, Raw JSON, API Equivalent, Creation Scripts)
  - Support for cross-references and complex data types
  - Schema export functionality
- **Rich Tree Explorer**:
  - Connection-level information (server info, cluster health, available modules)
  - Collection-level details (properties, vector configuration, statistics, sharding)
  - Organized collection grouping with real-time counts
- **Developer Experience**:
  - Hot reload during development
  - Full TypeScript support with IntelliSense
  - Modern dark theme optimized for VS Code
  - Responsive design across different screen sizes
- **Advanced Query Features**:
  - Vector search (nearVector) with similarity thresholds
  - Semantic search (nearText) with concept refinement
  - Hybrid search combining BM25 + Vector search
  - Complex filtering with multiple operators
  - Aggregation queries with comprehensive statistics
  - Multi-level sorting capabilities
  - Relationship exploration for cross-references

### Security

- Secure API key storage using VS Code's secret storage
- Safe connection management with proper error handling

### Performance

- Optimized webview rendering for large datasets
- Efficient GraphQL query execution
- Lazy loading of collection data

---

## Legend

- **Added** - New features
- **Changed** - Changes to existing functionality
- **Deprecated** - Soon-to-be removed features
- **Removed** - Removed features
- **Fixed** - Bug fixes
- **Security** - Security vulnerability fixes
