<!-- Bleau recovery release note: 2026-10-24 -->

`5.6.0-beta-16` adds opt-in [OPFS background suspension](docs/sqlite-background-lifecycle.md), which
closes idle SAH-pool connections while hidden and reopens them on demand. It is
disabled by default. This is a preventive option; it does not repair stuck locks.

The isolated `5.6.0-beta-12` release is based on the published beta-11 package
plus two fixes: lazy database providers use the resolved local owner for schema
readiness, and Safari `TypeError: Load failed` retains incremental-sync recovery.
Schema validation, cross-context locks and pending writes remain enforced. This
release does not add worker restart-on-resume behavior or establish the cause of
an observed iOS worker stall. Other pending working-tree changes are not part of
this isolated release. Source regression tests cover local readiness without the
external worker and network recovery preserving offline writes.

codex resume 019f4c45-7ef1-7160-9040-394522ae7c07

<div align="center">
<img src="./docs/orange.svg" alt="Orange ORM Logo" width="250"/>
</div>

The ultimate Object Relational Mapper for Node.js, Bun and Deno, offering seamless integration with a variety of popular databases. Orange ORM supports both TypeScript and JavaScript, including both CommonJS and ECMAScript.

[![npm version](https://img.shields.io/npm/v/orange-orm.svg?style=flat-square)](https://www.npmjs.org/package/orange-orm)
[![Build status](https://github.com/alfateam/orange-orm/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/alfateam/orange-orm/actions)
[![Coverage Badge](https://img.shields.io/endpoint?url=https://gist.githubusercontent.com/lroal/1a69422f03da7f8155cf94fe66022452/raw/rdb__heads_master.json)](https://github.com/alfateam/orange-orm/actions)
[![Github](https://img.shields.io/endpoint?url=https://gist.githubusercontent.com/lroal/1ccb2b79abbe0258d636e9b5e4630a1a/raw/rdb__heads_master.json)](https://github.com/alfateam/orange-orm)
[![GitHub Discussions](https://img.shields.io/github/discussions/alfateam/orange-orm)](https://github.com/alfateam/orange-orm/discussions)
[![Discord](https://badgen.net/discord/online-members/QjuEgvQXzd?icon=discord&label=Discord)](https://discord.gg/QjuEgvQXzd)
[![YouTube tutorial](https://img.shields.io/badge/YouTube-Watch%20tutorial-FF0000?logo=youtube&logoColor=white)](https://youtu.be/1IwwjPr2lMs)

## Key Features

- **Rich Querying Model**: Orange provides a powerful and intuitive querying model, making it easy to retrieve, filter, and manipulate data from your databases.
- **Active Record**: With a concise and expressive syntax, Orange enables you to interact with your database using the [*Active Record Pattern*](https://en.wikipedia.org/wiki/Active_record_pattern).
- **No Code Generation Required**: Enjoy full IntelliSense, even in table mappings, without the need for cumbersome code generation.
- **TypeScript and JavaScript Support**: Orange fully supports both TypeScript and JavaScript, allowing you to leverage the benefits of static typing and modern ECMAScript features.
- **Works in the Browser**: You can securely use Orange in the browser by utilizing the Express.js or Hono plugin, which serves to safeguard sensitive database credentials from exposure at the client level and protect against SQL injection. This method mirrors a traditional REST API, augmented with advanced TypeScript tooling for enhanced functionality.

## Supported Databases and Runtimes
|               | Node | Deno | Bun |Cloudflare | Web |
| ------------- | :-----: | :-----: | :-----: | :-----: | :-----: |
| Postgres      | ✅ | ✅ | ✅ | ✅|
| PGlite      | ✅ | ✅ | ✅ | ✅ | ✅
| MS SQL        | ✅ |  | ✅ | |
| MySQL         | ✅ | ✅ | ✅ ||
| MariaDB       | ✅ | ✅ | ✅ ||
| Oracle        | ✅ | ✅ | ✅ | |
| SAP ASE       | ✅ |  |  | |
| SQLite        | ✅ | ✅ | ✅ | |
| Cloudflare D1 |  |  |  | ✅|

## Sponsorship ❤️
Orange ORM is free and open source, maintained in my spare time.
If Orange saves you or your company time, sponsorship helps fund ongoing development, bug fixes, documentation, and long-term maintenance.
👉 [Sponsor Orange ORM on GitHub](https://github.com/sponsors/lroal)

## MCP (Model Context Protocol)
Orange ORM is available as an MCP resource on Context7. Use it with AI-powered tools like GitHub Copilot, Cursor, or Claude to get up-to-date documentation and code examples directly in your IDE.
👉 [https://context7.com/alfateam/orange-orm](https://context7.com/alfateam/orange-orm)

## Installation

```bash
npm install orange-orm
```

For browser SQLite with `sqliteOPFS`, also install its optional peer dependency:

```bash
npm install @sqlite.org/sqlite-wasm
```

## Example
Watch the [tutorial video on YouTube](https://youtu.be/1IwwjPr2lMs)

![Relations diagram](./docs/diagram.svg)

<sub>📄 map.ts</sub>
```ts
import orange from 'orange-orm';

const map = orange.map(x => ({
  customer: x.table('customer').map(({ column }) => ({
    id: column('id').numeric().primary().notNullExceptInsert(),
    name: column('name').string(),
    balance: column('balance').numeric(),
    isActive: column('isActive').boolean(),
  })),

  order: x.table('_order').map(({ column }) => ({
    id: column('id').numeric().primary().notNullExceptInsert(),
    orderDate: column('orderDate').date().notNull(),
    customerId: column('customerId').numeric().notNullExceptInsert(),
  })),

  orderLine: x.table('orderLine').map(({ column }) => ({
    id: column('id').numeric().primary(),
    orderId: column('orderId').numeric(),
    product: column('product').string(),
    amount: column('amount').numeric(),
  })),

  package: x.table('package').map(({ column }) => ({
    id: column('packageId').numeric().primary().notNullExceptInsert(),
    lineId: column('lineId').numeric().notNullExceptInsert(),
    sscc: column('sscc').string() //the barcode
  })),

  deliveryAddress: x.table('deliveryAddress').map(({ column }) => ({
    id: column('id').numeric().primary(),
    orderId: column('orderId').numeric(),
    name: column('name').string(),
    street: column('street').string(),
    postalCode: column('postalCode').string(),
    postalPlace: column('postalPlace').string(),
    countryCode: column('countryCode').string().enum(['NO', 'SE', 'DK', 'FI', 'IS', 'DE', 'FR', 'NL', 'ES', 'IT']),
  }))

})).map(x => ({
  orderLine: x.orderLine.map(({ hasMany }) => ({
    packages: hasMany(x.package).by('lineId')
  })),
  order: x.order.map(v => ({
    customer: v.references(x.customer).by('customerId'),
    lines: v.hasMany(x.orderLine).by('orderId'),
    deliveryAddress: v.hasOne(x.deliveryAddress).by('orderId'),
  }))
}));

export default map;
```
<sub>📄 update.ts</sub>

```ts
import map from './map';
const db = map.sqlite('demo.db');

updateRow();

async function updateRow() {
  const order = await db.order.getById(2, {
    lines: true
  });
  order.lines.push({
    product: 'broomstick',
    amount: 300
  });

  await order.saveChanges();
}

```
<sub>📄 filter.ts</sub>

```ts
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const orders = await db.order.getMany({
    where: x => x.lines.any(line => line.product.contains('broomstick'))
      .and(x.customer.name.startsWith('Harry')),
    lines: {
      packages: true
    },
    deliveryAddress: true,
    customer: true
  });
}

```

## API

<details id="table-mapping"><summary><strong>Mapping tables</strong></summary>
<p>To define a mapping, you employ the <strong><i>map()</i></strong> method, linking your tables and columns to corresponding object properties. You provide a callback function that engages with a parameter representing a database table.

Each column within your database table is designated by using the <strong><i>column()</i></strong> method, in which you specify its name. This action generates a reference to a column object that enables you to articulate further column properties like its data type or if it serves as a primary key.

Relationships between tables can also be outlined. By using methods like <strong><i>hasOne</i></strong>, <strong><i>hasMany</i></strong>, and <strong><i>references</i></strong>, you can establish connections that reflect the relationships in your data schema. In the example below, an 'order' is linked to a 'customer' reference, a 'deliveryAddress', and multiple 'lines'. The hasMany and hasOne relations represents ownership - the tables 'deliveryAddress' and 'orderLine' are owned by the 'order' table, and therefore, they contain the 'orderId' column referring to their parent table, which is 'order'. The similar relationship exists between orderLine and package - hence the packages are owned by the orderLine. Conversely, the customer table is independent and can exist without any knowledge of the 'order' table. Therefore we say that the order table <i>references</i> the customer table - necessitating the existence of a 'customerId' column in the 'order' table.</p>

<sub>📄 map.ts</sub>

```ts
import orange from 'orange-orm';

const map = orange.map(x => ({
  customer: x.table('customer').map(({ column }) => ({
    id: column('id').numeric().primary().notNullExceptInsert(),
    name: column('name').string(),
    balance: column('balance').numeric(),
    isActive: column('isActive').boolean(),
  })),

  order: x.table('_order').map(({ column }) => ({
    id: column('id').numeric().primary().notNullExceptInsert(),
    orderDate: column('orderDate').date().notNull(),
    customerId: column('customerId').numeric().notNullExceptInsert(),
  })),

  orderLine: x.table('orderLine').map(({ column }) => ({
    id: column('id').numeric().primary(),
    orderId: column('orderId').numeric(),
    product: column('product').string(),
  })),

  package: x.table('package').map(({ column }) => ({
    id: column('packageId').numeric().primary().notNullExceptInsert(),
    lineId: column('lineId').numeric().notNullExceptInsert(),
    sscc: column('sscc').string() //the barcode
  })),

  deliveryAddress: x.table('deliveryAddress').map(({ column }) => ({
    id: column('id').numeric().primary(),
    orderId: column('orderId').numeric(),
    name: column('name').string(),
    street: column('street').string(),
    postalCode: column('postalCode').string(),
    postalPlace: column('postalPlace').string(),
    countryCode: column('countryCode').string().enum(['NO', 'SE', 'DK', 'FI', 'IS', 'DE', 'FR', 'NL', 'ES', 'IT']),
  }))

})).map(x => ({
  orderLine: x.orderLine.map(({ hasMany }) => ({
    packages: hasMany(x.package).by('lineId')
  })),
  order: x.order.map(({ hasOne, hasMany, references }) => ({
    customer: references(x.customer).by('customerId'),
    deliveryAddress: hasOne(x.deliveryAddress).by('orderId'),
    lines: hasMany(x.orderLine).by('orderId')
  }))
}));

export default map;
```
The init.ts script resets our SQLite database. It's worth noting that SQLite databases are represented as single files, which makes them wonderfully straightforward to manage.

At the start of the script, we import our database mapping from the map.ts file. This gives us access to the db object, which we'll use to interact with our SQLite database.

Then, we define a SQL string. This string outlines the structure of our SQLite database. It first specifies to drop existing tables named 'deliveryAddress', 'package', 'orderLine', '_order', and 'customer' if they exist. This ensures we have a clean slate. Then, it dictates how to create these tables anew with the necessary columns and constraints.

Because of a peculiarity in SQLite, which only allows one statement execution at a time, we split this SQL string into separate statements. We do this using the split() method, which breaks up the string at every semicolon.

<sub>📄 init.ts</sub>

```ts
import map from './map';
const db = map.sqlite('demo.db');

const sql = `DROP TABLE IF EXISTS deliveryAddress;
DROP TABLE IF EXISTS package;
DROP TABLE IF EXISTS orderLine;
DROP TABLE IF EXISTS _order;
DROP TABLE IF EXISTS customer;

CREATE TABLE customer (
    id INTEGER PRIMARY KEY,
    name TEXT,
    balance NUMERIC,
    isActive INTEGER
);

CREATE TABLE _order (
    id INTEGER PRIMARY KEY,
    orderDate TEXT,
    customerId INTEGER REFERENCES customer
);

CREATE TABLE orderLine (
    id INTEGER PRIMARY KEY,
    orderId INTEGER REFERENCES _order,
    product TEXT,
    amount NUMERIC(10,2)
);

CREATE TABLE package (
    packageId INTEGER PRIMARY KEY,
    lineId INTEGER REFERENCES orderLine,
    sscc TEXT
);

CREATE TABLE deliveryAddress (
    id INTEGER PRIMARY KEY,
    orderId INTEGER REFERENCES _order,
    name TEXT,
    street TEXT,
    postalCode TEXT,
    postalPlace TEXT,
    countryCode TEXT
)
`;


async function init() {
  const statements = sql.split(';');
  for (let i = 0; i < statements.length; i++) {
    await db.query(statements[i]);
  }
}
export default init;
```
In SQLite, columns with the INTEGER PRIMARY KEY attribute are designed to autoincrement by default. This means that each time a new record is inserted into the table, SQLite automatically produces a numeric key for the id column that is one greater than the largest existing key. This mechanism is particularly handy when you want to create unique identifiers for your table rows without manually entering each id.
</details>

<details><summary><strong>Connecting</strong></summary>

__SQLite__
When running **Node.js 21 and earlier**, you need to install the `sqlite3` dependency.
When running Node.js 22 and later, Bun, or Deno,  you don't need it as it is built-in.
```bash
npm install sqlite3
```

```javascript
import map from './map';
const db = map.sqlite('demo.db');
// … use the database …

// IMPORTANT for serverless functions:
await db.close();           // closes the client connection
```
__With connection pool__
```bash
npm install sqlite3
```
```javascript
import map from './map';
const db = map.sqlite('demo.db', { size: 10 });
// … use the pool …

// IMPORTANT for serverless functions:
await pool.close();         // closes all pooled connections
```
__Why close ?__
In serverless environments (e.g. AWS Lambda, Vercel, Cloudflare Workers) execution contexts are frequently frozen and resumed. Explicitly closing the client or pool ensures that file handles are released promptly and prevents “database locked” errors between invocations.

__Columns excluded from sync uploads__

Use `.sync({ push: false })` on a mapped column to keep it locally writable
while excluding it from sync uploads:

```ts
commentCount: column('comment_count').numeric().sync({ push: false })
```

`push` defaults to `true`. Pull always includes the column: a received server
value overwrites the local value, including while other changes to the row are
pending. Ordinary database writes are unaffected. This option does not compute
values or install aggregate triggers; maintain values in application code or
in database triggers separately.

Changes only to excluded columns do not enqueue an upload. Mixed updates and
nested inserts omit these columns from the outgoing patch, including old values.
Local replay retains excluded values for pending inserts, so required local
columns survive replica rebuilds; this replay data is never uploaded. Server
sync handlers also omit excluded columns from incoming patches. Configure the
same policy on client and server. This is a sync policy, not access control for
ordinary HTTP/database operations or custom sync commands.

The server must supply an omitted insert value (for example through a database
default or trigger). Use `.notNullExceptInsert()` where the ORM should allow
omitting a required server-generated value. Primary keys cannot disable push.
Changing this policy does not require resetting the local SQLite schema.

__SQLite sync lifecycle and account switching__

Each local replica belongs to one backend and one authenticated identity. Give
anonymous use and every account distinct, stable database filenames. On an
account's first use, create an empty database and let Orange bootstrap with that
account's credentials. Do not copy another account's database or checkpoint:
newly visible rows can predate the old checkpoint without producing new changes.
Later logins can reopen that account's files and resume its own pending writes.
Permission changes for the same account also need an application resnapshot policy.

The application owns authentication and selects the database. Orange owns the
sync queues, cancellation, workers, subscriptions and storage cleanup:

```ts
// Block new application work for the previous session before closing it.
await previousDatabase.close();

const database = map.sqliteOPFS(accountDatabaseName, {
  sync: { url: syncUrl, auto: false }
});
database.syncClient.interceptors.request.use(config => ({
  ...config,
  headers: { ...config.headers, Authorization: `Bearer ${session.token()}` }
}));
await database.syncClient.start();
```

`session` must remain bound to this account, including token refresh. An old
instance must never read credentials from a global mutable "current user".
Local separation does not replace server-side read and write authorization.

From `5.6.0-beta-6`, a sync key whose row is absent from a successfully completed
row read removes the previous local copy. This covers deleted rows, rows hidden
by RLS, and rows outside a `baseFilter` selection. `baseFilter` controls the selected
data set; enforce authorization separately. Row-response batch metadata identifies
the processed prefix, so holes within it become incoming deletions without another
request. Keys beyond a truncated response are fetched later; legacy partial replies
without batch metadata retain retries. HTTP/network errors and invalid row-response
envelopes do not imply deletion. Withdrawals use ordinary incoming-delete journal,
stable-base and outbox handling and do not enqueue a deletion for the server.

The server must announce a change key for each affected row. If visibility depends
on a parent row, also announce affected children when that parent changes. Changes
to access rules or selection criteria without row change keys require a separate
refresh. Each replica remains bound to its authenticated account.

After the initial sync, synchronize one row and its complete selected relations:

```ts
await database.problem.syncById(problemId, { comments: true });
// Composite keys use the same argument order as getById:
await database.entry.syncById(accountId, entryId, { children: true });
```

`syncById` is available on tables of a database configured with sync. It accepts
mapped relations recursively and always fetches every mapped scalar column;
column selections and `orderBy` are ignored. `where`, `limit`, and `offset` are
rejected at every level. Selected tables must belong to the configured sync set
and be exposed by the server. This operation does not advance the ordinary sync
checkpoint or change which tables participate in initial sync.

The server reads the entire selected graph in one consistent transaction, applying
RLS and each table's `baseFilter`. Missing cached keys are checked again by primary
key: a row moved to another parent is updated, while a deleted or no-longer-visible
row is removed locally. Shared references are also checked before removal. A failed
or incomplete response never authorizes cleanup. Local application is atomic;
missing foreign-key dependencies reject the operation rather than applying a
partial graph. Include required references in the strategy when they are not
already cached.

Pending writes are pushed first. If new local writes arrive during the request,
the result reports `deferred: 'pending-writes'`; retry to complete the refresh.
Otherwise the result contains `applied` and `tables`. Normal sync events, worker
transport, and replica swapping also apply to these requests.

The result and `sync` event may include `scope: { kind: 'row', table, pk, tables }`.
This identifies local changes confined to the requested root and its owned
relations, allowing applications to re-query that root using their current
filters instead of invalidating a whole catalogue. `pk` is an array, including
for single-column keys. Missing scope means unknown/broad changes: retain your
full-refresh fallback. Scope is omitted for shared-reference strategies, rows
moving between roots, preceding accepted pushes, and deferred application.
Applications must account for reverse/shared dependencies in their own model.
Scope does not mean the root still exists or still matches an application filter;
an empty re-query must remove its old presentation entry. `changed: false` still
means no refresh is needed. Worker events preserve the same scope.

From `5.6.0-beta-7`, two public maintenance functions keep application code
independent of Orange's storage layout and PostgreSQL trigger names:

```ts
// PostgreSQL/PGlite: check every table in this connected mapping, without writes.
await orange.assertSyncReady(serverDb);

// Browser: close every instance using this replica before deleting its files.
await localDb.close();
await orange.deleteSqliteOPFS('account.sqlite3', {
  vfs: 'opfs-sahpool',
  sync: true
});
```

`assertSyncReady()` checks readable log-table columns and enabled INSERT/UPDATE/
DELETE tracking for every mapped primary-key table, including under a SELECT-only
runtime role. Pass `{ changeTable, appliedMutationsTable }` if configured during
setup. It does not install tracking, test authorization policies or perform a
round trip; install tracking with `orange-orm sync:setup` during deployment.

`deleteSqliteOPFS()` requires the original `vfs`; `sync: true` includes both data
replicas and the delta store. For custom SAH pools, pass the original `opfsSahPool`
configuration and use a pool dedicated to that database: its entire directory is
removed. `opfs-wl` removes database and journal files. Missing files are accepted,
so interrupted cleanup can be retried after restart without opening the database.
Storage/locking errors reject; unrelated databases and application media caches
are retained. This deletes local data including unsent changes, never server rows.
Close all users of the files first; this API does not close other tabs for you.
No OPFS access occurs at module import time.

- `await syncClient.stop()` pauses sync, cancels active and queued sync requests,
  and drains storage/rollback work before resolving. Timers and reconnect listeners
  stop. No sync events are delivered while paused. Outbox rows and checkpoints
  remain on disk, and event subscriptions remain registered for a later `start()`.
- From `5.6.0-beta-8`, successful `sync` events include `changed` when Orange can
  tell whether the visible local replica changed. `false` means consumers may
  skip a data reload; an absent value should retain the normal refresh behavior. Manual `sync()`
  also returns its pull result.
- After `stop()`, manual `sync()` calls reject with `code: 'ORANGE_SYNC_ABORT'`
  until `start()` resumes the instance. A new instance still supports manual sync
  with `auto: false`. Explicit schema setup/reset and local reads/writes remain
  available while paused; calls during the stop transition are rejected.
- `await db.close()` permanently closes sync and storage. It drains sync work,
  clears subscriptions and transient operation memory, closes manifest channels,
  and waits for worker shutdown acknowledgement before terminating workers.
  Repeated close calls share completion. New operations on the closed instance
  reject; use a new instance when reopening the same files. Await close and handle
  a close failure before activating another account.
- `syncClient.close()` disposes the sync client; prefer `db.close()` when switching
  accounts so the underlying storage closes as well. `on()` returns an unsubscribe
  function. No explicit worker/event cleanup is needed in the application.

For an incompatible local mapping, use the safe schema recovery API (basic
drain/reset available from `5.6.0-beta-5`). The recovery fence, state API and
`synchronize` option described here are **unreleased local changes on beta-14**:

```ts
const result = await database.syncClient.recoverLocalSchema({
  discardConflicts: true, // explicit policy: discard only atomic mutations rejected with HTTP 409
  timeoutMs: 15000,
  synchronize: true // keep the recovery fence through the first download
});
// Report result.discarded to the user, then resume automatic sync.
await database.syncClient.start();
```

This drains persisted old-schema payloads under the write gate before resetting.
Acknowledgements and optional 409 rejections are saved after each request; retries
reuse the original client/mutation IDs. A 409 cannot discard unrelated mutations.
Other HTTP errors, network failure, cancellation, malformed entries and missing
acknowledgements retain pending writes and reject recovery. Correct the cause and
retry explicitly; do not repeatedly reset in an error handler. Each call processes
at most 1,000 pending mutations; a bounded-pass error permits another call to
continue from saved progress. `discarded` includes retained terminal failed entries
from earlier attempts. `resetLocal()` is still an explicitly destructive API.
Recovery is available on single/dual replicas and across worker RPC; only the active
dual replica's queue is authoritative. Authentication and deciding when to offer
login/retry are application responsibilities.

Recovery owns an in-memory fence per open sync client, including worker clients.
Once a sync entry point detects an incompatible schema or recovery starts, ordinary `start()`, `sync()`, row sync and
`ensureLocalSchema()` reject with `ORANGE_SYNC_SCHEMA_RECOVERY_BLOCKED` until an
explicit `recoverLocalSchema()` or `resetLocal()` succeeds. The error's `cause`
retains the recovery failure. Automatic scheduling is stopped; call `start()`
after successful recovery to resume it. Local reads remain available where the
stored schema allows them. Ordinary network/auth failures outside recovery do
not establish this fence.

Use `getSchemaRecoveryState()` or `on('schema-recovery', listener)` for
`{ revision, recovering, blocked, resetCount, discarded, error }`. Subscriptions
asynchronously replay current state and continue while stopped; `close()` removes
them. `resetCount` changes when a local reset actually completes, even if the
following download fails. Applications can invalidate view caches on that change.
State is scoped to this open database and is not persisted across reloads.
Detecting a mismatch establishes the fence without starting a reset or network
recovery; the application must opt in and can defer that decision until login.

With `synchronize: true`, recovery includes the first download. An explicit retry
after a completed schema reset retries the download without resetting again.
A persistent mismatch then reports `ORANGE_SYNC_SCHEMA_RECOVERY_FAILED`. A
concurrent recovery/reset rejects with `ORANGE_SYNC_RECOVERY_BUSY`; destructive
and non-destructive requests are never silently merged. A completed full schema
reset is performed at most once per open database by `recoverLocalSchema()`;
explicit `resetLocal()` remains repeatable and destructive. A targeted
`resetLocal({ tables })` does not count as a full schema recovery.

Schema mismatch errors include `code: 'ORANGE_SYNC_SCHEMA_MISMATCH'`. Nullable
column additions are structural changes too. A changed table set also checks
previous overlapping table definitions; adding a table cannot hide a column change.

Checkpoints (`orange_sync_state`), outgoing mutations (`orange_sync_outbox`),
pull journals and dual-replica metadata are persisted in the database files.
SQLite OPFS derives its second replica and delta files from the database identity.
The localStorage fallback contains only database-scoped cross-tab lock leases,
not checkpoints or user rows. Transient operation memory is scoped to the client
instance, including when mutation IDs are identical across instances.

Closing cannot recall requests already processed by a server or cancel application
callbacks that an earlier event started. The application still owns those callbacks,
its own storage/downloads, and coordinating logout across other tabs. Unrelated
database instances and their listeners continue normally.

The focused real-browser check uses Chromium, real OPFS and managed sync workers:
`npm run build`, then `node tests/browser/accounts.mjs`. It requires Playwright
(with Chromium installed) and esbuild; pass a project directory as the optional
argument to use tools already installed there. It checks both OPFS VFS variants
with fresh browser contexts and server rows, A → B → A, old private rows, preserved
checkpoints/outboxes, late events and worker shutdown.

__SQLite user-defined functions__
You can register custom SQLite functions using `db.function(name, fn)`.
For full behavior, runtime caveats, and examples, see [SQLite user-defined functions](#sqlite-user-defined-functions).

__From the browser__
You can securely use Orange from the browser by utilizing the Express plugin, which serves to safeguard sensitive database credentials from exposure at the client level. This technique bypasses the need to transmit raw SQL queries directly from the client to the server. Instead, it logs method calls initiated by the client, which are later replayed and authenticated on the server. This not only reinforces security by preventing the disclosure of raw SQL queries on the client side but also facilitates a smoother operation. Essentially, this method mirrors a traditional REST API, augmented with advanced TypeScript tooling for enhanced functionality. You can read more about it in the section called [In the browser](#user-content-in-the-browser)
<sub>📄 server.ts</sub>
```ts
import map from './map';
import { json } from 'body-parser';
import express from 'express';
import cors from 'cors';

const db = map.sqlite('demo.db');

express().disable('x-powered-by')
  .use(json({ limit: '100mb' }))
  .use(cors())
  //for demonstrational purposes, authentication middleware is not shown here.
  .use('/orange', db.express())
  .listen(3000, () => console.log('Example app listening on port 3000!'));
```

<sub>📄 browser.ts</sub>
```ts
import map from './map';

const db = map.http('http://localhost:3000/orange');
```

__MySQL__
```bash
$ npm install mysql2
```
```javascript
import map from './map';
const db = map.mysql('mysql://test:test@mysql/test');
```

__MariaDB__
```bash
$ npm install mysql2
```
```javascript
import map from './map';
const db = map.mariadb('mariadb://test:test@mariadb/test');
```


__MS SQL__
```bash
npm install tedious
```
```javascript
import map from './map';
const db = map.mssql({
          server: 'mssql',
          options: {
            encrypt: false,
            database: 'test'
          },
          authentication: {
            type: 'default',
            options: {
              userName: 'sa',
              password: 'P@assword123',
            }
          }
        });
```

__PostgreSQL__
With Bun, you don't need to install the `pg` package as PostgreSQL support is built-in.
```bash
npm install pg
```
```javascript
import map from './map';
const db = map.postgres('postgres://postgres:postgres@postgres/postgres');
```
With schema
```javascript
import map from './map';
const db = map.postgres('postgres://postgres:postgres@postgres/postgres?search_path=custom');
```
__PGlite__
```bash
npm install @electric-sql/pglite
```
In this example we use the in-memory Postgres.
Read more about [PGLite connection configs](https://pglite.dev/docs/).
```javascript
import map from './map';
const db = map.pglite( /* config? : PGliteOptions */);
```
__Cloudflare D1__
<sub>📄 wrangler.toml</sub>
```toml
name = "d1-tutorial"
main = "src/index.ts"
compatibility_date = "2025-02-04"

# Bind a D1 database. D1 is Cloudflare’s native serverless SQL database.
# Docs: https://developers.cloudflare.com/workers/wrangler/configuration/#d1-databases
[[d1_databases]]
binding = "DB"
database_name = "<your-name-for-the-database>"
database_id = "<your-guid-for-the-database>"
```

<sub>📄 src/index.ts</sub>
```ts
import map from './map';

export interface Env {
  // Must match the binding name in wrangler.toml
  DB: D1Database;
}

export default {
  async fetch(request, env): Promise<Response> {
    const db = map.d1(env.DB);
    const customers = await db.customer.getMany();
    return Response.json(customers);
  },
} satisfies ExportedHandler<Env>;
```
__Oracle__
```bash
npm install oracledb
```
```javascript
import map from './map';
const db = map.oracle({
  user: 'sys',
  password: 'P@assword123',
  connectString: 'oracle/XE',
  privilege: 2
});
```
__SAP Adaptive Server__
Even though msnodesqlv8 was developed for MS SQL, it also works for SAP ASE as it is ODBC compliant.
```bash
npm install msnodesqlv8
```
```javascript
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import map from './map';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
//download odbc driver from sap web pages
const db = map.sap(`Driver=${__dirname}/libsybdrvodb.so;SERVER=sapase;Port=5000;UID=sa;PWD=sybase;DATABASE=test`);

```

</details>

<details id="inserting-rows"><summary><strong>Inserting rows</strong></summary>

<p>In the code below, we initially import the table-mapping feature "map.ts" and the setup script "init.ts", both of which were defined in the preceding step. The setup script executes a raw query that creates the necessary tables. Subsequently, we insert two customers, named "George" and "Harry", into the customer table, and this is achieved through calling "db.customer.insert".

Next, we insert an array of two orders in the order table. Each order contains an orderDate, customer information, deliveryAddress, and lines for the order items. We use the customer constants "george" and "harry" from previous inserts. Observe that we don't pass in any primary keys. This is because all tables here have autoincremental keys. The second argument to "db.order.insert" specifies a fetching strategy. This fetching strategy plays a critical role in determining the depth of the data retrieved from the database after insertion. The fetching strategy specifies which associated data should be retrieved and included in the resulting orders object. In this case, the fetching strategy instructs the database to retrieve the customer, deliveryAddress, and lines for each order.

Without a fetching strategy, "db.order.insert" would only return the root level of each order. In that case you would only get the id, orderDate, and customerId for each order.</p>

```javascript
import map from './map';
const db = map.sqlite('demo.db');
import init from './init';

insertRows();

async function insertRows() {
  await init();

  const george = await db.customer.insert({
    name: 'George',
    balance: 177,
    isActive: true
  });

  const harry = await db.customer.insert({
    name: 'Harry',
    balance: 200,
    isActive: true
  });

  const orders = await db.order.insert([
    {
      orderDate: new Date(2022, 0, 11, 9, 24, 47),
      customer: george,
      deliveryAddress: {
        name: 'George',
        street: 'Node street 1',
        postalCode: '7059',
        postalPlace: 'Jakobsli',
        countryCode: 'NO'
      },
      lines: [
        { product: 'Bicycle', amount: 250 },
        { product: 'Small guitar', amount: 150 }
      ]
    },
    {
      customer: harry,
      orderDate: new Date(2021, 0, 11, 12, 22, 45),
      deliveryAddress: {
        name: 'Harry Potter',
        street: '4 Privet Drive, Little Whinging',
        postalCode: 'GU4',
        postalPlace: 'Surrey',
        countryCode: 'UK'
      },
      lines: [
        { product: 'Magic wand', amount: 300 }
      ]
    }
  ], {customer: true, deliveryAddress: true, lines: true}); //fetching strategy
}
```

__Conflict resolution__
By default, the strategy for inserting rows is set to an optimistic approach. In this case, if a row is being inserted with an already existing primary key, the database raises an exception.

Currently, there are three concurrency strategies:
- <strong>`optimistic`</strong> Raises an exception if another row was already inserted on that primary key.
- <strong>`overwrite`</strong> Overwrites the property, regardless of changes by others.
- <strong>`skipOnConflict`</strong> Silently avoids updating the property if another user has modified it in the interim.

The <strong>concurrency</strong> option can be set either for the whole table or individually for each column. In the example below, we've set the concurrency strategy on <strong>vendor</strong> table to <strong>overwrite</strong> except for the column <strong>balance</strong> which uses the <strong>skipOnConflict</strong> strategy.  In this particular case, a row with <strong>id: 1</strong> already exists, the <strong>name</strong> and <strong>isActive</strong> fields will be overwritten, but the balance will remain the same as in the original record, demonstrating the effectiveness of combining multiple <strong>concurrency</strong> strategies.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

insertRows();

async function insertRows() {

  db2 = db({
    vendor: {
      balance: {
        concurrency: 'skipOnConflict'
      },
      concurrency: 'overwrite'
    }
  });

  await db2.vendor.insert({
    id: 1,
    name: 'John',
    balance: 100,
    isActive: true
  });

  //this will overwrite all fields but balance
  const george = await db2.vendor.insert({
    id: 1,
    name: 'George',
    balance: 177,
        isActive: false
  });
  console.dir(george, {depth: Infinity});
  // {
  //   id: 1,
  //   name: 'George',
  //   balance: 100,
  //   isActive: false
  // }
}
```

</details>

<details><summary><strong>Fetching rows</strong></summary>

### With change tracking

By default, fetched rows include change tracking and methods such as `saveChanges()`. Modify the returned objects, then call `saveChanges()` to persist your changes.

```ts
const order = await db.order.getById(123, { lines: true });
if (order) {
  order.orderDate = new Date();
  await order.saveChanges();
}
```

### Plain results

```ts
const rows = await db.order.getMany.plain({ lines: true });
const first = await db.order.getOne.plain({ orderBy: 'id' });
const order = await db.order.getById.plain(123);
```

Same arguments and selection as ordinary fetches, without change tracking, reactive wrapping or active record methods. Empty results are `[]` for `getMany.plain()` and `undefined` for the single-row methods. Works locally and over HTTP with the same server access rules.

For read-only workloads, plain results offer better performance and lower memory overhead by skipping change-tracking snapshots and proxy wrapping. This is especially useful for large result sets, reports and API responses where you do not need to call `saveChanges()` on the returned rows.

<p>Orange has a rich querying model. As you navigate through, you'll learn about the various methods available to retrieve data from your tables, whether you want to fetch all rows, many rows with specific criteria, or a single row based on a primary key.

The fetching strategy in Orange is optional, and its use is influenced by your specific needs. You can define the fetching strategy either on the table level or the column level. This granularity gives you the freedom to decide how much related data you want to pull along with your primary request.</p>

__All rows__

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const orders = await db.order.getMany({
    customer: true,
    deliveryAddress: true,
    lines: {
      packages: true
    }
  });
}
```
__Limit, offset and order by__
This script demonstrates how to fetch orders with customer, lines, packages and deliveryAddress, limiting the results to 10, skipping the first row, and sorting the data based on the orderDate in descending order followed by id. The lines are sorted by product.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const orders = await db.order.getMany({
    offset: 1,
    orderBy: ['orderDate desc', 'id'],
    limit: 10,
    customer: true,
    deliveryAddress: true,
    lines: {
      packages: true,
      orderBy: 'product',
      limit: 2
    },
  });
}
```
`limit` and `offset` inside a mapped many relation are applied independently for each parent. In this example, each order receives at most two lines. The relation query is batched across up to 200 parents at a time, or fewer when required by the database's parameter limit, rather than issuing one query per parent. Primary and foreign keys needed for relation attachment and change tracking are selected internally even when they are not part of the TypeScript result selection.

<a name="aggregate-results">  </a>
__With aggregated results__
You can count records and aggregate numerical columns.
The following operators are supported:
- count
- sum
- min
- max
- avg

You can also elevate associated data to a parent level for easier access. In the example below, <i>balance</i> of the customer is elevated to the root level.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const orders = await db.order.getMany({
    numberOfLines: x => x.count(x => x.lines.id),
    totalAmount: x => x.sum(x => lines.amount),
    balance: x => x.customer.balance
  });
}
```

__Many rows filtered__

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const orders = await db.order.getMany({
    where: x => x.lines.any(line => line.product.contains('i'))
      .and(x.customer.balance.greaterThan(180)),
    customer: true,
    deliveryAddress: true,
    lines: true
  });
}
```
You can also build the `where` filter separately and pass it in via the `where` clause. This keeps the filter independent of the fetching strategy and easier to reuse.
```javascript
async function getRows() {
  const filter = db.order.lines.any(line => line.product.contains('i'))
                 .and(db.order.customer.balance.greaterThan(180));
  const orders = await db.order.getMany({
    where: filter,
    customer: true,
    deliveryAddress: true,
    lines: true
  });
}
```

__Single row filtered__

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const order = await db.order.getOne({
    where: x => x.customer(customer => customer.isActive.eq(true)
                 .and(customer.startsWith('Harr'))),
    customer: true,
    deliveryAddress: true,
    lines: true
  });
}
```
You can also build the `where` filter independently and reuse it.
With `getOne`, you can combine the positional `where` filter with the `where` option to compose filters.
```javascript
async function getRows() {
  const filter = db.order.customer(customer => customer.isActive.eq(true)
                 .and(customer.startsWith('Harr')));
                 // equivalent, but creates slightly different SQL:
                 // const filter = db.order.customer.isActive.eq(true).and(db.order.customer.startsWith('Harr'));
  const order = await db.order.getOne({
    where: filter,
    customer: true,
    deliveryAddress: true,
    lines: true
  });
}
```

<a name="plain-results"> </a>
__Plain results without change tracking__

Use `getMany.plain()`, `getOne.plain()` or `getById.plain()` to fetch ordinary objects and arrays without change tracking or active record methods:

```typescript
const orders = await db.order.getMany.plain({
  where: x => x.customerId.eq(42),
  lines: true,
  orderBy: 'id'
});

const firstOrder = await db.order.getOne.plain({
  where: x => x.customerId.eq(42),
  orderBy: 'id'
});

const order = await db.order.getById.plain(123, { lines: true });
```

These variants accept the same arguments and fetching strategies as their tracked counterparts, including mapped and ad-hoc relations. The entire result graph is untracked and can be changed locally. Results have no `saveChanges`, `refresh`, `delete`, `acceptChanges` or `clearChanges` methods. `getMany.plain()` returns an empty array when no rows match; `getOne.plain()` and `getById.plain()` return `undefined`.

| Method | Result | No matching row |
| --- | --- | --- |
| `getMany.plain(strategy?)` | Array of untracked rows | `[]` |
| `getOne.plain(strategy?)` | First matching untracked row | `undefined` |
| `getById.plain(...keys, strategy?)` | Untracked row matching the primary key | `undefined` |

Use `orderBy` with `getOne.plain()` when the choice of first row matters. `getById.plain()` accepts composite key values in the same order as the primary columns in the mapping, followed by an optional strategy. These methods also work on transaction clients, such as `tx.order.getMany.plain()`.

TypeScript infers the selected columns and relations without active record methods. `.plain()` also skips the configured `db.reactive(...)` wrapper. Local edits are not persisted; use the regular tracked fetch methods when you need `saveChanges()`.

Over HTTP, `.plain()` uses the same read operation as the tracked methods. Authentication middleware, transaction hooks, server-side `baseFilter`, table exposure restrictions and query validation still apply. The choice of plain results only changes client-side result wrapping; it grants no additional access.

__Single row by primary key__

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const order = await db.order.getById(1, {
    customer: true,
    deliveryAddress: true,
    lines: true
  });
}
```

__Many rows by primary key__

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const orders = await db.order.getMany({
    where: () => [
      {id: 1},
      {id: 2}
    ],
	customer: true,
	deliveryAddress: true,
    lines: true
  });
}
```
</details>

<details id="updating-rows"><summary><strong>Updating rows</strong></summary>
<p>To update rows, modify the property values and invoke the method <strong><i>saveChanges()</i></strong>. The function updates only the modified columns, not the entire row. Rows in child relations can also be updated as long as the parent order <i>owns</i> the child tables. In our illustration, the <strong>order</strong> table owns both the <strong>deliveryAddress</strong> and the <strong>lines</strong> tables because they're part of a <i>hasOne/hasMany relationship</i>. Contrastingly, the <strong>customer</strong> is part of a <i>reference relationship</i> and thus can't be updated here. But you can detach the reference to the customer by assigning it to null or undefined. (Setting order.customerId to null or undefined achieves the same result.)</p>

__Updating a single row__

```javascript
import map from './map';
const db = map.sqlite('demo.db');

update();

async function update() {
  const order = await db.order.getById(1, {
    customer: true,
    deliveryAddress: true,
    lines: true
  });

  order.orderDate = new Date();
  order.deliveryAddress = null;
  order.lines.push({product: 'Cloak of invisibility', amount: 600});

  await order.saveChanges();
}
```
__Updating many rows__

```javascript
import map from './map';
const db = map.sqlite('demo.db');

update();

async function update() {
  let orders = await db.order.getMany({
    orderBy: 'id',
    lines: true,
    deliveryAddress: true,
    customer: true
  });

  orders[0].orderDate = new Date();
  orders[0].deliveryAddress.street = 'Node street 2';
  orders[0].lines[1].product = 'Big guitar';

  orders[1].orderDate = '2023-07-14T12:00:00'; //iso-string is allowed
  orders[1].deliveryAddress = null;
  orders[1].customer = null;
  orders[1].lines.push({product: 'Cloak of invisibility', amount: 600});

  await orders.saveChanges();
}
```
__Selective updates__
The update method is ideal for updating specific columns and relationships across one or multiple rows. You must provide a where filter to specify which rows to target. If you include a fetching strategy, the affected rows and their related data will be returned; otherwise, no data is returned.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

update();

async function update() {

  const propsToBeModified = {
    orderDate: new Date(),
    customerId: 2,
    lines: [
      { id: 1, product: 'Bicycle', amount: 250 }, //already existing line
      { id: 2, product: 'Small guitar', amount: 150 }, //already existing line
      { product: 'Piano', amount: 800 } //the new line to be inserted
    ]
  };

  const strategy = {customer: true, deliveryAddress: true, lines: true};
  const orders = await db.order.update(propsToBeModified, { where: x => x.id.eq(1) }, strategy);
}
```
__Row locks with forUpdate and skipLocked__
Use `forUpdate: true` in a fetching strategy to lock selected rows for update until the current transaction completes. Add `skipLocked: true` when concurrent workers should skip rows that are already locked instead of waiting for them. This is useful for queue-like workloads where several workers pick the next available rows.

`forUpdate` and `skipLocked` should be used inside a transaction. They are supported by PostgreSQL/PGlite, MySQL, MariaDB, Oracle, and MS SQL. SQLite and SAP ASE throw an error because row locking with `SELECT FOR UPDATE` is not supported there.

```javascript
import map from './map';
const db = map.postgres('postgres://postgres:postgres@postgres/postgres');

async function claimNextOrders() {
  return await db.transaction(async tx => {
    const orders = await tx.order.getMany({
      where: x => x.orderDate.lessThan(new Date()),
      orderBy: 'id',
      limit: 10,
      forUpdate: true,
      skipLocked: true,
      lines: {
        forUpdate: true
      }
    });

    for (const order of orders) {
      order.orderDate = new Date();
    }

    await orders.saveChanges();
    return orders;
  });
}
```

The same lock strategy can be passed to write helpers that return affected rows:

```javascript
const updated = await db.transaction(async tx => {
  return await tx.customer.update(
    { name: 'Updated' },
    { where: x => x.id.eq(customerId) },
    { forUpdate: true, skipLocked: true }
  );
});
```

__Replacing a row from JSON__
The replace method is suitable when a complete overwrite is required from a JSON object - typically in a REST API. However, it's important to consider that this method replaces the entire row and it's children, which might not always be desirable in a multi-user environment.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

replace();

async function replace() {

  const modified = {
    id: 1,
    orderDate: '2023-07-14T12:00:00',
    customer: {
      id: 2
    },
    deliveryAddress: {
      name: 'Roger', //modified name
      street: 'Node street 1',
      postalCode: '7059',
      postalPlace: 'Jakobsli',
      countryCode: 'NO'
    },
    lines: [
      { id: 1, product: 'Bicycle', amount: 250 },
      { id: 2, product: 'Small guitar', amount: 150 },
      { product: 'Piano', amount: 800 } //the new line to be inserted
    ]
  };

  const order = await db.order.replace(modified, {customer: true, deliveryAddress: true, lines: true});
}
```
__Partially updating from JSON__
 The updateChanges method applies a partial update based on difference between original and modified row. It is often preferable because it minimizes the risk of unintentionally overwriting data that may have been altered by other users in the meantime. To do so, you need to pass in the original row object before modification as well.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

update();

async function update() {

  const original = {
    id: 1,
    orderDate: '2023-07-14T12:00:00',
    customer: {
      id: 2
    },
    deliveryAddress: {
      id: 1,
      name: 'George',
      street: 'Node street 1',
      postalCode: '7059',
      postalPlace: 'Jakobsli',
      countryCode: 'NO'
    },
    lines: [
      { id: 1, product: 'Bicycle', amount: 250 },
      { id: 2, product: 'Small guitar', amount: 150 }
    ]
  };

  const modified = JSON.parse(JSON.stringify(original));
  modified.deliveryAddress.name = 'Roger';
  modified.lines.push({ product: 'Piano', amount: 800 });

  const order = await db.order.updateChanges(modified, original, { customer: true, deliveryAddress: true, lines: true });
}
```
__Conflict resolution__
Rows get updated using an <i id="conflicts">optimistic</i> concurrency approach by default. This means if a property being edited was meanwhile altered, an exception is raised, indicating the row was modified by a different user. You can change the concurrency strategy either at the table or column level.

Currently, there are three concurrency strategies:
- <strong>`optimistic`</strong> Raises an exception if another user changes the property during an update.
- <strong>`overwrite`</strong> Overwrites the property, regardless of changes by others.
- <strong>`skipOnConflict`</strong> Silently avoids updating the property if another user has modified it in the interim.

In the example below, we've set the concurrency strategy for orderDate to 'overwrite'. This implies that if other users modify orderDate while you're making changes, their updates will be overwritten.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

update();

async function update() {
  const order = await db.order.getById(1, {
    customer: true,
    deliveryAddress: true,
    lines: true
  });

  order.orderDate = new Date();
  order.deliveryAddress = null;
  order.lines.push({product: 'Cloak of invisibility',  amount: 600});

  await order.saveChanges( {
    orderDate: {
      concurrency: 'overwrite'
  }});
}
```
</details>

<details id="upserting-rows"><summary><strong>Upserting rows</strong></summary>
It is possible to perform 'upserts' by taking advantage of the 'overwrite' strategy.

Currently, there are three concurrency strategies:
- <strong>`optimistic`</strong> Raises an exception if another row was already inserted on that primary key.
- <strong>`overwrite`</strong> Overwrites the property, regardless of changes by others.
- <strong>`skipOnConflict`</strong> Silently avoids updating the property if another user has modified it in the interim.

The <strong>concurrency</strong> option can be set either for the whole table or individually for each column. In the example below, we've set the concurrency strategy on <strong>vendor</strong> table to <strong>overwrite</strong> except for the column <strong>balance</strong> which uses the <strong>skipOnConflict</strong> strategy.  In this particular case, a row with <strong>id: 1</strong> already exists, the <strong>name</strong> and <strong>isActive</strong> fields will be overwritten, but the balance will remain the same as in the original record, demonstrating the effectiveness of combining multiple <strong>concurrency</strong> strategies.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

insertRows();

async function insertRows() {

  db2 = db({
    vendor: {
      balance: {
        concurrency: 'skipOnConflict'
      },
      concurrency: 'overwrite'
    }
  });

  await db2.vendor.insert({
    id: 1,
    name: 'John',
    balance: 100,
    isActive: true
  });

  //this will overwrite all fields but balance
  const george = await db2.vendor.insert({
    id: 1,
    name: 'George',
    balance: 177,
        isActive: false
  });
  console.dir(george, {depth: Infinity});
  // {
  //   id: 1,
  //   name: 'George',
  //   balance: 100,
  //   isActive: false
  // }
}
```

</details>


<details><summary><strong>Deleting rows</strong></summary>
<p>Rows in owner tables cascade deletes to their child tables. In essence, if a table has ownership over other tables through <strong><i>hasOne</i></strong> and <strong><i>hasMany</i></strong> relationships, removing a record from the parent table also removes its corresponding records in its child tables. This approach safeguards against leaving orphaned records and upholds data integrity. On the contrary, tables that are merely referenced, through <strong><i>reference relationships </i></strong> , remain unaffected upon deletions. For a deeper dive into these relationships and behaviors, refer to the section on <a href="#user-content-table-mapping">Mapping tables</a>.</p>

__Deleting a single row__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

deleteRow();

async function deleteRow() {
  const order = await db.order.getById(1);

  await order.delete();
  //will also delete deliveryAddress and lines
  //but not customer
}
```
__Deleting a row in an array__
A common workflow involves retrieving multiple rows, followed by the need to delete a specific row from an array. This operation is straightforward to do with Orange, which allow for the updating, inserting, and deleting of multiple rows in a single transaction. To modify the array, simply add, update, or remove elements, and then invoke the saveChanges() method on the array to persist the changes.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

updateInsertDelete();

async function updateInsertDelete() {
  const orders = await db.order.getMany({
    customer: true,
    deliveryAddress: true,
    lines: true
  });

  //will add line to the first order
  orders[0].lines.push({
    product: 'secret weapon',
    amount: 355
  });

  //will delete second row
  orders.splice(1, 1);

  //will insert a new order with lines, deliveryAddress and set customerId
  orders.push({
    orderDate: new Date(2022, 0, 11, 9, 24, 47),
    customer: {
      id: 1
    },
    deliveryAddress: {
      name: 'George',
      street: 'Node street 1',
      postalCode: '7059',
      postalPlace: 'Jakobsli',
      countryCode: 'NO'
    },
    lines: [
      { product: 'Magic tent', amount: 349 }
    ]
  });

  await orders.saveChanges();

}
```

__Deleting many rows__

```javascript
import map from './map';
const db = map.sqlite('demo.db');

deleteRows();

async function deleteRows() {
  let orders = await db.order.getMany({
    where: x => x.customer.name.eq('George')
  });

  await orders.delete();
}
```
__Deleting with concurrency__
Concurrent operations can lead to conflicts. When you still want to proceed with the deletion regardless of potential interim changes, the 'overwrite' concurrency strategy can be used. This example demonstrates deleting rows even if the "delivery address" has been modified in the meantime. You can read more about concurrency strategies in <a href="#user-content-updating-rows">Updating rows</a>.
```javascript
import map from './map';
const db = map.sqlite('demo.db');

deleteRows();

async function deleteRows() {
  let orders = await db.order.getMany({
    where: x => x.deliveryAddress.name.eq('George'),
    customer: true,
    deliveryAddress: true,
    lines: true
  });

  await orders.delete({
    deliveryAddress: {
      concurrency: 'overwrite'
    }
  });
}
```
__Batch delete__

When removing a large number of records based on a certain condition, batch deletion can be efficient.

However, it's worth noting that batch deletes don't follow the cascade delete behavior by default. To achieve cascading in batch deletes, you must explicitly call the deleteCascade method.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

deleteRows();

async function deleteRows() {
  const filter = db.order.deliveryAddress.name.eq('George');
  await db.order.delete(filter);
}
```
__Batch delete cascade__

When deleting records, sometimes associated data in related tables also needs to be removed. This cascade delete helps maintain database integrity.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

deleteRows();

async function deleteRows() {
  const filter = db.order.deliveryAddress.name.eq('George');
  await db.order.deleteCascade(filter);
}
```
__Batch delete by primary key__

For efficiency, you can also delete records directly if you know their primary keys.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

deleteRows();

async function deleteRows() {
  db.customer.delete([{id: 1}, {id: 2}]);
}
```
</details>

<details id="in-the-browser"><summary><strong>In the browser</strong></summary>
<p>You can use <strong><i>Orange</i></strong> in the browser by using the adapter for Express or Hono. Instead of sending raw SQL queries from the client to the server, this approach records the method calls in the client. These method calls are then replayed at the server, ensuring a higher level of security by not exposing raw SQL on the client side.
Raw sql queries, raw sql filters and transactions are disabled at the http client due to security reasons.  If you would like Orange to support other web frameworks, like nestJs, fastify, etc, please let me know.</p>

<sub>📄 server.ts</sub>

```ts
import map from './map';
import { json } from 'body-parser';
import express from 'express';
import cors from 'cors';

const db = map.sqlite('demo.db');

express().disable('x-powered-by')
  .use(json({ limit: '100mb' }))
  .use(cors())
  //for demonstrational purposes, authentication middleware is not shown here.
  .use('/orange', db.express())
  .listen(3000, () => console.log('Example app listening on port 3000!'));
```

<sub>📄 browser.ts</sub>

```ts
import map from './map';

const db = map.http('http://localhost:3000/orange');

updateRows();

async function updateRows() {
  const order = await db.order.getOne({
    where: x => x.lines.any(line => line.product.startsWith('Magic wand'))
      .and(x.customer.name.startsWith('Harry'),
    lines: true
  });

  order.lines.push({
    product: 'broomstick',
    amount: 300,
  });

  await order.saveChanges();
}

```

__Hono adapter__

You can host the same HTTP endpoint with Hono by replacing `db.express()` with `db.hono()`. The browser client setup stays the same (`map.http(...)`), so you can reuse the `browser.ts` example above.

<sub>📄 server.ts</sub>

```ts
import map from './map';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';

const db = map.sqlite('demo.db');
const app = new Hono();

app.use('/orange', cors());
app.use('/orange/*', cors());
// for demonstrational purposes, authentication middleware is not shown here.
app.all('/orange', db.hono());
app.all('/orange/*', db.hono());

serve({ fetch: app.fetch, port: 3000 });
```

`baseFilter` and transaction hooks are also supported in `db.hono({...})`, using Hono-style request/response objects.

__Interceptors and base filter__

In the next setup, HTTP interceptors are employed on the client side to add an Authorization header of requests. Meanwhile, on the server side, an Express middleware (validateToken) is utilized to ensure the presence of the Authorization header, while a base filter is applied on the order table to filter incoming requests based on the customerId extracted from this header. This combined approach enhances security by ensuring that users can only access data relevant to their authorization level and that every request is accompanied by a token. In real-world applications, it's advisable to use a more comprehensive token system and expand error handling to manage a wider range of potential issues.
One notable side effect compared to the previous example, is that only the order table is exposed for interaction, while all other potential tables in the database remain shielded from direct client access (except for related tables). If you want to expose a table without a baseFilter, just set the tableName to an empty object.

`baseFilter` is an ORM query filter, not database row-level security. Sync push and ordinary PATCH writes do not enforce it; a filtered-out row can still be inserted or modified through those paths unless separate authorization prevents it. Filtering what can be read does not grant or deny write access. Use database policies or explicit server-side write authorization for that. Existing mapped relations also do not automatically inherit the target table's `baseFilter`.

<sub>📄 server.ts</sub>

```ts
import map from './map';
import { json } from 'body-parser';
import express from 'express';
import cors from 'cors';

const db = map.sqlite('demo.db');

express().disable('x-powered-by')
  .use(json({ limit: '100mb' }))
  .use(cors())
  .use('/orange', validateToken)
  .use('/orange', db.express({
    order: {
      baseFilter: (db, req, _res) => {
        const customerId = Number.parseInt(req.headers.authorization.split(' ')[1]); //Bearer 2
        return db.order.customerId.eq(Number.parseInt(customerId));
      }
    }
  }))
  .listen(3000, () => console.log('Example app listening on port 3000!'));

function validateToken(req, res, next) {
  // For demo purposes, we're just checking against existence of authorization header
  // In a real-world scenario, this would be a dangerous approach because it bypasses signature validation
  const authHeader = req.headers.authorization;
  if (authHeader)
    return next();
  else
    return res.status(401).json({ error: 'Authorization header missing' });
}
```

<sub>📄 browser.ts</sub>

```ts
import map from './map';

const db = map.http('http://localhost:3000/orange');

updateRows();

async function updateRows() {

  db.interceptors.request.use((config) => {
    // For demo purposes, we're just adding hardcoded token
    // In a real-world scenario, use a proper JSON web token
    config.headers.Authorization = 'Bearer 2' //customerId
    return config;
  });

  db.interceptors.response.use(
    response => response,
    (error) => {
      if (error.response && error.response.status === 401) {
        console.dir('Unauthorized, dispatch a login action');
        //redirectToLogin();
      }
      return Promise.reject(error);
    }
  );

  const order = await db.order.getOne({
    where: x => x.lines.any(line => line.product.startsWith('Magic wand'))
      .and(db.order.customer.name.startsWith('Harry')),
    lines: true
  });

  order.lines.push({
    product: 'broomstick',
    amount: 300
  });

  await order.saveChanges();

}

```

__Row Level Security__
You can enforce tenant isolation at the database level by combining Postgres RLS with Express hooks. The example below mirrors the “Interceptors and base filter” style by putting the tenant id in a (fake) token on the client, then extracting it on the server and setting it inside the transaction. This is convenient for a demo because we can seed data and prove rows are filtered. In a real application you must validate signatures and derive tenant id from a trusted identity source, not from arbitrary client input.

<sub>📄 setup.sql</sub>

```sql
create role rls_app_user nologin;

create table tenant_data (
  id serial primary key,
  tenant_id int not null,
  value text not null
);

alter table tenant_data enable row level security;
create policy tenant_data_tenant on tenant_data
  using (tenant_id = current_setting('app.tenant_id', true)::int);

grant select, insert, update, delete on tenant_data to rls_app_user;

insert into tenant_data (tenant_id, value) values
  (1, 'alpha'),
  (1, 'beta'),
  (2, 'gamma');
```

<sub>📄 server.ts</sub>

```ts
import map from './map';
import { json } from 'body-parser';
import express from 'express';
import cors from 'cors';

const db = map.postgres('postgres://postgres:postgres@localhost/postgres');

express().disable('x-powered-by')
  .use(json({ limit: '100mb' }))
  .use(cors())
  .use('/orange', validateToken)
  .use('/orange', db.express({
    hooks: {
      transaction: {
        //beforeBegin: async (db, req) => ...,
        afterBegin: async (db, req) => {
          const tenantId = Number.parseInt(String(req.user?.tenantId ?? ''), 10);
          if (!Number.isFinite(tenantId)) throw new Error('Missing tenant id');
          await db.query('set local role rls_app_user');
          await db.query({
            sql: 'select set_config(\'app.tenant_id\', ?, true)',
            parameters: [String(tenantId)]
          });
        },
        //beforeCommit: async (db, req) => ...,
        //afterCommit: async (db, req) => ...,
        // afterRollback: async (db, req, error) => {
        //   console.dir(error);
        // }
      }
    }
  }))
  .listen(3000, () => console.log('Example app listening on port 3000!'));

function validateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Authorization header missing' });
  try {
    const token = authHeader.replace(/^Bearer\s+/i, '');
    const payload = decodeFakeJwt(token); // demo-only, do not use in production
    req.user = { tenantId: String(payload.tenantId) };
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function decodeFakeJwt(token) {
  // Demo-only format: "tenant:<id>"
  const match = /^tenant:(\d+)$/.exec(token);
  if (!match) throw new Error('Invalid demo token');
  return { tenantId: Number(match[1]) };
}
```

<sub>📄 browser.ts</sub>

```ts
import map from './map';

const db = map.http('http://localhost:3000/orange');

db.interceptors.request.use((config) => {
  // Demo-only token: payload carries the tenant id so we can verify filtering
  config.headers.Authorization = 'Bearer tenant:1';
  return config;
});

const rows = await db.tenant_data.getMany();
// rows => [{ id: 1, tenant_id: 1, value: 'alpha' }, { id: 2, tenant_id: 1, value: 'beta' }]
```
</details>

<details id="fetching-strategies"><summary><strong>Fetching strategies</strong></summary>
<p>Efficient data retrieval is crucial for the performance and scalability of applications. The fetching strategy gives you the freedom to decide how much related data you want to pull along with your primary request. Below are examples of common fetching strategies, including fetching entire relations and subsets of columns. When no fetching strategy is present, it will fetch all columns without its relations.<p>


__Including a relation__
This example fetches orders and their corresponding delivery addresses, including all columns from both entities.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    deliveryAddress: true
  });
}
```

__Including a subset of columns__
In scenarios where only specific fields are required, you can specify a subset of columns to include. In the example below, orderDate is explicitly excluded, so all other columns in the order table are included by default. For the deliveryAddress relation, only countryCode and name are included, excluding all other columns. If you have a mix of explicitly included and excluded columns, all other columns will be excluded from that table.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    orderDate: false,
    deliveryAddress: {
      countryCode: true,
      name: true
    }
  });
}
```

__Ad-hoc relations with lexical `current` and `root` scope__
Return `db.table.many()` or `db.table.one()` from a fetch-strategy callback to add a read-only relation to a `getMany` or `getOne` result without declaring a mapped relation. The target can be any mapped table. The callback's first parameter is the current row that owns the ad-hoc property, while its context contains `db` and the `root` row returned by the top-level query.

The ad-hoc relation can be declared directly on the top-level result. In this example, `recentOrders` does not need to be a mapped relation:

```javascript
const customers = await db.customer.getMany({
  name: true,
  recentOrders: (customer, { db }) => db.order.many({
    where: order => order.customerId.eq(customer.id),
    orderBy: 'id',
    limit: 5
  })
});
```

The `limit` is applied independently for each customer. This form is batched, so it does not issue one query per customer: Orange fetches the customers first and then their recent orders in batches of up to 200 distinct scope tuples, or fewer when required by the database's parameter limit.

Ad-hoc relations can also be nested beneath mapped relations and refer to the root row. Here, `orders` is mapped, while `affordableLines` and `firstLine` are ad-hoc:

```javascript
const customers = await db.customer.getMany({
  name: true,
  orders: {
    orderBy: 'id',
    affordableLines: (order, { db, root }) => db.orderLine.many({
      where: line =>
        line.orderId.eq(order.id)
          .and(line.amount.lt(root.balance)),
      orderBy: 'id',
      limit: 5
    }),
    firstLine: (order, { db }) => db.orderLine.one({
      where: line => line.orderId.eq(order.id),
      orderBy: 'id'
    })
  }
});
```

The callback form is required; a descriptor cannot be placed directly in the strategy as `matchingLines: db.orderLine.many(...)`. TypeScript derives the exact current-row and `root` types from the property's placement. The inner `where` callback uses the same syntax and relation access as any ordinary filter. A nested ad-hoc callback may capture and reuse current-row variables from any outer callback; their lexical scope is preserved through batching and HTTP transport.

`many()` returns an array and `one()` returns one row or `null`. The property name must not collide with a mapped column, mapped relation, or reserved strategy property. Their strategies support column selection, mapped relations, nested ad-hoc relations, `where`, `orderBy`, `limit`, and `offset`. Pagination is applied independently for each parent. Row locking is not available because ad-hoc projections are read-only. `saveChanges()` re-runs the ad-hoc strategy for affected rows and replaces those projection values with fresh results.

Orange automatically selects and removes the hidden scope columns needed by the query; you do not need to include primary keys manually. Scope-dependent filters are evaluated against an internal, owner-tagged scope table and batched in chunks. The internal owner tag attaches every target row to its exact lexical scope values, including composite correlations, ordinary non-key equality fields, non-equality filters, and duplicate correlation values under different roots. `one()`, `limit`, and `offset` are partitioned per owner in the database where supported; SAP ASE keeps the query batched and applies the final page in memory. Scope references owned by a nested mapped relation may use a conservative per-owner fallback. The same syntax works through the Express and Hono HTTP adapters, including target-table `baseFilter` rules.

</details>

<details id="basic-filters"><summary><strong>Basic filters</strong></summary>
<p>Filters are a versatile tool for both data retrieval and bulk deletions. They allow for precise targeting of records based on specific criteria and can be combined with operators like <i>any</i> and <i>exists</i> and even raw sql for more nuanced control. Filters can also be nested to any depth, enabling complex queries that can efficiently manage and manipulate large datasets. This dual functionality enhances database management by ensuring data relevance and optimizing performance.</p>


__Equal__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.customer.getMany({
    where x => x.name.equal('Harry')
  });
}
```
__Not equal__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.customer.getMany({
    where x => x.name.notEqual('Harry')
  });
}
```
__Contains__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.customer.getMany({
    where: x => x.name.contains('arr')
  });
}
```
__Starts with__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const filter = db.customer.name.startsWith('Harr');

  const rows = await db.customer.getMany({
    where: x => x.name.startsWith('Harr')
  });
}
```
__Ends with__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.customer.getMany({
    where: x => x.name.endsWith('arry')
  });
}
```
__Greater than__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.orderDate.greaterThan('2023-07-14T12:00:00')
  });
}
```
__Greater than or equal__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.orderDate.greaterThanOrEqual('2023-07-14T12:00:00')
  });
}
```
__Less than__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.orderDate.lessThan('2023-07-14T12:00:00')
  });
}
```
__Less than or equal__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.orderDate.lessThanOrEqual('2023-07-14T12:00:00')
  });
}
```
__Between__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.orderDate.between('2023-07-14T12:00:00', '2024-07-14T12:00:00')
  });
}
```
__Column-to-column filters__
You can compare one column to another column instead of comparing to a constant value.
This works both on the same table and across relations.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  // equality between related columns
  const sameName = await db.order.getMany({
    where: x => x.deliveryAddress.name.eq(x.customer.name)
  });

  // string pattern match against another column
  const containsName = await db.order.getMany({
    where: x => x.deliveryAddress.name.contains(x.customer.name)
  });

  // column as one of the bounds in between
  const withColumnBound = await db.customer.getMany({
    where: x => x.balance.between(x.id, 180)
  });
}
```
__In__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.customer.name.in('George', 'Harry')
  });

}
```
__Raw sql filter__
You can use the raw SQL filter alone or in combination with a regular filter.
Here the raw filter queries for customer with name ending with "arry". The composite filter combines the raw SQL filter and a regular filter that checks for a customer balance greater than 100. It is important to note that due to security precautions aimed at preventing SQL injection attacks, using raw SQL filters directly via browser inputs is not allowed. Attempting to do so will result in an HTTP status 403 (Forbidden) being returned.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rawFilter = {
    sql: 'name like ?',
    parameters: ['%arry']
  };

  const rowsWithRaw = await db.customer.getMany({
    where: () => rawFilter
  });

  const rowsWithCombined = await db.customer.getMany({
    where: x => x.balance.greaterThan(100).and(rawFilter)
  });
}
```

</details>

<details id="filtering-relations"><summary><strong>Relation filters</strong></summary>
<p>Relation filters offer a dynamic approach to selectively include or exclude related data based on specific criteria. In the provided example, all orders are retrieved, yet it filters the order lines to only include those that feature products with "broomstick" in their description.  By setting deliveryAddress and customer to true, we also ensure the inclusion of these related entities in our result set.</p>

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const orders = await db.order.getMany({
    lines: {
      where: x => x.product.contains('broomstick')
    },
    deliveryAddress: true,
    customer: true
  });
}
```
</details>

<details id="logical-filters"><summary><strong>And, or, not, exists</strong></summary>
<p>These operators serve as the backbone for constructing complex queries that allow for more granular control over the data fetched from the database. The examples provided below are self-explanatory for anyone familiar with basic programming concepts and database operations. The design philosophy underscores the importance of clear, readable code that doesn't sacrifice power for simplicity.</p>

__And__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.customer.name.equal('Harry')
      .and(x.orderDate.greaterThan('2023-07-14T12:00:00'))
  });
}
```
__Or__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {

  const rows = await db.order.getMany({
    where: y => y.customer( x => x.name.equal('George')
      .or(x.name.equal('Harry')))
  });
}
```
__Not__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  //Neither George nor Harry
  const rows = await db.order.getMany({
    where: y => y.customer(x => x.name.equal('George')
        .or(x.name.equal('Harry')))
      .not()
  });
}
```
__Exists__
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.deliveryAddress.exists()
  });
}
```

