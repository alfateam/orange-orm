const createPatch = require('./createPatch');
const stringify = require('./stringify');
const cloneFromDb = require('./cloneFromDb');
const netAdapter = require('./netAdapter');
const toKeyPositionMap = require('./toKeyPositionMap');
const rootMap = new WeakMap();
const fetchingStrategyMap = new WeakMap();
const targetKey = Symbol();
const syncSnapshotRead = require('./syncSnapshotRead');
const map = require('./clientMap');
const clone = require('rfdc/default');
const createHttpInterceptor = require('./httpInterceptor');
const flags = require('../flags');
const newSyncClient = require('./syncClient');
const rowGraph = require('../sync/rowGraph');
const { ensureLocalSchemaReadySymbol } = newSyncClient;
const { runSyncWrite } = require('../sync/writeGate');
const {
	createSyncTransactionContext,
	flushSyncTransactionContext,
	registerSyncOperationMemory,
	serializeSyncPayload,
	setSyncTransactionContext
} = require('../sync/operationContext');
const { isAdHocRelation, newAdHocRelation, ownerScopeMarker } = require('../adHocRelation');
const adHocFactoryMarker = '__rdbAdHocFactory';
const columnScopeMarker = '__rdbColumnScope';
const { advisoryLock: acquireAdvisoryLock } = require('../advisoryLock');

