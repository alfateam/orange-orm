## Changelog

__5.6.0__

Add `getMany.plain()`, `getOne.plain()` and `getById.plain()` for reads without change tracking or active record methods, locally and over HTTP. Skipping tracking snapshots and proxy wrapping increases performance due to reduced processing and memory overhead.

Add `tx.advisoryLock(key)` for local transactions on PostgreSQL/PGlite, MySQL/MariaDB, SQL Server and Oracle 12.1+ (requires `DBMS_LOCK` permission). Locks are held until commit or rollback. SQLite reserves write access to the entire main database using an existing mapped table. HTTP, SAP ASE and D1 are unsupported.

Pin MySQL/MariaDB transactions to a physical connection and release advisory locks before returning it to the pool.

__5.6.0-beta-16__

Add optional `lifecycle.suspendWhenHidden` for `sqliteOPFS` with `opfs-sahpool`.
Skip new sync cycles while hidden, finish active sync/SQL work, then close SQLite
and pause the SAH pool. Reopen the same files on the next local operation,
retaining pending writes and restoring foreign-key enforcement. Hosts can supply
native visibility; managed sync forwards it to the workers.

The option defaults to false and preserves the existing behavior when omitted.
It does not change the lock protocol, force worker restarts, reset data or
guarantee cleanup before OS suspension. See
[background suspension](sqlite-background-lifecycle.md) for limitations.

__5.6.0-beta-13 — sync serialization (2026-11-05)__

Initial snapshots and incremental row batches use the existing DTO path without
wrapping rows in editable proxies. Filters, transaction hooks, paging and wire
data are unchanged; ordinary ORM reads retain change tracking.

__5.6.0-beta-8__

Expose `changed` on successful sync events so clients can skip reads after an
empty pull. Manual `sync()` now returns its pull result.

__5.6.0-beta-7__

Add public `deleteSqliteOPFS()` for closed single/dual OPFS databases, including
custom SAH pools, idempotent retry and propagation of storage failures. Database
creation and deletion share the internal replica-layout helpers.

Add read-only `assertSyncReady()` for PostgreSQL/PGlite mappings. It checks every
mapped primary-key table using the tracking implementation's own names, works
under SELECT-only runtime roles and accepts unrelated triggers.

No event contract changes: applications can refresh through the public `sync`
event without inspecting `__orangeDualSync`. Broader status/retry coordination
remains separate work.

__5.6.0-beta-6__
Withdraw stale local rows when a successfully processed sync key has no returned
row, including rows excluded by PostgreSQL RLS or a server-side `baseFilter`.
Complete row responses identify the processed prefix: missing rows in that prefix
become incoming deletions immediately, while keys beyond a truncated response are
fetched later. Legacy partial responses without batch metadata retain retries.
Apply withdrawals through the pull journal and stable base without outgoing
deletions. Sync deletes target only the specified rows, avoiding ORM cascades into
mapped tables outside the replica. Failed row reads retain cached data for retry.

__5.6.0-beta-5__
Add `syncClient.recoverLocalSchema()` to drain persisted old-schema mutations before
reset, with optional per-mutation HTTP 409 discard, durable acknowledgements,
interruption-safe retry IDs and worker forwarding. Other errors block destructive
reset. Detect column changes even when the mapped table set also changes.

__5.6.0-beta-4__
Keep sync transaction hooks and their snapshot/row reads in a real transaction.
The transactionless `readonly` optimization previously discarded `SET LOCAL`
and `set_config(..., true)` identity before PostgreSQL row-level-security reads,
causing authenticated clients to receive no private rows. Reads without hooks
retain the optimization; transaction-local identity is cleared at completion.

__5.6.0-beta-3__
Strengthen SQLite sync shutdown for isolated account databases. `stop()` now cancels
manual/queued sync as well as automatic work, drains storage work and requires
`start()` before further manual sync. Subscriptions and durable outboxes survive
pause. `db.close()` disposes sync before storage, clears instance event/memory state,
and awaits worker shutdown. Scope transient operation memory by client instance;
cancel queued cross-tab locks and release generated worker URLs. Applications still
choose separate backend/account database identities and bind authentication to them.

__5.5.1__

Add support for Tedious 20 (requires Node.js 22 or newer), while retaining support for earlier Tedious versions.