</details>

<details id="any-filters"><summary><strong>Any, all, none</strong></summary>
<p>These operators are used in scenarios involving relationships within database records.</p>


__Any__
The <i>any</i> operator is employed when the objective is to find records where at least one item in a collection meets the specified criteria.
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: y => y.lines.any(x => x.product.contains('guitar'))
    //equivalent syntax:
    //where: x => x.lines.product.contains('guitar')
  });
}
```
__All__
Conversely, the <i>all</i> operator ensures that every item in a collection adheres to the defined condition.
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: y => y.lines.all(x => x.product.contains('a'))
  });
}
```
__None__
The <i>none</i> operator, as the name suggests, is used to select records where not a single item in a collection meets the condition.
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: y => y.lines.none(x => x.product.equal('Magic wand'))
  });
}
```
__Count__
Use <i>count</i> on a relation in a filter to compare how many related rows match a condition.
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const rows = await db.order.getMany({
    where: x => x.lines.count().le(1)
      .and(x.lines.count(line => line.product.contains('guitar')).eq(1))
  });
}
```

</details>

<details><summary><strong>Transactions</strong></summary>
<p>We initiate a database transaction using db.transaction.
Within the transaction, a customer is retrieved and its balance updated using the tx object to ensure operations are transactional.
An error is deliberately thrown to demonstrate a rollback, ensuring all previous changes within the transaction are reverted.
Always use the provided tx object for operations within the transaction to maintain data integrity.</p>
<p>(NOTE: Transactions are not supported for Cloudflare D1)</p>