function rdbClient(options = {}) {
	flags.useLazyDefaults = false;
	if (options.pg)
		options = { db: options };
	let transaction = options.transaction;
	let _reactive = options.reactive;
	let providers = options.providers || {};
	let baseUrl = options.db;
	const commandHandlers = options.commandHandlers || options.commands || {};
	if (typeof providers === 'function')
		baseUrl = typeof options.db === 'function' ? providers(options.db) : options.db;
	const httpInterceptor = createHttpInterceptor();
	const syncOwner = resolveImmediateDb(baseUrl);
	let closing;
	let closed = false;

	function client(_options = {}) {
		if (_options.pg)
			_options = { db: _options };
		return rdbClient({ ...options, ..._options });
	}

	client.reactive = (cb => _reactive = cb);
	client.map = map.bind(null, client);
	Object.defineProperty(client, 'metaData', {
		get: getMetaData,
		enumerable: true,
		configurable: false
	});
	client.interceptors = httpInterceptor;
	client.createPatch = _createPatch;
	client.table = table;
	client.or = column('or');
	client.and = column('and');
	client.not = column('not');
	client.filter = {
		or: client.or,
		and: client.and,
		not: client.not,
		toJSON: function() {
			return;
		}
	};
	client.query = query;
	client.function = sqliteFunction;
	client.transaction = runInTransaction;
	client.syncCommand = syncCommand;
	client.defineCommands = defineCommands;
	client.__commands = commandHandlers;
	client.commands = new Proxy({}, {
		get(_target, property) {
			if (typeof property !== 'string')
				return undefined;
			return syncCommand.bind(null, property);
		}
	});
	if (transaction && typeof baseUrl !== 'string')
		client.advisoryLock = advisoryLock;
	client.db = baseUrl;
	client.mssql = onProvider.bind(null, 'mssql');
	client.mssqlNative = onProvider.bind(null, 'mssqlNative');
	client.pg = onProvider.bind(null, 'pg');
	client.pglite = onProvider.bind(null, 'pglite');
	client.postgres = onProvider.bind(null, 'postgres');
	client.d1 = onProvider.bind(null, 'd1');
	client.sqlite = onProvider.bind(null, 'sqlite');
	client.sqliteOPFS = onProvider.bind(null, 'sqliteOPFS');
	client.sap = onProvider.bind(null, 'sap');
	client.oracle = onProvider.bind(null, 'oracle');
	client.http = onProvider.bind(null, 'http');//todo
	client.mysql = onProvider.bind(null, 'mysql');
	client.mariadb = onProvider.bind(null, 'mariadb');
	client.express = express;
	client.hono = hono;
	client.close = close;

	function close() {
		if (closing) return closing;
		closing = (async () => {
			let failure;
			try {
				if (typeof client.syncClient.close === 'function') await client.syncClient.close();
				else if (typeof client.syncClient.stop === 'function') await client.syncClient.stop();
			} catch (error) { failure = error; }
			try {
				const db = await getDb();
				if (db && typeof db.end === 'function') await db.end();
			} catch (error) { failure ||= error; }
			finally { closed = true; }
			if (failure) throw failure;
		})();
		return closing;
	}

	function onProvider(name, ...args) {
		let db = providers[name].apply(null, args);
		return client({ db });
	}

	if (options.tables) {
		// for (let name in options.tables) {
		// 	client[name] = table(options.tables[name], name, { ...readonly, ...clone(options[name]) });
		// }
		client.tables = options.tables;
		// return client;
	}
	client.syncClient = options.syncClient
		? options.syncClient
		: syncOwner && typeof syncOwner.__createSyncClient === 'function'
			? syncOwner.__createSyncClient(client, getDb, httpInterceptor)
			: newSyncClient(client, getDb, httpInterceptor);
	if (syncOwner && typeof syncOwner.__orangeDualSyncAttachSyncClient === 'function')
		syncOwner.__orangeDualSyncAttachSyncClient(client.syncClient, client, httpInterceptor);
	if (syncOwner && typeof syncOwner.__orangeDualSyncWarmManifest === 'function')
		void syncOwner.__orangeDualSyncWarmManifest();
	let localSchemaReadySkipped = false;
	// else {
	let handler = {
		get(_target, property,) {
			if (property === 'advisoryLock')
				return client.advisoryLock;
			if (property in client)
				return Reflect.get(...arguments);
			else {
				const readonly = { readonly: options.readonly, concurrency: options.concurrency };
				return table(options?.tables?.[property] || baseUrl, property, { ...readonly, ...clone(options[property]) });
			}
		}

	};
	const clientProxy = new Proxy(client, handler);
	return clientProxy;
	// }

	function getMetaData() {
		const result = { readonly: options.readonly, concurrency: options.concurrency };
		for (let name in options.tables) {
			result[name] = getMetaDataTable(options.tables[name], inferOptions(options, name));
		}
		return result;
	}

	function inferOptions(defaults, property) {
		const parent = {};
		if ('readonly' in defaults)
			parent.readonly = defaults.readonly;
		if ('concurrency' in defaults)
			parent.concurrency = defaults.concurrency;
		return { ...parent, ...(defaults[property] || {}) };
	}


	function getMetaDataTable(table, options) {
		const result = {};
		for (let i = 0; i < table._columns.length; i++) {
			const name = table._columns[i].alias;
			result[name] = inferOptions(options, name);
		}
		for (let name in table._relations) {
			if (!isJoinRelation(name, table))
				result[name] = getMetaDataTable(table._relations[name].childTable, inferOptions(options, name));
		}

		return result;

		function isJoinRelation(name, table) {
			return table[name] && table[name]._relation.columns;
		}
	}

	async function query() {
		if (closed) throw new Error('Database closed.');
		const adapter = netAdapter(baseUrl, undefined, { tableOptions: { db: baseUrl, transaction } });
		return adapter.query.apply(null, arguments);
	}

	async function sqliteFunction() {
		if (closed) throw new Error('Database closed.');
		const adapter = netAdapter(baseUrl, undefined, { tableOptions: { db: baseUrl, transaction } });
		return adapter.sqliteFunction.apply(null, arguments);
	}

	async function syncCommand(name, args) {
		validateSyncCommandName(name);
		const normalizedArgs = normalizeSyncCommandArgs(args);
		const db = await getDb();
		if (db && (db.__sqliteSync || db.__orangeDbWorkerClient)) {
			const body = stringify({
				name,
				args: normalizedArgs
			});
			const adapter = netAdapter(baseUrl, undefined, { tableOptions: { db: baseUrl, transaction } });
			await adapter.syncCommand(body);
			return;
		}
		if (typeof db === 'string') {
			const body = stringify({
				name,
				args: normalizedArgs
			});
			const adapter = netAdapter(baseUrl, undefined, { tableOptions: { db: baseUrl, transaction } });
			await adapter.syncCommand(body);
			return;
		}
		await executeCommand(name, normalizedArgs);
	}

	async function executeCommand(name, args) {
		const fn = commandHandlers[name];
		if (typeof fn !== 'function')
			throw new Error(`Command "${name}" is not registered`);
		if (transaction) {
			await transaction(async (context) => {
				const tx = client({ transaction: (innerFn) => innerFn(context) });
				await fn(tx, args);
			});
			return;
		}
		await client.transaction(async (tx) => {
			await fn(tx, args);
		});
	}

	function defineCommands(contractOrHandlers, handlers) {
		return handlers || contractOrHandlers;
	}

	function validateSyncCommandName(name) {
		if (typeof name !== 'string' || name.length === 0)
			throw new Error('Sync command requires a command name');
	}

	function normalizeSyncCommandArgs(args) {
		try {
			if (args === undefined)
				return null;
			return JSON.parse(JSON.stringify(args));
		}
		catch (_e) {
			throw new Error('Sync command arguments must be JSON serializable');
		}
	}

	async function advisoryLock(key) {
		if (!transaction || transaction.done)
			throw new Error('advisoryLock requires an active local transaction');
		const db = await getDb();
		if (!db || typeof db === 'string' || !db.createTransaction)
			throw new Error('advisoryLock is not supported through http');
		await transaction(context => acquireAdvisoryLock(context, key, options.tables));
	}

	function express(arg) {
		if (providers.express) {
			return providers.express(client, { ...options, ...arg }, arg || {});
		}
		else
			throw new Error('Cannot host express clientside');
	}

	function hono(arg) {
		if (providers.hono) {
			return providers.hono(client, { ...options, ...arg });
		}
		else
			throw new Error('Cannot host hono clientside');
	}



	function _createPatch(original, modified, ...restArgs) {
		if (!Array.isArray(original)) {
			original = [original];
			modified = [modified];
		}
		let args = [original, modified, ...restArgs];
		return createPatch(...args);
	}

	async function getDb() {
		if (closed) throw new Error('Database closed.');
		let db = baseUrl;
		if (typeof db === 'function') {
			let dbPromise = db();
			if (dbPromise.then)
				db = await dbPromise;
			else
				db = dbPromise;
		}

		return db;
	}

	function resolveImmediateDb(db) {
		if (typeof db !== 'function')
			return db;
		const resolved = db();
		return resolved && typeof resolved.then !== 'function'
			? resolved
			: db;
	}

	async function ensureLocalSchemaReady() {
		if (closed) throw new Error('Database closed.');
		if (transaction)
			return;
		if (localSchemaReadySkipped)
			return;
		// Use the same resolved owner as sync initialization. A lazy provider
		// must not make local reads depend on the network sync worker.
		const ensureReadyOwner = syncOwner && typeof syncOwner[ensureLocalSchemaReadySymbol] === 'function'
			? syncOwner
			: client.syncClient;
		const ensureReady = ensureReadyOwner && ensureReadyOwner[ensureLocalSchemaReadySymbol];
		if (typeof ensureReady !== 'function') {
			localSchemaReadySkipped = true;
			return;
		}
		const result = await ensureReady.call(ensureReadyOwner);
		if (result && result.skipped)
			localSchemaReadySkipped = true;
	}

	async function runInTransaction(fn, _options) {
		await ensureLocalSchemaReady();
		_options = normalizeTransactionOptions(_options);
		let db = await getDb();
		if (!db.createTransaction)
			throw new Error('Transaction not supported through http');
		return runSyncWrite(db, _options, async () => {
			const transaction = db.createTransaction(_options);
			const syncContext = createSyncTransactionContext();
			let operationMetadata;

			try {
				await attachSyncContextToTransaction(transaction, syncContext);
				const nextClient = client({ transaction });
				const result = await fn(nextClient, syncContext);
				operationMetadata = await flushSyncContextOnTransaction(transaction, syncContext);
				transaction.done = true;
				await transaction(transaction.commit);
				if (operationMetadata && operationMetadata.operationName)
					registerSyncOperationMemory(operationMetadata.mutationId, syncContext.memory, client.syncClient);
				return result;
			}
			catch (e) {
				await transaction(transaction.rollback.bind(null, e));
				throw e;
			}
			finally {
				transaction.done = true;
			}
		});
	}

	function normalizeTransactionOptions(options) {
		if (!options || options !== Object(options))
			return options;
		if (options.suppressSyncOutbox && options.priority === undefined)
			return { ...options, priority: 1 };
		return options;
	}

	async function attachSyncContextToTransaction(transaction, syncContext) {
		if (typeof transaction.setSyncContext === 'function') {
			await transaction.setSyncContext(serializeSyncPayload(syncContext.context));
			return;
		}
		await transaction((context) => {
			setSyncTransactionContext(context, syncContext);
		});
	}

	async function flushSyncContextOnTransaction(transaction, syncContext) {
		if (typeof transaction.flushSyncContext === 'function')
			return transaction.flushSyncContext(serializeSyncPayload(syncContext.context));
		return transaction((context) => flushSyncTransactionContext(context));
	}

	function table(url, tableName, tableOptions) {
		tableOptions = tableOptions || {};
		tableOptions = { db: baseUrl, ...tableOptions, transaction, syncTableName: tableName };
		Object.defineProperty(tableOptions, 'tables', { value: options.tables, enumerable: false });
		Object.defineProperty(tableOptions, 'tableConfigs', { value: options, enumerable: false });
		let meta;
		getMany.plain = fetchMany.bind(null, false);
		getOne.plain = fetchOne.bind(null, false);
		getById.plain = fetchById.bind(null, false);
		let c = {
			count,
			getMany,
			aggregate: groupBy,
			distinct,
			getAll,
			getOne,
			getById,
			proxify,
			update,
			replace,
			updateChanges,
			insert,
			insertAndForget,
			delete: _delete,
			deleteCascade,
			patch,
			rowType,
			rowsType,
			tsType,
			expand,
			many: adHoc.bind(null, 'many'),
			one: adHoc.bind(null, 'one'),
		};


		let handler = {
			get(_target, property,) {
				if (property === syncSnapshotRead)
					return getManyCore;
				if (property === 'syncById')
					return syncOwner && syncOwner.__sqliteSync ? syncById : undefined;
				if (property in c)
					return Reflect.get(...arguments);
				else
					return column(property);
			}

		};
		let _table = new Proxy(c, handler);
		return _table;

		function expand() {
			return c;
		}

		function tsType() {
			return undefined;
		}

		function rowType() {
			return undefined;
		}

		function rowsType() {
			return undefined;
		}

		function adHoc(kind, strategy = {}) {
			return newAdHocRelation(kind, tableName, serializeAdHocStrategy(strategy));
		}

		function serializeAdHocStrategy(_strategy, path = '') {
			if (!_strategy || typeof _strategy !== 'object' || Array.isArray(_strategy))
				return _strategy;
			if (isAdHocRelation(_strategy)) {
				if (!_strategy[adHocFactoryMarker])
					throw new Error('Ad-hoc relations must be returned by a fetch strategy function');
				return _strategy;
			}

			const strategy = { ..._strategy };
			for (let name in strategy) {
				if (isAdHocRelation(strategy[name])) {
					if (!strategy[name][adHocFactoryMarker])
						throw new Error('Ad-hoc relations must be returned by a fetch strategy function');
					continue;
				}
				if (name === 'where' && typeof strategy[name] === 'function') {
					strategy[name] = column(path + 'where')(strategy[name]);
				}
				else if (typeof strategy[name] === 'function')
					strategy[name] = aggregate(path, strategy[name], adHocStrategyContext());
				else
					strategy[name] = serializeAdHocStrategy(strategy[name], path + name + '.');
			}
			return strategy;
		}

		async function getAll() {
			let _getMany = getMany.bind(null, undefined);
			return _getMany.apply(null, arguments);
		}

		function getMany(...args) {
			return fetchMany(true, ...args);
		}

		async function fetchMany(tracked, _, strategy, ...rest) {
			let metaPromise = getMeta();
			if (looksLikeFetchStrategy(_) && (strategy === undefined || !looksLikeFetchStrategy(strategy))) {
				let meta = await metaPromise;
				if (!isPrimaryKeyObject(meta, _)) {
					let _strategy = _;
					_ = strategy;
					strategy = _strategy;
				}
			}
			strategy = extractFetchingStrategy({}, strategy);
			strategy = negotiateWhereSingle(strategy);
			let args = [_, strategy, ...rest];
			const [rows] = await Promise.all([getManyCore.apply(null, args), metaPromise]);
			return tracked ? proxify(rows, strategy, true) : rows;
		}

		async function groupBy(strategy) {
			return executeGroupBy('aggregate', strategy);
		}

		async function distinct(strategy) {
			return executeGroupBy('distinct', strategy);
		}

		async function executeGroupBy(path, strategy) {
			await ensureLocalSchemaReady();
			let args = negotiateGroupBy(null, strategy);
			let body = stringify({
				path,
				args
			});
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			return adapter.post(body);
		}

		async function count(_) {
			await ensureLocalSchemaReady();
			let args = [_].concat(Array.prototype.slice.call(arguments).slice(1));
			let body = stringify({
				path: 'count',
				args
			});
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			return adapter.post(body);
		}

		function isRawFilter(value) {
			return value && typeof value === 'object'
				&& (typeof value.sql === 'string' || typeof value.sql === 'function');
		}

		function looksLikeFetchStrategy(value) {
			if (!value || typeof value !== 'object' || Array.isArray(value))
				return false;
			if (isRawFilter(value))
				return false;
			if (Object.keys(value).length === 0)
				return true;
			if ('where' in value || 'orderBy' in value || 'limit' in value || 'offset' in value || 'forUpdate' in value || 'skipLocked' in value)
				return true;
			for (let key in value) {
				const v = value[key];
				if (typeof v === 'boolean' || typeof v === 'function')
					return true;
				if (v && typeof v === 'object' && !Array.isArray(v))
					return true;
			}
			return false;
		}

		function isPrimaryKeyObject(meta, value) {
			if (!value || typeof value !== 'object' || Array.isArray(value))
				return false;
			if (isRawFilter(value))
				return false;
			const keyNames = meta?.keys?.map(key => key.name);
			if (!keyNames || keyNames.length === 0)
				return false;
			const keys = Object.keys(value);
			if (keys.length === 0)
				return false;
			for (let i = 0; i < keys.length; i++) {
				const key = keys[i];
				if (!keyNames.includes(key))
					return false;
				const val = value[key];
				if (typeof val === 'function')
					return false;
				if (val && typeof val === 'object' && !(val instanceof Date))
					return false;
			}
			return true;
		}

		function normalizeGetOneArgs(meta, filter, strategy) {
			if (looksLikeFetchStrategy(filter) && (strategy === undefined || !looksLikeFetchStrategy(strategy))) {
				if (!isPrimaryKeyObject(meta, filter))
					return { filter: strategy, strategy: filter };
			}
			return { filter, strategy };
		}

		function getOne(...args) {
			return fetchOne(true, ...args);
		}

		async function fetchOne(tracked, filter, strategy, ...rest) {
			let metaPromise = getMeta();
			let meta = await metaPromise;
			let normalized = normalizeGetOneArgs(meta, filter, strategy);
			filter = normalized.filter;
			strategy = extractFetchingStrategy({}, normalized.strategy);
			strategy = negotiateWhereSingle(strategy);
			let _strategy = { ...strategy, ...{ limit: 1 } };
			let args = [filter, _strategy, ...rest];
			let rows = await getManyCore.apply(null, args);
			if (rows.length === 0)
				return;
			return tracked ? proxify(rows[0], strategy, true) : rows[0];
		}

		function getById(...args) {
			return fetchById(true, ...args);
		}

		async function fetchById(tracked, ...idArgs) {
			if (idArgs.length === 0)
				return;
			let meta = await getMeta();
			let keyFilter = client.filter;
			for (let i = 0; i < meta.keys.length; i++) {
				let keyName = meta.keys[i].name;
				let keyValue = idArgs[i];
				keyFilter = keyFilter.and(_table[keyName].eq(keyValue));
			}
			let args = [keyFilter, ...idArgs.slice(meta.keys.length)];
			return fetchOne(tracked, ...args);
		}

		async function syncById(...args) {
			const db = await getDb();
			if (!db || !db.__sqliteSync)
				throw new Error('syncById requires a database configured with sync.');
			const keyCount = options.tables[tableName]._primaryColumns.length;
			if (args.length < keyCount || args.length > keyCount + 1)
				throw rowGraph.invalid('supply the primary key followed by an optional strategy.');
			const plan = rowGraph.planGraph(options.tables, tableName, args[keyCount]);
			const pk = args.slice(0, keyCount);
			rowGraph.validateKey(plan, pk);
			return client.syncClient.syncRow({ table: tableName, pk, strategy: plan.strategy });
		}

		async function getManyCore() {
			await ensureLocalSchemaReady();
			let args = Array.prototype.slice.call(arguments);
			let body = stringify({
				path: 'getManyDto',
				args
			});
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			return adapter.post(body);
		}

		function negotiateWhereSingle(_strategy, path = '') {
			if (typeof _strategy !== 'object' || _strategy === null)
				return _strategy;
			if (isAdHocRelation(_strategy)) {
				if (!_strategy[adHocFactoryMarker])
					throw new Error('Ad-hoc relations must be returned by a fetch strategy function');
				return _strategy;
			}

			if (Array.isArray(_strategy)) {
				return _strategy.map(item => negotiateWhereSingle(item, path));
			}

			const strategy = { ..._strategy };
			for (let name in _strategy) {
				if (name === 'where' && typeof strategy[name] === 'function')
					strategy.where = column(path + 'where')(strategy.where); // Assuming `column` is defined elsewhere.
				else if (typeof strategy[name] === 'function') {
					strategy[name] = aggregate(path, strategy[name], adHocStrategyContext());
				}
				else
					strategy[name] = negotiateWhereSingle(_strategy[name], path + name + '.');
			}
			return strategy;
		}

		function adHocStrategyContext() {
			return {
				db: clientProxy,
				root: tableProxy('$root.')
			};
		}



		function negotiateGroupBy(_, strategy, ...rest) {
			const args = Array.prototype.slice.call(arguments);
			if (strategy)
				return [_, where(strategy), ...rest];
			else
				return args;

			function where(_strategy, path = '') {
				if (typeof _strategy !== 'object' || _strategy === null)
					return _strategy;

				if (Array.isArray(_strategy)) {
					return _strategy.map(item => where(item, path));
				}

				const strategy = { ..._strategy };
				for (let name in _strategy) {
					if (name === 'where' && typeof strategy[name] === 'function')
						strategy.where = column(path + 'where')(strategy.where); // Assuming `column` is defined elsewhere.
					else if (typeof strategy[name] === 'function') {
						strategy[name] = groupByAggregate(path, strategy[name]);
					}
					else
						strategy[name] = where(_strategy[name], path + name + '.');
				}
				return strategy;
			}

		}





		async function _delete() {
			await ensureLocalSchemaReady();
			let args = Array.prototype.slice.call(arguments);
			let body = stringify({
				path: 'delete',
				args
			});
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			return adapter.post(body);
		}

		async function deleteCascade() {
			await ensureLocalSchemaReady();
			let args = Array.prototype.slice.call(arguments);
			let body = stringify({
				path: 'deleteCascade',
				args
			});
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			return adapter.post(body);
		}

		async function update(_row, _where, strategy) {
			await ensureLocalSchemaReady();
			let args = [_row, negotiateWhereSingle(_where), negotiateWhereSingle(strategy)];
			let body = stringify({
				path: 'update',
				args
			});
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			const result =  await adapter.post(body);
			if (strategy)
				return proxify(result, strategy);
		}

		async function replace(_row, strategy) {
			await ensureLocalSchemaReady();
			let args = [_row, negotiateWhereSingle(strategy)];
			let body = stringify({
				path: 'replace',
				args
			});
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			const result =  await adapter.post(body);
			if (strategy)
				return proxify(result, strategy);
		}

		async function updateChanges(rows, oldRows, ...rest) {
			const concurrency = undefined;
			const args = [concurrency].concat(rest);
			if (Array.isArray(rows)) {
				const proxy = await getMany.apply(null, [rows, ...rest]);
				proxy.splice.apply(proxy, [0, proxy.length, ...rows]);
				await proxy.saveChanges.apply(proxy, args);
				return proxy;
			}
			else {
				let proxy = proxify([oldRows], args[0]);
				proxy.splice.apply(proxy, [0, 1, rows]);
				await proxy.saveChanges.apply(proxy, args);
				return proxify(proxy[0], args[0]);
			}
		}

		async function insert(rows, ...rest) {
			const concurrency = undefined;
			const args = [concurrency].concat(rest);
			if (Array.isArray(rows)) {
				let proxy = proxify([], rest[0]);
				proxy.splice.apply(proxy, [0, 0, ...rows]);
				await proxy.saveChanges.apply(proxy, args);
				return proxy;
			}
			else {
				let proxy = proxify([], args[0]);
				proxy.splice.apply(proxy, [0, 0, rows]);
				await proxy.saveChanges.apply(proxy, args);
				return proxify(proxy[0], rest[0]);
			}
		}

		async function insertAndForget(rows) {
			const concurrency = undefined;
			let args = [concurrency, { insertAndForget: true }];
			if (Array.isArray(rows)) {
				let proxy = proxify([], args[0]);
				proxy.splice.apply(proxy, [0, 0, ...rows]);
				await proxy.saveChanges.apply(proxy, args);
			}
			else {
				let proxy = proxify([], args[0]);
				proxy.splice.apply(proxy, [0, 0, rows]);
				await proxy.saveChanges.apply(proxy, args);
			}
		}


		function proxify(itemOrArray, strategy, fast) {
			if (Array.isArray(itemOrArray))
				return proxifyArray(itemOrArray, strategy, fast);
			else
				return proxifyRow(itemOrArray, strategy, fast);
		}

		function proxifyArray(array, strategy, fast) {
			let _array = array;
			const storedStrategy = toStoredFetchStrategy(strategy);
			if (_reactive)
				array = _reactive(array);
			let handler = {
				get(_target, property) {
					if (property === 'toJSON')
						return () => {
							return toJSON(array);
						};
					else if (property === 'save' || property === 'saveChanges')
						return saveArray.bind(null, array);
					else if (property === 'delete')
						return deleteArray.bind(null, array);
					else if (property === 'refresh')
						return refreshArray.bind(null, array);
					else if (property === 'clearChanges')
						return clearChangesArray.bind(null, array);
					else if (property === 'acceptChanges')
						return acceptChangesArray.bind(null, array);
					else if (property === targetKey)
						return _array;
					else
						return Reflect.get.apply(_array, arguments);
				}

			};

			let watcher = onChange(array, () => {
				rootMap.set(array, { json: cloneFromDb(array, fast), strategy: storedStrategy, originalArray: [...array] });
			});
			let innerProxy = new Proxy(watcher, handler);
			if (storedStrategy !== undefined) {
				fetchingStrategyMap.set(array, storedStrategy);
			}
			return innerProxy;
		}

		function proxifyRow(row, strategy, fast) {
			let _row = row;
			const storedStrategy = toStoredFetchStrategy(strategy);
			if (_reactive)
				row = _reactive(row);
			let handler = {
				get(_target, property,) {
					if (property === 'save' || property === 'saveChanges') //call server then acceptChanges
						return saveRow.bind(null, row);
					else if (property === 'delete') //call server then remove from json and original
						return deleteRow.bind(null, row);
					else if (property === 'refresh') //refresh from server then acceptChanges
						return refreshRow.bind(null, row);
					else if (property === 'clearChanges') //refresh from json, update original if present
						return clearChangesRow.bind(null, row);
					else if (property === 'acceptChanges') //remove from json
						return acceptChangesRow.bind(null, row);
					else if (property === 'toJSON')
						return () => {
							return toJSON(row);
						};
					else if (property === targetKey)
						return _row;
					else
						return Reflect.get(...arguments);
				}

			};
			let watcher = onChange(row, () => {
				rootMap.set(row, { json: cloneFromDb(row, fast), strategy: storedStrategy });
			});
			let innerProxy = new Proxy(watcher, handler);
			fetchingStrategyMap.set(row, storedStrategy);
			return innerProxy;
		}

		function toJSON(row, _meta = meta) {
			if (!row)
				return null;
			if (!_meta)
				return row;
			if (Array.isArray(row)) {
				return row.map(x => toJSON(x, _meta));
			}
			let result = {};
			for (let name in row) {
				if (name in _meta.relations)
					result[name] = toJSON(row[name], _meta.relations[name]);
				else if (name in _meta.columns) {
					if (_meta.columns[name].serializable)
						result[name] = row[name];
				}
				else
					result[name] = row[name];
			}
			return result;
		}




		async function getMeta() {
			if (meta)
				return meta;
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			meta = await adapter.get();

			while (hasUnresolved(meta)) {
				meta = parseMeta(meta);
			}
			return meta;

			function parseMeta(meta, map = new Map()) {
				if (typeof meta === 'number') {
					return map.get(meta) || meta;
				}
				map.set(meta.id, meta);
				for (let p in meta.relations) {
					meta.relations[p] = parseMeta(meta.relations[p], map);
				}
				return meta;
			}

			function hasUnresolved(meta, set = new WeakSet()) {
				if (typeof meta === 'number')
					return true;
				else if (set.has(meta))
					return false;
				else {
					set.add(meta);
					return Object.values(meta.relations).reduce((prev, current) => {
						return prev || hasUnresolved(current, set);
					}, false);
				}
			}


		}

		async function saveArray(array, concurrencyOptions, strategy) {
			let deduceStrategy = false;
			let json = rootMap.get(array)?.json;
			if (!json)
				return;
			strategy = extractStrategy({ strategy }, array);
			strategy = extractFetchingStrategy(array, strategy);
			strategy = negotiateWhereSingle(strategy);

			let meta = await getMeta();
			const patch = createPatch(json, array, meta);
			if (patch.length === 0)
				return;
			await ensureLocalSchemaReady();
			let body = stringify({ patch, options: { strategy, ...tableOptions, ...concurrencyOptions, deduceStrategy } });
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			let p = adapter.patch(body);
			if (strategy?.insertAndForget) {
				await p;
				return;
			}

			let updatedPositions = extractChangedRowsPositions(array, patch, meta);
			let insertedPositions = getInsertedRowsPosition(array);
			let { changed, strategy: newStrategy } = await p;
			copyIntoArray(changed, array, [...insertedPositions, ...updatedPositions]);
			rootMap.set(array, {
				json: cloneFromDb(array),
				strategy: toStoredFetchStrategy(newStrategy),
				originalArray: [...array]
			});
		}

		async function patch(patch, concurrencyOptions, strategy) {
			let deduceStrategy = false;
			if (patch.length === 0)
				return;
			await ensureLocalSchemaReady();
			let body = stringify({ patch, options: { strategy: stripAdHocStrategy(strategy), ...tableOptions, ...concurrencyOptions, deduceStrategy } });
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			await adapter.patch(body);
			return;
		}

		function extractChangedRowsPositions(rows, patch, meta) {
			const positions = [];
			const originalSet = new Set(rootMap.get(rows).originalArray);
			const positionsAdded = {};
			const keyPositionMap = toKeyPositionMap(rows, meta);
			for (let i = 0; i < patch.length; i++) {
				const element = patch[i];
				const pathArray = element.path.split('/');
				const position = keyPositionMap[pathArray[1]];
				if (position >= 0 && originalSet.has(rows[position]) && !positionsAdded[position]) {
					positions.push(position);
					positionsAdded[position] = true;
				}
			}
			return positions;
		}

		function getInsertedRowsPosition(array) {
			const positions = [];
			const originalSet = new Set(rootMap.get(array).originalArray);
			for (let i = 0; i < array.length; i++) {
				if (!originalSet.has(array[i]))
					positions.push(i);
			}
			return positions;
		}

		function copyInto(from, to) {
			for (let i = 0; i < from.length; i++) {
				copyValueInto(from[i], to[i]);
			}
		}

		function copyIntoArray(from, to, positions) {
			for (let i = 0; i < from.length; i++) {
				const position = positions[i];
				if (isMergeableObject(to[position]) && isMergeableObject(from[i]))
					copyValueInto(from[i], to[position]);
				else
					to[position] = from[i];
			}
		}

		function copyValueInto(from, to) {
			if (Array.isArray(from) && Array.isArray(to)) {
				const length = Math.min(from.length, to.length);
				for (let i = 0; i < length; i++) {
					if (isMergeableObject(to[i]) && isMergeableObject(from[i]))
						copyValueInto(from[i], to[i]);
					else
						to[i] = from[i];
				}
				if (from.length !== to.length)
					to.splice(length, to.length - length, ...from.slice(length));
				return;
			}
			if (!isMergeableObject(from) || !isMergeableObject(to))
				return;
			for (let p in to) {
				if (!(p in from))
					delete to[p];
			}
			for (let p in from) {
				if (isMergeableObject(to[p]) && isMergeableObject(from[p]))
					copyValueInto(from[p], to[p]);
				else
					to[p] = from[p];
			}
		}

		function isMergeableObject(value) {
			return value && typeof value === 'object' && !(value instanceof Date);
		}


		function extractStrategy(options, obj) {
			if (options?.strategy !== undefined)
				return options.strategy;
			if (obj) {
				let context = rootMap.get(obj);
				if (context?.strategy !== undefined) {
					// @ts-ignore
					return toStoredFetchStrategy(context.strategy);
				}
			}
		}

		function extractFetchingStrategy(obj, strategy) {
			if (strategy !== undefined)
				return strategy;
			else if (fetchingStrategyMap.get(obj) !== undefined) {
				// @ts-ignore
				return toStoredFetchStrategy(fetchingStrategyMap.get(obj));
			}
		}

		function toStoredFetchStrategy(strategy) {
			if (strategy === undefined || strategy === null || typeof strategy !== 'object')
				return strategy;
			if (isAdHocRelation(strategy))
				return {
					...strategy,
					strategy: cloneAdHocStrategy(strategy.strategy)
				};
			if (Array.isArray(strategy))
				return strategy.map(toStoredFetchStrategy);
			const cleanStrategy = { ...strategy };
			delete cleanStrategy.limit;
			delete cleanStrategy.forUpdate;
			delete cleanStrategy.skipLocked;
			for (let name in cleanStrategy) {
				if (name !== 'where' && cleanStrategy[name] && typeof cleanStrategy[name] === 'object')
					cleanStrategy[name] = toStoredFetchStrategy(cleanStrategy[name]);
			}
			return cleanStrategy;
		}

		function cloneAdHocStrategy(strategy) {
			if (strategy === undefined || strategy === null || typeof strategy !== 'object')
				return strategy;
			const clean = clone(strategy);
			stripLocking(clean);
			return clean;

			function stripLocking(value) {
				if (!value || typeof value !== 'object')
					return;
				if (!Array.isArray(value)) {
					if (!isPlainObject(value))
						return;
					delete value.forUpdate;
					delete value.skipLocked;
				}
				for (let name in value)
					stripLocking(value[name]);
			}
		}

		function stripAdHocStrategy(strategy) {
			if (!strategy || typeof strategy !== 'object')
				return strategy;
			if (Array.isArray(strategy))
				return strategy.map(stripAdHocStrategy);
			if (!isPlainObject(strategy))
				return strategy;
			const clean = {};
			for (let name in strategy) {
				if (isAdHocRelation(strategy[name]))
					continue;
				clean[name] = stripAdHocStrategy(strategy[name]);
			}
			return clean;
		}

		function isPlainObject(value) {
			const prototype = Object.getPrototypeOf(value);
			return prototype === Object.prototype || prototype === null;
		}

		function clearChangesArray(array) {
			let json = rootMap.get(array)?.json;
			if (!json)
				return;
			let old = cloneFromDb(json);
			array.splice(0, old.length, ...old);
		}

		function acceptChangesArray(array) {
			const map = rootMap.get(array);
			if (!map)
				return;
			map.json = cloneFromDb(array);
			map.originalArray = [...array];
		}

		async function deleteArray(array, options) {
			if (array.length === 0)
				return;
			let meta = await getMeta();
			let patch = createPatch(array, [], meta);
			await ensureLocalSchemaReady();
			let body = stringify({ patch, options });
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			let { strategy } = await adapter.patch(body);
			array.length = 0;
			rootMap.set(array, { json: cloneFromDb(array), strategy });
		}

		function setMapValue(rowsMap, keys, row, index) {
			let keyValue = row[keys[0].name];
			if (keys.length > 1) {
				let subMap = rowsMap.get(keyValue);
				if (!subMap) {
					subMap = new Map();
					rowsMap.set(keyValue, subMap);
				}
				setMapValue(subMap, keys.slice(1), row, index);
			}
			else
				rowsMap.set(keyValue, index);
		}

		function getMapValue(rowsMap, keys, row) {
			let keyValue = row[keys[0].name];
			if (keys.length > 1)
				return getMapValue(rowsMap.get(keyValue), keys.slice(1));
			else
				return rowsMap.get(keyValue);
		}

		async function refreshArray(array, strategy) {
			clearChangesArray(array);
			strategy = extractStrategy({ strategy }, array);
			strategy = extractFetchingStrategy(array, strategy);
			strategy = negotiateWhereSingle(strategy);
			if (array.length === 0)
				return;
			let meta = await getMeta();
			let filter = client.filter;
			let rowsMap = new Map();
			for (let rowIndex = 0; rowIndex < array.length; rowIndex++) {
				let row = array[rowIndex];
				let keyFilter = client.filter;
				for (let i = 0; i < meta.keys.length; i++) {
					let keyName = meta.keys[i].name;
					let keyValue = row[keyName];
					keyFilter = keyFilter.and(_table[keyName].eq(keyValue));
				}
				setMapValue(rowsMap, meta.keys, row, rowIndex);
				filter = filter.or(keyFilter);
			}
			let rows = await getManyCore(filter, strategy);
			let removedIndexes = new Set();
			if (array.length !== rows.length)
				for (var i = 0; i < array.length; i++) {
					removedIndexes.add(i);
				}
			for (let i = 0; i < rows.length; i++) {
				let row = rows[i];
				let originalIndex = getMapValue(rowsMap, meta.keys, row);
				if (array.length !== rows.length)
					removedIndexes.delete(originalIndex);
				array[originalIndex] = row;
			}
			let offset = 0;
			for (let i of removedIndexes) {
				array.splice(i + offset, 1);
				offset--;
			}
			const storedStrategy = toStoredFetchStrategy(strategy);
			rootMap.set(array, { json: cloneFromDb(array), strategy: storedStrategy, originalArray: [...array] });
			fetchingStrategyMap.set(array, storedStrategy);
		}

		async function deleteRow(row, options) {
			let strategy = extractStrategy(options, row);
			let meta = await getMeta();
			let patch = createPatch([row], [], meta);
			await ensureLocalSchemaReady();
			let body = stringify({ patch, options });
			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			await adapter.patch(body);
			rootMap.set(row, { strategy });
		}

		async function saveRow(row, concurrencyOptions, strategy) {
			let deduceStrategy;
			if (arguments.length < 3)
				deduceStrategy = false;
			strategy = extractStrategy({ strategy }, row);
			strategy = extractFetchingStrategy(row, strategy);
			strategy = negotiateWhereSingle(strategy);

			let json = rootMap.get(row)?.json;
			if (!json)
				return;
			let meta = await getMeta();

			let patch = createPatch([json], [row], meta);
			if (patch.length === 0)
				return;

			await ensureLocalSchemaReady();
			let body = stringify({ patch, options: { ...tableOptions, ...concurrencyOptions, strategy, deduceStrategy } });

			let adapter = netAdapter(url, tableName, { http: httpInterceptor, tableOptions });
			let { changed, strategy: newStrategy } = await adapter.patch(body);
			copyInto(changed, [row]);
			rootMap.set(row, {
				json: cloneFromDb(row),
				strategy: toStoredFetchStrategy(newStrategy)
			});
		}

		async function refreshRow(row, strategy) {
			clearChangesRow(row);
			strategy = extractStrategy({ strategy }, row);
			strategy = extractFetchingStrategy(row, strategy);
			strategy = negotiateWhereSingle(strategy);

			let meta = await getMeta();
			let keyFilter = client.filter;
			for (let i = 0; i < meta.keys.length; i++) {
				let keyName = meta.keys[i].name;
				let keyValue = row[keyName];
				keyFilter = keyFilter.and(_table[keyName].eq(keyValue));
			}
			let rows = await getManyCore(keyFilter, strategy);
			for (let p in row) {
				delete row[p];
			}
			if (rows.length === 0)
				return;
			for (let p in rows[0]) {
				row[p] = rows[0][p];
			}
			const storedStrategy = toStoredFetchStrategy(strategy);
			rootMap.set(row, { json: cloneFromDb(row), strategy: storedStrategy });
			fetchingStrategyMap.set(row, storedStrategy);
		}

		function acceptChangesRow(row) {
			const data = rootMap.get(row);
			if (!data)
				return;
			const { strategy } = data;
			rootMap.set(row, { json: cloneFromDb(row), strategy });
		}

		function clearChangesRow(row) {
			let json = rootMap.get(row)?.json;
			if (!json)
				return;
			let old = cloneFromDb(json);
			for (let p in row) {
				delete row[p];
			}
			for (let p in old) {
				row[p] = old[p];
			}
		}
	}
}

