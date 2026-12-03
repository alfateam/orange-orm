let executePath = require('./hostExpress/executePath');
let getMeta = require('./hostExpress/getMeta');
let setSessionSingleton = require('./table/setSessionSingleton');
let executeQuery = require('./query');
let executeSqliteFunction = require('./sqliteFunction');
let hostExpress = require('./hostExpress');
let hostHono = require('./hostHono');
const readonlyOps = ['getManyDto', 'getMany', 'aggregate', 'distinct', 'count'];
// { db, table, defaultConcurrency,
// 	concurrency,
// 	customFilters,
// 	baseFilter, strategy, transaction,
// 	readonly,
// 	disableBulkDeletes, isBrowser }
function hostLocal() {
	const _options = arguments[0];
	let { table, transaction, db, isHttp, hooks, client } = _options;
	const transactionHooks = hooks && hooks.transaction;
	const getTransactionHook = (name) =>
		(transactionHooks && transactionHooks[name]) || (hooks && hooks[name]);

	let c = { get, post, patch, query, sqliteFunction, express, hono };

	function get() {
		return getMeta(table);

	}
	async function patch(body, _req, _res) {
		if (!table) {
			const error = new Error('Table is not exposed');
			// @ts-ignore
			error.status = 400;
			throw error;
		}
		body = typeof body === 'string' ? JSON.parse(body) : body;
		let result;

		if (transaction)
			await transaction(fn);
		else {
			if (typeof db === 'function') {
				let dbPromise = db();
				if (dbPromise.then)
					db = await dbPromise;
				else
					db = dbPromise;
			}
			await db.transaction(fn);
		}
		return result;

		async function fn(context) {
			setSessionSingleton(context, 'ignoreSerializable', true);
			let patch = body.patch;
			const options = isHttp
				? httpPatchOptions(table, _options, body.options)
				: { ..._options, ...body.options, isHttp };
			const adHocPlan = await executePath(context, {
				...(isHttp ? _options : options),
				request: _req,
				response: _res,
				prepareAdHoc: true,
				sourceStrategy: options.strategy
			});
			result = await table.patch(context, patch, { ...options, adHocPlan });
		}
	}

	async function post(body, request, response) {
		body = typeof body === 'string' ? JSON.parse(body) : body;
		let result;

		if (transaction)
			await transaction(fn);
		else {
			if (typeof db === 'function') {
				let dbPromise = db();
				if (dbPromise.then)
					db = await dbPromise;
				else
					db = dbPromise;
			}
			const beforeBegin = getTransactionHook('beforeBegin');
			const afterBegin = getTransactionHook('afterBegin');
			const beforeCommit = getTransactionHook('beforeCommit');
			const afterCommit = getTransactionHook('afterCommit');
			const afterRollback = getTransactionHook('afterRollback');
			const hasTransactionHooks = !!(beforeBegin
				|| afterBegin
				|| beforeCommit
				|| afterCommit
				|| afterRollback);
			if (!hasTransactionHooks && readonlyOps.includes(body.path) && !hasLockingStrategy(body))
				await db.transaction({ readonly: true }, fn);
			else {
				await db.transaction(async (context) => {
					const hookDb = typeof client === 'function'
						? client({ transaction: (fn) => fn(context) })
						: (client || db);
					if (afterCommit)
						setSessionSingleton(context, 'afterCommitHook', () =>
							afterCommit(hookDb, request, response)
						);
					if (afterRollback)
						setSessionSingleton(context, 'afterRollbackHook', (error) =>
							afterRollback(hookDb, request, response, error)
						);
					if (beforeBegin)
						await beforeBegin(hookDb, request, response);
					if (afterBegin)
						await afterBegin(hookDb, request, response);
					await fn(context);
					if (beforeCommit)
						await beforeCommit(hookDb, request, response);
				});
			}

		}
		return result;

		async function fn(context) {
			setSessionSingleton(context, 'ignoreSerializable', true);
			const options = { ..._options, ...(isHttp ? undefined : body.options), JSONFilter: body, request, response, isHttp };
			result = await executePath(context, options);
		}
	}

	function hasLockingStrategy(body) {
		if (!body || !body.args)
			return false;
		return hasLockingStrategyCore(body.args[1]);
	}

	function hasLockingStrategyCore(strategy) {
		if (!strategy || typeof strategy !== 'object')
			return false;
		if (strategy.forUpdate || strategy.skipLocked)
			return true;
		for (let name in strategy) {
			if (name !== 'where' && hasLockingStrategyCore(strategy[name]))
				return true;
		}
		return false;
	}
	async function query() {
		let args = arguments;
		let result;

		if (transaction)
			await transaction(fn);
		else {
			if (typeof db === 'function') {
				let dbPromise = db();
				if (dbPromise.then)
					db = await dbPromise;
				else
					db = dbPromise;
			}
			result = await db.query.apply(null, arguments);
		}

		return result;

		async function fn(...args1) {
			result = await executeQuery.apply(null, [...args1, ...args]);
		}

	}

	async function sqliteFunction() {
		let args = arguments;
		let result;

		if (transaction)
			await transaction(fn);
		else {
			if (typeof db === 'function') {
				let dbPromise = db();
				if (dbPromise.then)
					db = await dbPromise;
				else
					db = dbPromise;
			}
			result = await db.sqliteFunction.apply(null, arguments);
		}

		return result;

		async function fn(...args1) {
			result = await executeSqliteFunction.apply(null, [...args1, ...args]);
		}

	}

	function express(client, options) {
		return hostExpress(hostLocal, client, options);
	}

	function hono(client, options) {
		return hostHono(hostLocal, client, options);
	}

	return c;
}

function httpPatchOptions(table, server, requested) {
	const options = { ...server };
	if (!requested || typeof requested !== 'object' || Array.isArray(requested))
		return options;

	Object.assign(options, concurrencyOverrides(table, server, requested));
	if (Object.hasOwn(requested, 'strategy'))
		options.strategy = requested.strategy;
	if (typeof requested.deduceStrategy === 'boolean')
		options.deduceStrategy = requested.deduceStrategy;
	return options;
}

function concurrencyOverrides(table, server, requested) {
	const overrides = {};
	if (['optimistic', 'skipOnConflict', 'overwrite'].includes(requested.concurrency))
		overrides.concurrency = requested.concurrency;
	if (!table)
		return overrides;

	for (const [name, value] of Object.entries(requested)) {
		if (!value || typeof value !== 'object' || Array.isArray(value) || name in Object.prototype)
			continue;
		if (['readonly', 'concurrency', 'strategy', 'deduceStrategy'].includes(name))
			continue;
		const relation = Object.hasOwn(table._relations, name) ? table._relations[name] : undefined;
		if (!relation && !table._columns.some(column => column.alias === name))
			continue;
		const nested = concurrencyOverrides(relation?.childTable, server?.[name], value);
		if (Object.keys(nested).length)
			overrides[name] = { ...server?.[name], ...nested };
	}
	return overrides;
}

module.exports = hostLocal;