```javascript
import map from './map';
const db = map.sqlite('demo.db');

execute();

async function execute() {
  await db.transaction(async tx => {
    const customer = await tx.customer.getById(1);
      customer.balance = 100;
      await customer.saveChanges();
      throw new Error('This will rollback');
  });
}

```

### Advisory locks

```ts
await db.transaction(async tx => {
  await tx.advisoryLock('invoice:123');
  // Read and update after acquiring the lock.
});
```

Local transactions only; never exposed over HTTP. Locks are held until commit/rollback. Supported by PostgreSQL/PGlite, MySQL/MariaDB, SQL Server and Oracle 12.1+ (requires `DBMS_LOCK` permission). MySQL/MariaDB locks are released by Orange before returning the connection to the pool. SAP ASE and D1 are unsupported.

**SQLite:** automatically runs a zero-row `UPDATE` on an existing mapped ordinary table. It reserves write access to the entire main database, regardless of key; no helper table is needed. Throws if no suitable table exists. Acquire before reading; on `SQLITE_BUSY`/`SQLITE_BUSY_SNAPSHOT`, retry the whole transaction when appropriate.

</details>

<details><summary><strong>Data types</strong></summary>
<p>Orange is database agnostic - meaning it can work with multiple database systems without being specifically tied to any one of them. When the ORM behaves consistently across various databases, developers don't need to remember specific quirks or differences when switching between databases. They can rely on the ORM to provide the same mapping behavior, which reduces the cognitive load and potential for errors. There are currently 8 column types in Orange:</p>