function tableProxy(prefix = '') {
	let handler = {
		get(_target, property,) {
			return column(prefix + String(property));
		}

	};
	return new Proxy({}, handler);
}

let nextAdHocScopeId = 0;

function aggregate(path, arg, strategyContext) {
	const scopeId = `s${++nextAdHocScopeId}`;

	const c = {
		sum,
		count,
		avg,
		max,
		min
	};

	let handler = {
		get(_target, property,) {
			if (property in c)
				return Reflect.get(...arguments);
			else {
				subColumn = column(path + '_aggregate');
				return scopedColumn(String(property), scopeId);
			}
		}

	};
	let subColumn;
	const proxy = new Proxy(c, handler);

	const result = arg(proxy, strategyContext);

	if (isAdHocRelation(result)) {
		result[ownerScopeMarker] = scopeId;
		result[adHocFactoryMarker] = true;
		materializeSelectorScopes(result, true);
		return result;
	}
	else if (subColumn) {
		const selection = result.self();
		materializeSelectorScopes(selection, false);
		return subColumn(selection);
	}
	else
		return result;


	function sum(fn) {
		return column(path + '_aggregate')(fn(column('')).groupSum());
	}
	function avg(fn) {
		return column(path + '_aggregate')(fn(column('')).groupAvg());
	}
	function max(fn) {
		return column(path + '_aggregate')(fn(column('')).groupMax());
	}
	function min(fn) {
		return column(path + '_aggregate')(fn(column('')).groupMin());
	}
	function count(fn) {
		return column(path + '_aggregate')(fn(column('')).groupCount());
	}
}