__5.5.0__  
Add read-only ad-hoc `many()` and `one()` relations, allowing custom queries across relationships directly from fetch strategies. [#205](https://github.com/alfateam/orange-orm/issues/205)  
Fix mapped `hasMany` fetch strategies so nested `limit` and `offset` work independently for each parent.  [#206](https://github.com/alfateam/orange-orm/issues/206)  
__5.4.2__  
Support for limit and orderBy in `aggregate` and `distinct`  
__5.4.1__  
Fix dateWithTimeZone() column (PostgreSQL timestamptz) decodes to a non-standard string. [#195](https://github.com/alfateam/orange-orm/issues/195)  
__5.4.0__  
Support for `Select for update` and `skip locked`. [#193](https://github.com/alfateam/orange-orm/issues/193)  
__5.3.6__  
Fix npm package contents by excluding the demo project and local install artifacts.  
__5.3.5__  
Removed axios dependency.  
__5.3.4__  
SAP ASE: Fix optimistic concurrency for `date()` columns when datetime values are read back without millisecond precision.  
__5.3.3__  
MSSQL: Set `maxParameters` to `2098` because `tedious` adds extra parameters, so using `2100` can still exceed SQL Server's limit during `getMany`/`hasMany` loading.  
__5.3.2__  
Removed uuid dependency.  
Upgraded to tedious@19.2.1 to reduce transitive audit vulnerabilities in the MSSQL driver chain.  
__5.3.1__  
Fixes crashes in getById/getMany when a missing relation has nested hasMany/hasOne/references in the strategy. [#177](https://github.com/alfateam/orange-orm/issues/177)  
Added max parameter chunking for getManyDto hasMany subqueries on MSSQL, SQLite and Oracle.  
__5.3.0__  
Support for MariaDB [#169](https://github.com/alfateam/orange-orm/issues/169)  
__5.2.4__  
Meta parameter in validator is optional  
__5.2.3__  
Pass table and column and other metadata to custom validate function [#165](https://github.com/alfateam/orange-orm/issues/165)  
__5.2.2__  
Bugfix: jsonOf<T>() exists in type definitions but is missing at runtime [#166](https://github.com/alfateam/orange-orm/issues/166)  
__5.2.1__  
Bugfix: Bun Postgres fails on proxied JSON params [#158](https://github.com/alfateam/orange-orm/issues/158)  
__5.2.0__  
Distinct aggregates via `distinct()` [#119](https://github.com/alfateam/orange-orm/issues/119)  
Column-to-column filters (incl. `contains`, `startsWith`, `endsWith`) [#150](htps://github.com/alfateam/orange-orm/issues/150)  
Relation count filters: `x.lines.count()` with optional predicate [#151](htps://github.com/alfateam/orange-orm/issues/151)  
__5.1.0__  
Support for Hono [#149](https://github.com/alfateam/orange-orm/issues/149)  
Removed dependency `glob`  
Removed dependency `module-definition`  
Removed dependency `findup-sync`  
__5.0.0__  
Breaking: `getAll` was removed. Use `getMany` instead (now with the same signature as the removed `getAll`).  
Breaking: `getOne` no longer accepts a filter as the first argument. Move the filter to the strategy `where` clause (same pattern as `getMany`).  
ExpressJS: Before/after hooks to facilitate row-level security [#135](https://github.com/alfateam/orange-orm/issues/135)  
SQLite: Support for invoking user-defined functions [#145](https://github.com/alfateam/orange-orm/issues/145)  
Support for enums [#100](https://github.com/alfateam/orange-orm/issues/100)  
__4.9.2__  
Bugfix: getManyDto/getMany with parallel hasOne + discriminator could return null columns. [#147](https://github.com/alfateam/orange-orm/issues/147)  
__4.9.1__  
Fix: Avoid double-quoting aliases in discriminator join SQL [#144](https://github.com/alfateam/orange-orm/issues/144)    
__4.9.0__  
Node.js 22.5+: Continues using built-in `node:sqlite` (no action needed)  
Node.js 18-22.4: Now requires `better-sqlite3` instead of `sqlite3`  
__4.8.2__  
Slight performance gain on updates and removed accidental console.dir  
__4.8.1__  
Atomic updates/deletes with SQL-level concurrency checks (affectedRows) [#142](https://github.com/alfateam/orange-orm/issues/142)  
__4.8.0__  
Transactions now support returning values [#140](https://github.com/alfateam/orange-orm/issues/140)  
__4.7.17__  
Export PostgreSQL provider in browser bundle for Cloudflare Workers compatibility [#139](https://github.com/alfateam/orange-orm/issues/139)  
__4.7.16__  
Support msnodesqlv8@5.0.0  
__4.7.15__  
Minor performance improvements and node minor version check for node:sqlite.  
Fixed truncating bug for non ASCII characters in SAP ASE.  
__4.7.14__  
Improved performance for SQL Server.  
__4.7.13__  
Change in *.d.ts: Allow count, delete and deleteCascade to have no arguments.  
__4.7.12__  
Bugfix: Bun Postgres: Race Condition After Transaction Commit [#133](https://github.com/alfateam/orange-orm/issues/133)  
__4.7.11__  
Support for bigint [#102](https://github.com/alfateam/orange-orm/issues/102)  
__4.7.10__  
Enabled cyclic dependencies in type mapping to support true bidirectional relationships. See [#132](https://github.com/alfateam/orange-orm/issues/132)  
__4.7.9__  
Bugfix: MsSql: Validation failed for parameter '0'. Value must be between -2147483648 and 2147483647, inclusive. See [#131](https://github.com/alfateam/orange-orm/issues/131)  
__4.7.8__  
Bugfix: Support for multiple result sets from stored procedures in MsSql. See [#130](https://github.com/alfateam/orange-orm/issues/130)  
__4.7.7__  
Always do logging with question mark as placeholder instead of dialect specific placeholder.  
__4.7.6__  
Changed logging for SAP ASE.  
__4.7.5__  
Implemented automatic hex conversion for non-ASCII UTF-8 characters in database parameters to resolve SAP ASE encoding issues.  
__4.7.4__  
Bugfix: SAP ASE: Do not throw errors on warnings. See [#129](https://github.com/alfateam/orange-orm/issues/129)  
__4.7.3__  
Bugfix:  lessThanOrEqual throws incorrect syntax. See [#128](https://github.com/alfateam/orange-orm/issues/128)  
__4.7.2__  
Updated dependencies    
__4.7.1__  
Bugfix:  Error when using bun and sqlite: Cannot find package 'Database'. See [#127](https://github.com/alfateam/orange-orm/issues/127)  
__4.7.0__  
Support for [PGLite](https://pglite.dev/). See [#124](https://github.com/alfateam/orange-orm/issues/124)  
__4.6.3__  
Bugfix:  Chained Reference relation throws if first one is null. See [#126](https://github.com/alfateam/orange-orm/issues/126)  
__4.6.2__  
Bugfix:  crashed when combining endsWith filter with other filter: e.g. `endsWith('foo').or(...)`  
__4.6.1__  
Bugfix:  No intellisense when running in browser mode .  See [#125](https://github.com/alfateam/orange-orm/issues/125)  
__4.6.0__  
Support for Deno and Bun.  
Using builtin sqlite for Node22++.    
__4.5.5__  
Bugfix:  Parameterized queries are case sensitive on SAP ASE .  See [#123](https://github.com/alfateam/orange-orm/issues/123)  
__4.5.4__  
Bugfix:  hasMany relation through references relation gives empty array .  See [#122](https://github.com/alfateam/orange-orm/issues/122)  
__4.5.3__  
Minor improvements of types in aggregate functions.    
__4.5.2__  
Bugfix: Aggregate functions are not allowed on root tables .  See [#121](https://github.com/alfateam/orange-orm/issues/121)  
__4.5.1__  
Bugfix: "Changed by Other User" Error Triggered by Precision Mismatch in Numeric Column.  See [#120](https://github.com/alfateam/orange-orm/issues/120)  
__4.5.0__  
Support for Cloudflare D1.  
__4.4.2__  
Support for schema in connection string. Postgrs only. [#116](https://github.com/alfateam/orange-orm/issues/118)  
__4.4.1__  
Support for date-only ISO strings. [#116](https://github.com/alfateam/orange-orm/issues/116)  
__4.4.0__  
More performance gains.  
__4.3.0__  
Minor performance improvements.  
__4.2.0__  
Improved performance.  
__4.1.4__  
Better error message when running over http.  
__4.1.3__  
Do not use transaction in readonly operations. [#109](https://github.com/alfateam/orange-orm/issues/109)  
__4.1.2__  
Bugfix with composite primary key with hasMany relation. [#106](https://github.com/alfateam/orange-orm/issues/106)  
__4.1.1__  
Some fixes regarding NotNull mappings. [#104](https://github.com/alfateam/orange-orm/issues/91)    
__4.1.0__  
Escape table and column names. [#91](https://github.com/alfateam/orange-orm/issues/91)  [#92](https://github.com/alfateam/orange-orm/issues/92)  
NotNullable relations [#104](https://github.com/alfateam/orange-orm/issues/104)  
__4.0.1__  
Inhouse definitions of ajv to avoid trouble with nestjs.  
__4.0.0__  
Changed the behaviour of `update` to accept a `where` filter and only update passed in columns and relations. The previous behaviour of `update` has moved to `replace` method.  
__3.10.4__  
Bugfix: "Changed by Other User" Error Triggered by Precision Mismatch in Numeric Column.  See [#120](https://github.com/alfateam/orange-orm/issues/120)  
__3.10.3__  
Fix duplicate method signatures for those still using code generation  
__3.10.2__  
Orange ORM was renamed from rdb. New installation url: [npmjs.org/package/orange-orm](https://npmjs.org/package/orange-orm) . Old url was npmjs.org/package/rdb  
__3.10.1__  
Bugfix: Adding hasOne row to existing parent throws.  See [#86](https://github.com/alfateam/orange-orm/issues/86)  
__3.10.0__  
Aggregate functions  
__3.9.1__  
Bugfix: Crashing on many relations if foreign key column is omitted in strategy.  See [#83](https://github.com/alfateam/orange-orm/issues/83)  
__3.9.0__  
Possible to elevate associated column on a related table to a parent table when fetching.  See https://github.com/alfateam/orange-orm/#user-content-aggregate-results  
__3.8.0__  
Aggregate operators: count, max, min, avg and sum.      
__3.7.0__  
Upgraded to mysql2@3.9.4 and tedious@18.1.0    
__3.6.2__  
Fixed bug with orderBy array that appeared in v3.6.0. See  [#78](https://github.com/alfateam/orange-orm/issues/78)  
__3.6.1__  
Fixed bug in filtered relations regarding incorrect alias. See [#76](https://github.com/alfateam/orange-orm/issues/76)  
__3.6.0__  
Filters on relations.  
__3.5.2__  
MssqlNative and SAP ASE: PRINT statements no longer yields error.  
__3.5.1__  
Mssql: fix precision date types.  
__3.5.0__  
Support for Oracle.  
__3.4.0__  
Allow multiple resultset for SAP and mssql. See [#72](https://github.com/alfateam/orange-orm/issues/72).  
__3.3.0__  
Possible to apply updates from JSON object. See [#70](https://github.com/alfateam/orange-orm/issues/70).  
__3.2.9__  
Transaction was ignored. See [#68](https://github.com/alfateam/orange-orm/issues/68).  
Proxify method had incorrect type signature. See [#69](https://github.com/alfateam/orange-orm/issues/69).  
__3.2.8__  
Signature for fetchingStrategy should accept boolean as well object (code generation only). See [#67](https://github.com/alfateam/orange-orm/issues/67).  
__3.2.7__  
Bugfix Inserting with skipOnConflict on whole table yields incorrect sql. See [#63](https://github.com/alfateam/orange-orm/issues/63).  
__3.2.6__  
Hide metadata types from intellisense on insert().  
__3.2.5__  
Fix typescript signature for insert overload. See [#62](https://github.com/alfateam/orange-orm/issues/62).  
__3.2.4__  
Bugfix: array of filters. See [#56](https://github.com/alfateam/orange-orm/issues/56) and [#57](https://github.com/alfateam/orange-orm/issues/57).  
__3.2.3__  
Conflict resolution on insert. See [#42](https://github.com/alfateam/orange-orm/issues/42) and [Inserting rows](https://github.com/alfateam/orange-orm/tree/master#user-content-inserting-rows).  
__3.2.2__  
Bugfix for Sql Server: OFFSET was ignored. See [#46](https://github.com/alfateam/orange-orm/issues/49).  
__3.2.1__  
Bugfix for those using code generation: count had wrong signature.  
__3.2.0__  
Support for aggregate count() function.  
__3.1.47__  
Bugfix: Raw queries ran outside transaction.  See [#46](https://github.com/alfateam/orange-orm/issues/46).  
Documented logging.  
__3.1.46__  
Bugfix code generation, only related for those still using legacy / code generation.  
__3.1.45__  
Memoize pool when resolving through func.  See [#45](https://github.com/alfateam/orange-orm/issues/45).  
Improved ts types for and/or-operators: now accepting arrays of RawFilter.  
__3.1.44__  
Bugfix with globbing, only related for those still using legacy / code generation  
__3.1.43__  
Updated dependency [glob@^10.3.4](https://npmjs.org/package/glob).  
__3.1.42__  
Bugfixes: errors when inserting json and binary in postgres, mysql and sqlite.  
__3.1.41__  
Bugfix: false positive 403.  
__3.1.40__  
Documented raw sql queries and filters.  
__3.1.39__  
Small typos in README.  
__3.1.38__  
Unknown data type in mssql when .eq() on boolean column.  
__3.1.37__  
Documented in the browser.  
__3.1.36__  
Fixed typescript types in definition file.  
__3.1.35__  
Fix CI badge  
__3.1.34__  
Badges for npm, ci and coverage  
__3.1.33__  
Bugfix for all, any and none. It did not handle nested any properly    
__3.1.32__  
Updated typescript types for filtering on many relations  
__3.1.31__  
Documented updating rows in _Modern Typescript Documentation_.  
__3.1.30__  
Removed blockquotes in docs.  
__3.1.29__  
Small improvements in docs.  
__3.1.28__  
Started with _Modern Typescript Documentation_.  
__3.1.27__  
Types for express hosting.  
__3.1.26__  
Read dates directly from database without parsing the through js date.  
__3.1.25__  
Lazily invoke db connectors.    
__3.1.24__  
Expand() to deeply expand all properties on rows.  
__3.1.23__  
No need for code generation  
__3.1.22__  
Use local time instead of UTC on tedious     
__3.1.21__  
Metadata with concurrency and readonly   
__3.1.20__  
Bugfix patching ms sql date 
__3.1.19__  
Make db optional in RdbConfig  
__3.1.18__  
Bugfix patching without metadata 
__3.1.17__  
Another Buffer workaround in browser  
__3.1.16__  
Buffer workaround in browser        
__3.1.15__  
Fixed concurrency misspelling type generation      
__3.1.14__  
Bugfix patch in browser    
__3.1.13__  
Readonly and concurrency  
__3.1.12__  
Tedious: return first error when aggregate error    
__3.1.11__  
Do not set default port for mssql  
__3.1.10__  
Bugfix when parsing port number in connection string for tedious.  
__3.1.9__  
Improved typescript support for notNullable props on row.  
__3.1.8__  
Improved typescript definitions for notNull() and validate().  
__3.1.7__  
Chainable column.validate() and column.JSONSchema().  
column.notNull().  
__3.1.6__  
Tedious: return first error if AggregatError    
__3.1.5__  
Improved performance for ms sql  
__3.1.4__  
import type to satisfy Type-Only imports/exports  in compilers  
__3.1.3__  
Added eslint-disable no-explicit-any in generated typescript  
__3.1.2__  
Tedious as default driver for msSql.    
__3.1.1__  
Typescript as dev dependency  
__3.1.0__  
Date is mapped to ISO string. Any date input will map 'casted' to ISO string on save.  
__3.0.33__  
ts ignore.  
__3.0.32__  
More compact typescript generation.  
__3.0.31__  
Bugfix json patching.  
__3.0.30__  
Removed dependency rfc6902.  
__3.0.29__  
Overload in typescript for getById.  
__3.0.28__  
Removed dependency rdb-client.  
__3.0.27__  
Query without transaction did not release connection on error.  
__3.0.26__  
Improve typescript code generation.  
__3.0.25__  
Improve typescript code generation.  
__3.0.24__  
Bugfixed related to wathcing JSON column when value is null.  
__3.0.23__  
Still some bugfix related to: [Converting date to ISO sometimes gives incorrect milliseconds part](https://github.com/alfateam/orange-orm/issues/29).  
__3.0.22__  
Bugfix: [Converting date to ISO sometimes gives incorrect milliseconds part](https://github.com/alfateam/orange-orm/issues/29).  
__3.0.21__  
Fix typescript generation for Express.  
__3.0.20__  
Throw if empty connection string.
Lazy load dependency node-cls to improve performance and memory usage  
__3.0.19__  
Bugfix when patching many-relationship from rdb-client  
__3.0.17__  
Upgraded dependency uuid  
__3.0.13__  
Upgraded dependency uuid  
__3.0.12__  
Avoid page locking in ms sql in extreme concurrency situations when using patchTable  
__3.0.11__  
Null parameters are replaced with sql 'null' value. This is practical when calling stored procedures with raw sql.    
__3.0.10__  
PeerDependencies as optional with npm 7 and above - using peerDependenciesMeta.  
__3.0.9__  
Support for query without transaction.  
__3.0.8__  
Support for all, any and none filters.  
__3.0.7__  
Hosting in express with typescript support.  
__3.0.6__  
insertAndForget() for situations where you INSERT privileges, but no SELECT privileges.  
__3.0.5__  
Fixed typescript methods: insert-methods should be async and return Promise<..>  
__3.0.4__  
Support for offset  
__3.0.3__  
Exposed typescript methods for [rdb-client](https://npmjs.com/package/rdb-client): query, insert and bulk deletes.  
__3.0.2__  
Binary as base64.  
__3.0.1__  
Small fixes.  
__3.0.0__  
Support for Sybase SAP and MsSql.  
__2.6.28__  
Support for rdb in the browser. Docs will come later.  
__2.6.27__  
Bugfix: JSON patching could result in duplicate DTO when run in same transaction.  
__2.6.26__  
Bugfix: changing a dto on nested property would also change the jsonb column.  
Default value accepts function  
__2.6.25__  
Possible to indirectly update JSONB column by setting a nested property  
__2.6.24__  
Temporary lock with func as an alternative to transaction locks (pg only)  
__2.6.23__  
Bugfix when JSON patching nested relations.  
__2.6.22__  
Bugfix JSON patch.  
__2.6.21__  
Added JSON patch strategy 'skipOnConflict' to skip update if conflict.  
__2.6.20__  
Upgraded to pg@8.  
__2.6.19__  
Wrong location of module.  
__2.6.18__  
Using domains instead of async_hooks for continution local context because async_hooks is unstable and experimental.  
__2.6.17__  
More bugfixes with array patching.  
__2.6.16__  
Bugfix. Did not properly apply json patch with new arrays.  
__2.6.15__  
Downgraded to pg@7 because pg@8 messes up async hooks  
__2.6.14__  
Possible to send in types for custom parsing  
__2.6.13__  
Upgraded to pg@8.  
__2.6.12__  
Bugfix. Delete many relations in JSON patch did delete all.  
__2.6.11__  
Bugfix. Delete related row in JSON patch.  
__2.6.10__  
Bugfix. Did not apply patch properly on arrays inside json.  
__2.6.9__  
Bugfix. Inserts inside update hooks did not execute when last command in transaction.  
__2.6.8__  
Bugfix. Update hooks were sometimes incomplete.  
__2.6.7__  
Hooks on insert, update and delete.  
__2.6.6__  
Return status 204 instead of 200  when json patching.  
__2.6.5__  
Make this version the latest in npm.  
__2.6.4__  
Patching on row no longer modifies patch, but uses a clone instead.  
__2.6.3__  
Bugfix in JSON patching when null on object.  
__2.6.2__  
Bugfix in JSON patching with many relations.  
__2.6.1__  
Experimental JSON patching: patch returns dto of last operation.  
__2.6.0__  
Experimental JSON patching with metadata and single row patching.  
__2.5.1__  
Experimental JSON patching with concurrency strategy.  
__2.5.0__  
Experimental JSON patching and express adapter.  
__2.4.0__  
Supporting native bindings for postgres. The package [pg-native](https://www.npmjs.com/package/node-cls) must be installed as a peer dependency  
__2.3.0__  
Added column validation with JSON Schema or plain validator.  
__2.2.0__  
Throw meaningful error when getById gives no match.  
__2.1.1__  
Bugfix with insert and hasOne relation.  
__2.1.0__  
Pooling is disabled when there is no pool option object sent in. Previously, a pool with default size 10 was always created.  
__2.0.1__  
Ignoring tests when packing for npm  
__2.0.0__  
Domains are replaced by [node-cls](https://www.npmjs.com/package/node-cls) which is based upon [async_hooks](https://nodejs.org/api/async_hooks.html#async_hooks_async_hooks). Beware that async_hooks are still experimental. Requires node >= 8.  
__1.9.0__  
Throw meaningful error when getById gives no match.  
__1.8.1__  
Bugfix with insert and hasOne relation.  
__1.8.0__  
Pooling is disabled when there is no pool option object sent in. Previously, a pool with default size 10 was always created.  
__1.7.7__  
Commit/rollback are implicit if sending a callback to the transaction function. [See example](https://github.com/alfateam/orange-orm/blob/await/src/docs/docs.md#_connecttopostgres)  
The callback must return a promise or be an async function.  
__1.7.6__  
Order By now supports jsonb-fields.  
__1.7.5__  
GetManyDto bugfix: crashing on empty result.  
__1.7.4__  
GetManyDto strips nulls.  
__1.7.3__  
GetManyDto. For read-only scenario. A lot faster than getMany.  
__1.7.2__  
Upgraded to pg@7.4.3 and pg-query-stream@1.1.1    
__1.7.1__  
Support for schemas (postgres only).  
__1.7.0__  
sqlite3 is now a peer dependency. Add it to your own package.json if you intend to use it.  
__1.6.9__  
Bugfix: [one-to-many relation returns empty if strategy is included](https://github.com/alfateam/orange-orm/issues/22).  
__1.6.8__  
Bugfix: [one-to-many relation returns empty if insert/update is done earlier in transaction](https://github.com/alfateam/orange-orm/issues/21).  
__1.6.7__  
Bugfix in relations.  
__1.6.6__  
Bugfix.  
__1.6.5__  
Improved performance on relations.  
__1.6.4__  
Bugfix.  
__1.6.3__  
Bugfix: potential incorrect timeZoneOffset when serializing date to JSON. Got timeZoneOffset from now() instead of on actual date.  
__1.6.2__  
Removed es6 syntax to ensure backwards compatability.  
Fixed global var leak.  
__1.6.1__  
Now supporting sqlite.  
__1.6.0__  
Bugfix: potential ambigous column error when using limit and relating to other tables.  
__1.5.9__  
Bugfix: using multipleStatements in mySql could sometimes cause an error when updates are run right before a select.  
Improved performance on limit when relating to other tables.  
Using uuid instead of node-uuid  
Updated all dependencies but generic-pool to latest. (Generic-pool has some breaking changes in latest. I will update it in next release.)  
__1.5.8__  
Cleanup line breaks in documentation.  
__1.5.7__  
Bugfix: getById.exclusive and tryGetById.exclusive did not lock if row was cached.  
Improved performance on tryGetFirst.  
__1.5.6__  
Raw sql filters can accept sql both as string and as function.  E.g. var filter = {sql: function() {return 'foo > 1';}}.  
__1.5.5__  
Optional locks for getMany, tryGetFirst and tryGetById. Instead of calling getMany(params) just call getMany.exclusive(params). Same syntax goes for tryGetFirst and tryGetById. This will result in  SELECT FOR UPDATE.  
Bugfix: bulk deletes now accepts raw sql filters too.  
__1.5.4__  
Transaction locks. Postgres only.  
__1.5.3__  
Upgraded to pg 6.0.3  
__1.5.2__  
Improved performance and reduced memory footprint.  
__1.5.1__  
Documented JSON column type. [Bug fix: Insert and foreign key violation](https://github.com/alfateam/orange-orm/issues/19).  
__1.5.0__  
JSON column type. Postgres json type does not support rdb filters.  
__1.4.1__  
[Empty filter would sometimes cause invalid filter.](https://github.com/alfateam/orange-orm/issues/18)  
__1.4.0__  
Raw SQL query.  
__1.3.0__  
getMany() now supports limit and orderBy - same syntax as in streaming.  
__1.2.3__  
Bugfix: [iEqual gave incorrect sql when parameterized.](https://github.com/alfateam/orange-orm/issues/17)  
__1.2.2__  
Exlusive no longer returns a clone of table. It has changes current table to exclusive locking.  
__1.2.1__  
Bugfix: Exclusive row locks  
__1.2.0__  
Exclusive row locks  
__1.1.0__  
Now supporting streaming.  Requires postgres or MySQL >=5.7.7  
__1.0.8__  
README fixup.  
__1.0.7__  
Better performance on insert and update.  
__1.0.6__  
Bugfix: Transaction domain should not forward rdb singleton from old domain.  
__1.0.5__  
Documentation cleanup.  
__1.0.4__  
[orderBy](https://github.com/alfateam/orange-orm/blob/master/src/docs/docs.md#_todtowithorderby) in toDto().  
__1.0.3__  
toDto() using next tick on every thousandth row to avoid maximum call stack size exceeded.  
__1.0.2__  
Reduced number of simultaneous promises in order to avoid maximum call stack size exceeded.  
__1.0.1__  
Bugfix: Incorrect insert/updates on timestamp without timezone. The time was converted utc instead of stripping the timezone.  
__1.0.0__  
Transaction domain forwards properties from old domain.  
Semantic versioning from now on.  
__0.5.1__  
Improved performance  
__0.5.0__  
[Logging](https://github.com/alfateam/orange-orm-demo/blob/master/logging.js): rdb.log(someFunc) logs sql and parameters.  
[Raw sql filters.](https://github.com/alfateam/orange-orm-demo/blob/master/filtering/rawSqlFilter.js)  
__0.4.9__  
New method: tryGetById.  
New filter: iEqual, postgres only.  
Bugfix: rows.toJSON() without strategy did not include any children.  
__0.4.8__  
Explicit pooling with size and end().  
Bugfix: mySql did not release client to pool.  
__0.4.7__  
Upgraded to pg 4.3.0  
Upgraded to mysql 2.5.5  
__0.4.6__  
Upgraded pg 4.2.0.  
__0.4.5__  
Oops. Forgot to use pg.js instead of pg.  
__0.4.4__  
Upgraded all dependencies to latest. Using pg.js instead of pg.  
__0.4.3__  
[Can ignore columns when serializing to dto](https://github.com/alfateam/orange-orm-demo/blob/master/serializable.js).  
__0.4.2__  
Bugfix: [update on a row crashes when a delete occurs earlier in same transaction](https://github.com/alfateam/orange-orm/issues/12).  
__0.4.1__  
Bugfix: more global leaks.  
__0.4.0__  
Bugfix: global leak.  
__0.3.9__  
Bugfix: eager loading joins/hasOne with non unique column names was not handled correctly.  
__0.3.8__  
Supports mySql.  
Bulk deletes.  
__0.3.7__  
Bugfix: eager loading manyRelation on a join/hasOne returned empty array #11  
__0.3.6__  
Fixed sql injection vulnerability.  
__0.3.5__  
Built-in fetching strategies for lazy loading. Works best in readonly scenarios.  
__0.3.4__  
Docs and examples split moved to separate file.  
__0.3.3__  
Fixed documentation layout again.  
__0.3.2__  
Fixed documentation layout.  
__0.3.1__  
Case insensitive filters: iStartsWith, iEndsWith and iContains.  
__0.3.0__  
Fix broken links in docs.  
__0.2.9__  
Support for row.delete().  
Rollback only throws when error is present.  
__0.2.8__  
Guid accepts uppercase letters.  
Bugfix: null inserts on guid columns yielded wrong sql.  
__0.2.7__  
New method, toDto(), converts row to data transfer object.  
Bugfix: toJSON returned incorrect string on hasMany relations.  
__0.2.6__  
Fixed incorrect links in README.  
__0.2.5__  
Bugfix: caching on composite keys could give a crash #7. 
Improved sql compression on insert/update.  
__0.2.4__  
Bugfix: getMany with many-strategy and shallowFilter yields incorrect query #6.  
__0.2.3__  
Reformatted documentation. No code changes.  