- **`string`** maps to VARCHAR or TEXT in sql
- **`numeric`** maps to INTEGER, DECIMAL, NUMERIC, TINYINT FLOAT/REAL or DOUBLE in sql.
- **`bigint`** maps to INTEGER, BIGINT in sql.
- **`boolean`** maps to BIT, TINYINT(1) or INTEGER in sql.
- **`uuid`** is represented as string in javascript and maps to UUID, GUID or VARCHAR in sql.
- **`date`** is represented as ISO 8601 string  in javascript and maps to DATE, DATETIME, TIMESTAMP or DAY in sql. Representing datetime values as ISO 8601 strings, rather than relying on JavaScript's native Date object, has multiple advantages, especially when dealing with databases and servers in different time zones. The datetime values are inherently accompanied by their respective time zones. This ensures that the datetime value remains consistent regardless of where it's being viewed or interpreted. On the other hand, JavaScript's Date object is typically tied to the time zone of the environment in which it's executed, which could lead to inconsistencies between the client and the database server.
- **`dateWithTimeZone`** is represented as ISO 8601 string  in javascript and maps to TIMESTAMP WITH TIME ZONE in postgres and DATETIMEOFFSET in ms sql.<br> Contrary to what its name might imply, timestamptz (TIMESTAMP WITH TIME ZONE) in postgres doesn't store the time zone data. Instead, it adjusts the provided time value to UTC (Coordinated Universal Time) before storing it. When a timestamptz value is retrieved, PostgreSQL will automatically adjust the date-time to the time zone setting of the PostgreSQL session (often the server's timezone, unless changed by the user). The primary benefit of DATETIMEOFFSET in ms sql is its ability to keep track of the time zone context. If you're dealing with global applications where understanding the original time zone context is critical (like for coordinating meetings across time zones or logging events), DATETIMEOFFSET is incredibly valuable.
- **`binary`** is represented as a base64 string in javascript and maps to BLOB, BYTEA or VARBINARY(max) in sql.
- **`json`** and **`jsonOf<T>`** are represented as an object or array in javascript and maps to JSON, JSONB, NVARCHAR(max) or TEXT (sqlite) in sql.