function groupByAggregate(path, arg) {

	const c = {
		sum,
		count,
		avg,
		max,
		min
	};

	let handler = {
		get(_target, property,) {
			if (property in c)
				return Reflect.get(...arguments);
			else {
				subColumn = column(path + '_aggregate');
				return column(property);
			}
		}

	};
	let subColumn;
	const proxy = new Proxy(c, handler);

	const result = arg(proxy);

	if (subColumn)
		return subColumn(result.self());
	else
		return result;


	function sum(fn) {
		return column(path + '_aggregate')(fn(column('')).sum());
	}
	function avg(fn) {
		return column(path + '_aggregate')(fn(column('')).avg());
	}
	function max(fn) {
		return column(path + '_aggregate')(fn(column('')).max());
	}
	function min(fn) {
		return column(path + '_aggregate')(fn(column('')).min());
	}
	function count(fn) {
		return column(path + '_aggregate')(fn(column('')).count());
	}
}

const isColumnProxyKey = '__isColumnProxy';
const columnPathKey = '__columnPath';
const columnRefKey = '__columnRef';

function column(path, ...previous) {
	return newColumn(path, previous);
}

function scopedColumn(path, scopeId) {
	return newColumn(path, [], scopeId);
}

function newColumn(path, previous, scopeId) {
	function c() {
		let args = [];
		for (let i = 0; i < arguments.length; i++) {
			if (typeof arguments[i] === 'function') {
				if (arguments[i][isColumnProxyKey]) {
					args[i] = { [columnRefKey]: arguments[i][columnPathKey] };
					const argumentScopeId = arguments[i][columnScopeMarker];
					if (argumentScopeId)
						args[i][columnScopeMarker] = argumentScopeId;
				}
				else
					args[i] = arguments[i](tableProxy());
			}
			else
				args[i] = arguments[i];
		}
		args = previous.concat(Array.prototype.slice.call(args));
		let result = { path, args };
		if (scopeId)
			result[columnScopeMarker] = scopeId;
		let handler = {
			get(_target, property) {
				if (property === 'toJSON')
					return result.toJSON;
				else if (property === 'then')
					return;
				if (property in result)
					return Reflect.get(...arguments);
				else
					return column(property, result);

			}
		};
		return new Proxy(result, handler);
	}
	let handler = {
		get(_target, property) {
			if (property === isColumnProxyKey)
				return true;
			if (property === columnPathKey)
				return path;
			if (property === columnScopeMarker)
				return scopeId;
			if (property === 'toJSON')
				return Reflect.get(...arguments);
			else if (property === 'then')
				return;
			else {
				const nextPath = path ? path + '.' : '';
				return newColumn(nextPath + property, [], scopeId);
			}
		}

	};
	return new Proxy(c, handler);

}