<sub>📄 map.ts</sub>

```ts
import orange from 'orange-orm';

interface Pet {
    name: string;
    kind: string;
}

const map = orange.map(x => ({
    demo: x.table('demo').map(x => ({
      id: x.column('id').uuid().primary().notNull(),
      name: x.column('name').string(),
      balance: x.column('balance').numeric(),
      discordId: x.column('balance').bigint(),
      regularDate: x.column('regularDate').date(),
      tzDate: x.column('tzDate').dateWithTimeZone(),
      picture: x.column('picture').binary(),
      pet: x.column('pet').jsonOf<Pet>(), //generic
      pet2: x.column('pet2').json(), //non-generic
  }))
}));
```
<sub>📄 map.js</sub>

```js
import orange from 'orange-orm';

/**
 * @typedef {Object} Pet
 * @property {string} name - The name of the pet.
 * @property {string} kind - The kind of pet
 */

/** @type {Pet} */
let pet;

const map = orange.map(x => ({
    demo: x.table('demo').map(x => ({
      id: x.column('id').uuid().primary().notNull(),
      name: x.column('name').string(),
      balance: x.column('balance').numeric(),
      regularDate: x.column('regularDate').date(),
      tzDate: x.column('tzDate').dateWithTimeZone(),
      picture: x.column('picture').binary(),
      pet: x.column('pet').jsonOf(pet), //generic
      pet2: x.column('pet2').json(), //non-generic
  }))
}));
```
</details>

<details id="enums"><summary><strong>Enums</strong></summary>
<p>Enums can be defined using object literals, arrays, or TypeScript enums. The <strong><i>enum(...)</i></strong> method uses literal types when possible, so prefer patterns that keep literals (inline objects, <code>as const</code>, or <code>Object.freeze</code> in JS).</p>

<sub>📄 map.ts (TypeScript enum)</sub>

```ts
enum CountryCode {
  NORWAY = 'NO',
  SWEDEN = 'SE',
  DENMARK = 'DK',
  FINLAND = 'FI',
  ICELAND = 'IS',
  GERMANY = 'DE',
  FRANCE = 'FR',
  NETHERLANDS = 'NL',
  SPAIN = 'ES',
  ITALY = 'IT',
}

const map = orange.map(x => ({
  deliveryAddress: x.table('deliveryAddress').map(({ column }) => ({
    id: column('id').numeric().primary(),
    name: column('name').string(),
    street: column('street').string(),
    postalCode: column('postalCode').string(),
    postalPlace: column('postalPlace').string(),
    countryCode: column('countryCode').string().enum(CountryCode),
  }))
}));
```


<sub>📄 map.ts (as const)</sub>

```ts
const Countries = {
  NORWAY: 'NO',
  SWEDEN: 'SE',
  DENMARK: 'DK',
  FINLAND: 'FI',
  ICELAND: 'IS',
  GERMANY: 'DE',
  FRANCE: 'FR',
  NETHERLANDS: 'NL',
  SPAIN: 'ES',
  ITALY: 'IT',
} as const;

const map = orange.map(x => ({
  deliveryAddress: x.table('deliveryAddress').map(({ column }) => ({
    id: column('id').numeric().primary(),
    name: column('name').string(),
    street: column('street').string(),
    postalCode: column('postalCode').string(),
    postalPlace: column('postalPlace').string(),
    countryCode: column('countryCode').string().enum(Countries),
  }))
}));
```