function materializeSelectorScopes(value, scoped, seen = new Set()) {
	if (!value || typeof value !== 'object' || seen.has(value))
		return;
	const prototype = Object.getPrototypeOf(value);
	if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null)
		return;
	seen.add(value);
	const scopeId = Object.prototype.hasOwnProperty.call(value, columnScopeMarker)
		? value[columnScopeMarker]
		: undefined;
	if (scopeId) {
		if (scoped) {
			if (typeof value.path === 'string')
				value.path = `$scope.${scopeId}.${value.path}`;
			if (typeof value[columnRefKey] === 'string')
				value[columnRefKey] = `$scope.${scopeId}.${value[columnRefKey]}`;
		}
		delete value[columnScopeMarker];
	}
	for (const name of Object.keys(value))
		materializeSelectorScopes(value[name], scoped, seen);
}

function onChange(target, onChange) {

	let  notified = false;
	const proxyCache = new WeakMap();
	const handler = {
		get(target, prop, receiver) {
			const value = Reflect.get(target, prop, receiver);
			if (value instanceof Date)
				return value;
			if (typeof value === 'object' && value !== null) {
				let proxy = proxyCache.get(value);
				if (!proxy) {
					proxy = new Proxy(value, handler);
					proxyCache.set(value, proxy);
				}
				return proxy;
			}
			return value;
		},
		set(target, prop, value, receiver) {
			if (!notified) {
				notified = true;
				onChange(JSON.stringify(target));
			}
			return Reflect.set(target, prop, value, receiver);

		},
		deleteProperty(target, prop) {
			if (!notified) {
				notified = true;
				onChange(JSON.stringify(target));
			}
			return Reflect.deleteProperty(target, prop);
		}
	};

	return new Proxy(target, handler);
}


module.exports = rdbClient();