<sub>📄 map.ts (array)</sub>

```ts
const map = orange.map(x => ({
  deliveryAddress: x.table('deliveryAddress').map(({ column }) => ({
    id: column('id').numeric().primary(),
    name: column('name').string(),
    street: column('street').string(),
    postalCode: column('postalCode').string(),
    postalPlace: column('postalPlace').string(),
    countryCode: column('countryCode').string().enum(
      ['NO', 'SE', 'DK', 'FI', 'IS', 'DE', 'FR', 'NL', 'ES', 'IT']
    ),
  }))
}));
```

<sub>📄 map.ts (literal object)</sub>

```ts
const map = orange.map(x => ({
  deliveryAddress: x.table('deliveryAddress').map(({ column }) => ({
    id: column('id').numeric().primary(),
    name: column('name').string(),
    street: column('street').string(),
    postalCode: column('postalCode').string(),
    postalPlace: column('postalPlace').string(),
    countryCode: column('countryCode').string().enum({
      NORWAY: 'NO',
      SWEDEN: 'SE',
      DENMARK: 'DK',
      FINLAND: 'FI',
      ICELAND: 'IS',
      GERMANY: 'DE',
      FRANCE: 'FR',
      NETHERLANDS: 'NL',
      SPAIN: 'ES',
      ITALY: 'IT',
    }),
  }))
}));
```

<sub>📄 map.js (Object.freeze)</sub>

```js
const Countries = Object.freeze({
  NORWAY: 'NO',
  SWEDEN: 'SE',
  DENMARK: 'DK',
  FINLAND: 'FI',
  ICELAND: 'IS',
  GERMANY: 'DE',
  FRANCE: 'FR',
  NETHERLANDS: 'NL',
  SPAIN: 'ES',
  ITALY: 'IT',
});

const map = orange.map(x => ({
  deliveryAddress: x.table('deliveryAddress').map(({ column }) => ({
    id: column('id').numeric().primary(),
    name: column('name').string(),
    street: column('street').string(),
    postalCode: column('postalCode').string(),
    postalPlace: column('postalPlace').string(),
    countryCode: column('countryCode').string().enum(Countries),
  }))
}));
```
</details>

<details id="default-values"><summary><strong>Default values</strong></summary>
<p>Utilizing default values can be especially useful for automatically populating these fields when the underlying database doesn't offer native support for default value generation.

In the provided code, the id column's default value is set to a UUID generated by crypto.randomUUID(), and the isActive column's default is set to true.</p>

```javascript
import orange from 'orange-orm';
import crypto 'crypto';

const map = orange.map(x => ({
  myTable: x.table('myTable').map(({ column }) => ({
    id: column('id').uuid().primary().default(() => crypto.randomUUID()),
    name: column('name').string(),
    balance: column('balance').numeric(),
    isActive: column('isActive').boolean().default(true),
  }))
}));

export default map;
```
</details>

<details><summary><strong>Validation</strong></summary>
<p>In the previous sections you have already seen the <strong><i>notNull()</i></strong> validator being used on some columns. This will not only generate correct typescript mapping, but also throw an error if value is set to null or undefined. However, sometimes we do not want the notNull-validator to be run on inserts. Typically, when we have an autoincremental key or server generated uuid, it does not make sense to check for null on insert. This is where <strong><i>notNullExceptInsert()</strong></i> comes to rescue. You can also create your own custom validator as shown below. The last kind of validator, is the <a href="https://ajv.js.org/json-schema.html">ajv JSON schema validator</a>. This can be used on json columns as well as any other column type.</p>
<p>Custom validators receive <code>value</code> and a metadata object with <code>table</code>, <code>column</code>, <code>property</code>, and <code>isInsert</code>.</p>

<sub>📄 map.ts</sub>
```ts
import orange from 'orange-orm';

interface Pet {
    name: string;
    kind: string;
}

let petSchema = {
    "properties": {
        "name": { "type": "string" },
        "kind": { "type": "string" }
    }
};

function validateName(value?: string, meta: { table: string; column: string; property: string; isInsert: boolean }) {
  if (value && value.length > 10)
    throw new Error(`Length cannot exceed 10 characters in ${meta.table}.${meta.column}`);
}

const map = orange.map(x => ({
    demo: x.table('demo').map(x => ({
      id: x.column('id').uuid().primary().notNullExceptInsert(),
      name: x.column('name').string().validate(validateName),
      pet: x.column('pet').jsonOf<Pet>().JSONSchema(petSchema)
  }))
}));

export default map;
```
<sub>📄 map.js</sub>
```js
import orange from 'orange-orm';

/**
 * @typedef {Object} Pet
 * @property {string} name - The name of the pet.
 * @property {string} kind - The kind of pet
 */

/** @type {Pet} */
let pet;

let petSchema = {
    "properties": {
        "name": { "type": "string" },
        "kind": { "type": "string" }
    }
};

function validateName(value, meta) {
  if (value && value.length > 10)
    throw new Error(`Length cannot exceed 10 characters in ${meta.table}.${meta.column}`);
}

const map = orange.map(x => ({
    demo: x.table('demo').map(x => ({
      id: x.column('id').uuid().primary().notNullExceptInsert(),
      name: x.column('name').string().validate(validateName),
      pet: x.column('pet').jsonOf(pet).JSONSchema(petSchema)
  }))
}));

export default map;
```
</details>

<details id="composite-keys"><summary><strong>Composite keys</strong></summary>
<p>A composite key is defined by marking multiple columns as primary keys. This is done using the ".primary()"" method on each column that is part of the composite key.

Consider a scenario where we have orders and order lines, and each order line is uniquely identified by combining the order type, order number, and line number.</p>

```javascript
import orange from 'orange-orm';

const map = orange.map(x => ({
  order: x.table('_order').map(({ column }) => ({
    orderType: column('orderType').string().primary().notNull(),
    orderNo: column('orderNo').numeric().primary().notNull(),
    orderDate: column('orderDate').date().notNull(),
  })),

  orderLine: x.table('orderLine').map(({ column }) => ({
    orderType: column('orderType').string().primary().notNull(),
    orderNo: column('orderNo').numeric().primary().notNull(),
    lineNo: column('lineNo').numeric().primary().notNull(),
    product: column('product').string(),
  }))
})).map(x => ({
  order: x.order.map(v => ({
    lines: v.hasMany(x.orderLine).by('orderType', 'orderNo'),
  }))
}));

export default map;
```
</details>


<details id="column-discriminators"><summary><strong>Column discriminators</strong></summary>
<p>Column discriminators are used to distinguish between different types of data in the same table. Think of them as labels that identify whether a record is one category or another.
In the example, the <strong>client_type</strong> column serves as the discriminator that labels records as <strong>customer</strong> or <strong>vendor</strong> in the 'client' table. On inserts, the column will automatically be given the correct discriminator value. Similarly, when fetching and deleting, the discrimiminator will be added to the WHERE clause.</p>

```javascript
import orange from 'orange-orm';

const map = orange.map(x => ({
  customer: x.table('client').map(({ column }) => ({
    id: column('id').numeric().primary(),
    name: column('name').string()
  })).columnDiscriminators(`client_type='customer'`),

  vendor: x.table('client').map(({ column }) => ({
    id: column('id').numeric().primary(),
    name: column('name').string()
  })).columnDiscriminators(`client_type='vendor'`),
}));

export default map;
```
</details>

<details id="formula-discriminators"><summary><strong>Formula discriminators</strong></summary>
<p>Formula discriminators are used to distinguish between different types of data in the same table. They differ from column discriminators by using a logical expression rather than a static value in a column.

In the example below, the formula discriminator categorize bookings into <strong>customerBooking</strong> and <strong>internalBooking</strong> within the same <strong>booking</strong> table. The categorization is based on the value of the <strong>booking_no</strong> column. For <strong>customerBooking</strong>, records are identified where the booking number falls within the range of 10000 to 99999. For <strong>internalBooking</strong>, the range is between 1000 to 9999. These conditions are utilized during fetch and delete operations to ensure that the program interacts with the appropriate subset of records according to their booking number. Unlike column discriminators, formula discriminators are not used during insert operations since they rely on existing data to evaluate the condition.

The <strong><i>'@this'</strong></i> acts as a placeholder within the formula. When Orange constructs a query, it replaces <strong>'@this'</strong> with the appropriate alias for the table being queried. This replacement is crucial to avoid ambiguity, especially when dealing with joins with ambigious column names.</p>

```javascript
import orange from 'orange-orm';


const map = orange.map(x => ({
  customerBooking: x.table('booking').map(({ column }) => ({
    id: column('id').uuid().primary(),
    bookingNo: column('booking_no').numeric()
  })).formulaDiscriminators('@this.booking_no between 10000 and 99999'),

  internalBooking: x.table('booking').map(({ column }) => ({
    id: column('id').uuid().primary(),
    bookingNo: column('booking_no').numeric()
  })).formulaDiscriminators('@this.booking_no between 1000 and 9999'),
}));

export default map;
```
</details>

<details><summary><strong>Raw sql queries</strong></summary>
<p>You can employ raw SQL queries directly to fetch rows from the database, bypassing the ORM (Object-Relational Mapper). It is important to note that due to security precautions aimed at preventing SQL injection attacks, using raw SQL filters directly via browser inputs is not allowed. Attempting to do so will result in an HTTP status 403 (Forbidden) being returned.</p>

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const query = {
    sql: 'select * from customer where name like ?',
    parameters: ['%arry']
  };

  const rows = await db.query(query)
}
```
</details>

<details id="sqlite-user-defined-functions"><summary><strong>SQLite user-defined functions</strong></summary>

You can register custom SQLite functions on the connection using `db.function(name, fn)`.

The `fn` argument is your user-defined callback:
- It is invoked by SQLite every time the SQL function is called.
- Callback arguments are positional and match the SQL call (for example, `my_fn(a, b)` maps to `(a, b)`).
- Return a SQLite-compatible scalar value (for example text, number, or `null`).
- Throwing inside the callback fails the SQL statement.

`db.function(...)` is sync-only in Node and Deno, but can be async or sync in Bun.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

await db.function('add_prefix', (text, prefix) => `${prefix}${text}`);

const rows = await db.query(
  "select id, name, add_prefix(name, '[VIP] ') as prefixedName from customer"
);
```

If you need the function inside a transaction, register it within the transaction callback to ensure it is available on that connection.

```javascript
await db.transaction(async (db) => {
  await db.function('add_prefix', (text, prefix) => `${prefix}${text}`);
  return db.query(
    "select id, name, add_prefix(name, '[VIP] ') as prefixedName from customer"
  );
});
```

`db.function(...)` is available on direct SQLite connections (for example `map.sqlite(...)`) and not through `map.http(...)`.
</details>

<details id="aggregates"><summary><strong>Aggregate functions</strong></summary>

You can count records and aggregate numerical columns.  This can either be done across rows or separately for each row.
Supported functions include:
- count
- sum
- min
- max
- avg

__On each row__
In this example, we are counting the number of lines on each order.  This is represented as the property <i>numberOfLines</i>. You can name these aggregated properties whatever you want.
You can also elevate associated data to the a parent level for easier access. In the example below, <i>balance</i> of the customer is elevated to the root level.

```javascript
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {
  const orders = await db.order.getMany({
    numberOfLines: x => x.count(x => x.lines.id),
    totalAmount: x => x.sum(x => lines.amount),
    balance: x => x.customer.balance
  });
}
```
__Across all rows__
The aggregate function effeciently groups data together.
In this particular example , for each customer, it counts the number of lines associated with their orders and calculates the total amount of these lines.
Under the hood, it will run an sql group by customerId and customerName.
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getAggregates();

async function getAggregates() {
  const orders = await db.order.aggregate({
    where: x => x.orderDate.greaterThan(new Date(2022, 0, 11, 9, 24, 47)),
    customerId: x => x.customerId,
    customerName: x => x.customer.name,
    numberOfLines: x => x.count(x => x.lines.id),
    totals: x => x.sum(x => lines.amount)
  });
}
```

__Count__
For convenience, you can use the <i>count</i> directly on the table instead of using the aggregated query syntax.
```javascript
import map from './map';
const db = map.sqlite('demo.db');

getCount();

async function getCount() {
  const filter = db.order.lines.any(
    line => line.product.contains('broomstick')
  );
  const count = await db.order.count(filter);
  console.log(count); //2
}
```
</details>

<details><summary><strong>Excluding sensitive data</strong></summary>
<p>To secure your application by preventing sensitive data from being serialized and possibly leaked, you can use the <strong>serializable(false)</strong> attribute on certain fields within your database schema. Here, the serializable(false) attribute has been applied to the balance column, indicating that this field will not be serialized when a record is converted to a JSON string.</p>

<sub>📄 map.ts</sub>

```ts
import orange from 'orange-orm';

const map = orange.map(x => ({
  customer: x.table('customer').map(({ column }) => ({
    id: column('id').numeric().primary().notNullExceptInsert(),
    name: column('name').string(),
    balance: column('balance').numeric().serializable(false),
    isActive: column('isActive').boolean(),
  }))
}));

export default map;
```
<sub>📄 sensitive.ts</sub>

```ts
import map from './map';
const db = map.sqlite('demo.db');

getRows();

async function getRows() {

  const george = await db.customer.insert({
    name: 'George',
    balance: 177,
    isActive: true
  });

  console.dir(JSON.stringify(george), {depth: Infinity});
  //note that balance is excluded:
  //'{"id":1,"name":"George","isActive":true}'
}
```
</details>

<details><summary><strong>Logging</strong></summary>
<p>You enable logging by listening to the query event on the `orange` object. During this event, both the SQL statement and any associated parameters are logged. The logged output reveals the sequence of SQL commands executed, offering developers a transparent view into database operations, which aids in debugging and ensures data integrity.</p>

```javascript
import orange from 'orange-orm';
import map from './map';
const db = map.sqlite('demo.db');

orange.on('query', (e) => {
  console.log(e.sql);
  if (e.parameters.length > 0)
    console.log(e.parameters);
});

updateRow();

async function updateRow() {
  const order = await db.order.getById(2, {
    lines: true
  });
  order.lines.push({
    product: 'broomstick',
    amount: 300,
  });

  await order.saveChanges();
}
```

output:
```bash
select  _order.id as s_order0,_order.orderDate as s_order1,_order.customerId as s_order2 from _order _order where _order.id=2 order by _order.id limit 1
select  orderLine.id as sorderLine0,orderLine.orderId as sorderLine1,orderLine.product as sorderLine2,orderLine.amount as sorderLine3 from orderLine orderLine where orderLine.orderId in (2) order by orderLine.id
BEGIN
select  _order.id as s_order0,_order.orderDate as s_order1,_order.customerId as s_order2 from _order _order where _order.id=2 order by _order.id limit 1
INSERT INTO orderLine (orderId,product,amount) VALUES (2,?,300)
[ 'broomstick' ]
SELECT id,orderId,product,amount FROM orderLine WHERE rowid IN (select last_insert_rowid())
select  orderLine.id as sorderLine0,orderLine.orderId as sorderLine1,orderLine.product as sorderLine2 from orderLine orderLine where orderLine.orderId in (2) order by orderLine.id
COMMIT
```

</details>

<details><summary><strong>What it is not</strong></summary>
<p>
<ul>
  <li><strong>It is not about migrations</strong> <p>The allure of ORMs handling SQL migrations is undeniably attractive and sweet. However, this sweetness can become painful. Auto-generated migration scripts might not capture all nuances. Using dedicated migration tools separate from the ORM or manually managing migrations might be the less painful route in the long run.  Orange aim for database agnosticism. And when you're dealing with migrations, you might want to use features specific to a database platform. However, I might consider adding support for (non-auto-generated) migrations at a later point. But for now, it is not on the roadmap.</p></li>
  <li><strong>It is not about NoSql databases</strong> <p>Applying ORMs to NoSQL, which inherently diverges from the relational model, can lead to data representation mismatches and a loss of specialized NoSQL features. Moreover, the added ORM layer can introduce performance inefficiencies, complicate debugging, and increase maintenance concerns. Given the unique capabilities of each NoSQL system, crafting custom data access solutions tailored to specific needs often provides better results than a generalized ORM approach.</p></li>
  <li><strong>It is not about GraphQL</strong> <p>Orange, already supports remote data operations via HTTP, eliminating the primary need for integrating GraphQL. Orange's built-in safety mechanisms and tailored optimization layers ensure secure and efficient data operations, which might be compromised by adding GraphQL. Furthermore, Orange's inherent expressivity and powerful querying capabilities could be overshadowed by the introduction of GraphQL. Integrating GraphQL could introduce unnecessary complexity, potential performance overhead, and maintenance challenges, especially as both systems continue to evolve. Therefore, considering Orange's robust features and design, supporting GraphQL might not offer sufficient advantages to warrant the associated complications. </p></li>
</ul>

</p>
</details>

### [Changelog](https://github.com/alfateam/orange-orm/blob/master/docs/changelog.md)
### [Code of Conduct](https://github.com/alfateam/orange-orm/blob/master/docs/CODE_OF_CONDUCT.md)
<!--
How to setup code coverage
https://github.com/nystudio107/rollup-plugin-critical/blob/master/package.json
https://dev.to/thejaredwilcurt/coverage-badge-with-github-actions-finally-59fa -->
