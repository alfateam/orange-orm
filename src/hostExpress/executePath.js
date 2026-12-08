const patchScope = require('./patchScope');
const createPatch = require('../client/createPatch');
const emptyFilter = require('../emptyFilter');
const negotiateRawSqlFilter = require('../table/column/negotiateRawSqlFilter');
const parseAggregateOrderBy = require('../table/groupBy/parseOrderBy');
const { isAdHocRelation } = require('../adHocRelation');
const newAdHocPlan = require('../getManyDto/newAdHocPlan');
const validatePagination = require('../table/query/validatePagination');
let getMeta = require('./getMeta');
let isSafe = Symbol();

let _allowedOps = {
	and: true,
	or: true,
	not: true,
	AND: true,
	OR: true,
	NOT: true,
	equal: true,
	eq: true,
	EQ: true,
	notEqual: true,
	ne: true,
	NE: true,
	lessThan: true,
	lt: true,
	LT: true,
	lessThanOrEqual: true,
	le: true,
	LE: true,
	greaterThan: true,
	gt: true,
	GT: true,
	greaterThanOrEqual: true,
	ge: true,
	GE: true,
	between: true,
	in: true,
	IN: true,
	startsWith: true,
	iStartsWith: true,
	endsWith: true,
	iEndsWith: true,
	contains: true,
	iContains: true,
	iEqual: true,
	iEq: true,
	ieq: true,
	IEQ: true,
	exists: true,
	all: true,
	any: true,
	none: true,
	where: true,
	sum: true,
	avg: true,
	max: true,
	min: true,
	count: true,
	groupSum: true,
	groupAvg: true,
	groupMax: true,
	groupMin: true,
	groupCount: true,
	_aggregate: true,
	self: true,
};

function _executePath(context, ...rest) {

	const _ops = {
		and: emptyFilter.and.bind(null, context),
		or: emptyFilter.or.bind(null, context),
		not: emptyFilter.not.bind(null, context),
		AND: emptyFilter.and.bind(null, context),
		OR: emptyFilter.or.bind(null, context),
		NOT: emptyFilter.not.bind(null, context),
	};

	return executePath(...rest);

	async function executePath({ table, tables, tableConfigs, JSONFilter, baseFilter, customFilters = {}, request, response, readonly, disableBulkDeletes, isHttp, client, preparePatch, sourceStrategy }) {
		tables = tables || client?.tables || {};
		let allowedOps = { ..._allowedOps, insert: !readonly, ...extractRelations(getMeta(table)) };
		let ops = { ..._ops, ...getCustomFilterPaths(customFilters), getManyDto, getMany, aggregate, distinct, count, delete: _delete, cascadeDelete, update, replace };
		if (isHttp && !context.httpReadFilters)
			await prepareReadFilters();
		if (preparePatch)
			return preparePatchPlan(sourceStrategy);

		let res = await parseFilter(JSONFilter, table);
		if (res === undefined)
			return {};
		else
			return res;

		function parseFilter(json, table, scope) {
			if (isFilter(json)) {
				const scopePath = parseScopePath(json.path);
				if (scopePath) {
					const selectedScope = getScope(scopePath.scopeName, scope);
					return withScopeAlias(selectedScope, () => parseFilter(
						{ ...json, path: scopePath.path },
						selectedScope.table,
						scope
					));
				}
				let subFilters = [];

				let anyAllNone = tryGetAnyAllNone(json.path, table);
				if (anyAllNone) {
					const arg0 = json.args[0];
					if (isHttp && arg0 !== undefined)
						validateArgs(arg0);
					const f = arg0 === undefined
						? anyAllNone(context)
						: anyAllNone(context, x => parseFilter(arg0, x, scope));
					if(!('isSafe' in f))
						f.isSafe = isSafe;
					return f;
				}
				else {
					for (let i = 0; i < json.args.length; i++) {
						subFilters.push(parseFilter(json.args[i], nextTable(json.path, table), scope));
					}
				}
				return executePath(json.path, subFilters);
			}
			else if (Array.isArray(json)) {
				const result = [];
				for (let i = 0; i < json.length; i++) {
					result.push(parseFilter(json[i], table, scope));
				}
				return result;
			}
			else if (isScopeRef(json)) {
				return resolveScopeRef(json.__columnRef, scope);
			}
			else if (isColumnRef(json)) {
				return resolveColumnRef(table, json.__columnRef);
			}
			return json;

			function resolveScopeRef(path, scope) {
				const scopePath = parseScopePath(path);
				const selectedScope = scopePath && getScope(scopePath.scopeName, scope);
				if (!selectedScope) {
					const e = new Error(`Scope column reference '${path}' is invalid`);
					// @ts-ignore
					e.status = 400;
					throw e;
				}
				if (!scopePath.path.includes('.')) {
					const column = selectedScope.table?.[scopePath.path];
					if (!column || typeof column._toFilterArg !== 'function')
						throwInvalidScopeRef(path);
					return selectedScope.row[scopePath.path];
				}
				const column = withScopeAlias(selectedScope, () =>
					resolveColumnRef(selectedScope.table, scopePath.path));
				const filterArg = withScopeAlias(selectedScope, () => column._toFilterArg(context));
				return {
					_toFilterArg() {
						return filterArg;
					}
				};

				function throwInvalidScopeRef(invalidPath) {
					const e = new Error(`Scope column reference '${invalidPath}' is invalid`);
					// @ts-ignore
					e.status = 400;
					throw e;
				}
			}

			function parseScopePath(path) {
				const rootMatch = /^\$root\.(.+)$/.exec(path);
				if (rootMatch)
					return { scopeName: 'root', path: rootMatch[1] };
				const lexicalMatch = /^\$scope\.([^.]+)\.(.+)$/.exec(path);
				return lexicalMatch
					? { scopeName: lexicalMatch[1], path: lexicalMatch[2] }
					: undefined;
			}

			function getScope(scopeName, scope) {
				const selectedScope = scope?.[scopeName];
				if (!selectedScope?.table) {
					const e = new Error(`Scope table reference '${scopeName}' is invalid`);
					// @ts-ignore
					e.status = 400;
					throw e;
				}
				return selectedScope;
			}

			function withScopeAlias(selectedScope, fn) {
				if (!selectedScope.alias) {
					const e = new Error('Scope table reference is unavailable outside a scoped query');
					// @ts-ignore
					e.status = 400;
					throw e;
				}
				const table = selectedScope.table;
				const previousAlias = table._rootAlias;
				table._rootAlias = selectedScope.alias;
				try {
					return fn();
				}
				finally {
					if (previousAlias === undefined)
						delete table._rootAlias;
					else
						table._rootAlias = previousAlias;
				}
			}

			function tryGetAnyAllNone(path, table) {
				const parts = path.split('.');
				for (let i = 0; i < parts.length; i++) {
					table = table[parts[i]];
				}

				let ops = new Set(['all', 'any', 'none', 'where', '_aggregate']);
				// let ops = new Set(['all', 'any', 'none', 'where']);
				let last = parts[parts.length - 1];
				if (last === 'count' && parts.length > 1)
					ops.add('count');
				if (ops.has(last) || (table && (table._primaryColumns || (table.any && table.all))))
					return table;
			}

			function executePath(path, args) {
				if (path in ops) {
					if (isHttp)
						validateArgs(args);
					let op = ops[path].apply(null, args);
					if (op.then)
						return op.then((o) => {
							setSafe(o);
							return o;
						});
					setSafe(op);
					return op;
				}
				let pathArray = path.split('.');
				let target = table;
				let op = pathArray[pathArray.length - 1];
				if (!allowedOps[op] && isHttp) {

					let e = new Error('Disallowed operator ' + op);
					// @ts-ignore
					e.status = 403;
					throw e;

				}
				for (let i = 0; i < pathArray.length; i++) {
					target = target[pathArray[i]];
				}

				if (!target) {
					const left = args && args[0];
					if (left) {
						target = left;
						for (let i = 0; i < pathArray.length; i++) {
							target = target[pathArray[i]];
						}
						if (target) {
							let res = target.apply(null, [context].concat(args.slice(1)));
							setSafe(res);
							return res;
						}
					}
					throw new Error(`Method '${path}' does not exist`);
				}
				let res = target.apply(null, [context, ...args]);
				setSafe(res);
				return res;
			}
		}

		async function prepareReadFilters() {
			const needed = new Set();
			function visit(target) {
				if (!target || needed.has(target))
					return;
				needed.add(target);
				for (const rel of Object.values(target._relations || {}))
					visit(rel.childTable);
			}
			function visitDescriptors(value) {
				if (!value || typeof value !== 'object')
					return;
				if (isAdHocRelation(value))
					visit(tables[value.table]);
				Object.values(value).forEach(visitDescriptors);
			}
			const filters = new Map();
			const configured = Object.entries(tables).filter(([name]) => tableConfigs?.[name]?.baseFilter);
			if (configured.length) {
				visit(table);
				visitDescriptors(sourceStrategy || JSONFilter);
				for (const [name, target] of configured) {
					if (!needed.has(target))
						continue;
					if (filters.has(target))
						throw Object.assign(new Error('Ambiguous base filter for mapped table'), { status: 403 });
					const value = await invokeBaseFilter(tableConfigs[name].baseFilter, target);
					const sql = value && negotiateRawSqlFilter(context, value, target, true);
					filters.set(target, sql?.sql() ? sql.prepend('(').append(')') : undefined);
				}
			}
			context.httpReadFilters = filters;
		}

		async function invokeBaseFilter(configured = baseFilter, target = table) {
			if (context.httpReadFilters?.has(target))
				return context.httpReadFilters.get(target);
			let res;
			if (typeof configured === 'function') {
				res = await configured.apply(null, [bindDb(client), request, response]);
			}
			else
				res = configured;
			if (!res)
				return;
			const JSONFilter = JSON.parse(JSON.stringify(res));
			//@ts-ignore
			return executePath({ table: target, JSONFilter, request, response });
		}

		function getCustomFilterPaths(customFilters) {
			return getLeafNames(customFilters);

			function getLeafNames(obj, result = {}, current = 'customFilters.') {
				for (let p in obj) {
					if (typeof obj[p] === 'object' && obj[p] !== null)
						getLeafNames(obj[p], result, current + p + '.');
					else
						result[current + p] = resolveFilter.bind(null, obj[p]);
				}
				return result;
			}

			async function resolveFilter(fn, ...args) {
				const context = { db: bindDb(client), request, response };
				let res = fn.apply(null, [context, ...args]);
				if (res.then)
					res = await res;
				const JSONFilter = JSON.parse(JSON.stringify(res));
				//@ts-ignore
				return executePath({ table, JSONFilter, request, response });
			}
		}

		function nextTable(path, table) {
			path = path.split('.');
			let ops = new Set(['all', 'any', 'none', 'count']);
			let last = path.slice(-1)[0];
			if (ops.has(last)) {
				for (let i = 0; i < path.length - 1; i++) {
					table = table[path[i]];
				}
				return table;
			}
			else {
				let lastObj = table;
				for (let i = 0; i < path.length; i++) {
					if (lastObj)
						lastObj = lastObj[path[i]];
				}
				if (lastObj?._shallow)
					return lastObj._shallow;
				else return table;
			}
		}

		async function _delete(filter) {
			if (readonly || disableBulkDeletes) {
				let e = new Error('Bulk deletes are not allowed. Parameter "disableBulkDeletes" must be true.');
				// @ts-ignore
				e.status = 403;
				throw e;
			}
			filter = negotiateFilter(filter);
			const _baseFilter = await invokeBaseFilter();
			if (_baseFilter)
				filter = filter.and(context, _baseFilter);
			let args = [context, filter].concat(Array.prototype.slice.call(arguments).slice(1));
			return table.delete.apply(null, args);
		}

		async function cascadeDelete(filter) {
			if (readonly || disableBulkDeletes) {
				const e = new Error('Bulk deletes are not allowed. Parameter "disableBulkDeletes" must be true.');
				// @ts-ignore
				e.status = 403;
				throw e;

			}
			filter = negotiateFilter(filter);
			const _baseFilter = await invokeBaseFilter();
			if (_baseFilter)
				filter = filter.and(context, _baseFilter);
			let args = [context, filter].concat(Array.prototype.slice.call(arguments).slice(1));
			return table.cascadeDelete.apply(null, args);
		}

		function negotiateFilter(filter) {
			if (filter)
				return negotiateRawSqlFilter(context, filter, table, true);
			else
				return emptyFilter;
		}

		async function count(filter, strategy) {
			validateStrategy(table, strategy, tables);
			filter = negotiateFilter(filter);
			const _baseFilter = !context.httpReadFilters?.has(table) && await invokeBaseFilter();
			if (_baseFilter)
				filter = filter.and(context, _baseFilter);
			let args = [context, filter].concat(Array.prototype.slice.call(arguments).slice(1));
			return table.count.apply(null, args);
		}

		async function getManyDto(filter, strategy) {
			filter = negotiateFilter(filter);
			const _baseFilter = !context.httpReadFilters?.has(table) && await invokeBaseFilter();
			if (_baseFilter)
				filter = filter.and(context, _baseFilter);

			const adHocPlan = await prepareAdHocPlan(strategy);
			const rows = await table.getManyDto(context, filter, adHocPlan.strategy);
			return adHocPlan.materialize(rows);
		}

		function createPatchScope(strategy) {
			return isHttp && patchScope(context, { table, tables, tableConfigs }, strategy, invokeAdHocBaseFilter);
		}

		async function preparePatchPlan(strategy) {
			const scope = await createPatchScope(strategy);
			return { scope, adHocPlan: await prepareAdHocPlan(strategy) };
		}

		async function applyGeneratedPatch(patch, strategy) {
			const scope = await createPatchScope(strategy);
			const adHocPlan = scope ? await prepareAdHocPlan(strategy) : undefined;
			return table.patch(context, patch, { strategy, adHocPlan }, scope);
		}

		async function prepareAdHocPlan(strategy) {
			validateStrategy(table, strategy, tables);
			const adHocPlan = newAdHocPlan({
				context,
				rootTable: table,
				sourceStrategy: strategy,
				tables,
				parseFilter,
				negotiateStrategy: negotiateWhereAndAggregate,
				resolveBaseFilter: invokeAdHocBaseFilter
			});
			await negotiateWhereAndAggregate(adHocPlan.strategy, table);
			return adHocPlan;
		}

		async function invokeAdHocBaseFilter(tableName, targetTable) {
			const configured = tableConfigs?.[tableName]?.baseFilter;
			if (configured)
				return invokeBaseFilter(configured, targetTable);
		}

		async function replace(subject, strategy = { insertAndForget: true }) {
			validateStrategy(table, strategy, tables);
			const refinedStrategy = withLockingStrategy(objectToStrategy(subject, {}, table), strategy);
			const JSONFilter2 = {
				path: 'getManyDto',
				args: [subject, refinedStrategy]
			};
			const originals = await executePath({ table, tables, tableConfigs, JSONFilter: JSONFilter2, baseFilter, customFilters, request, response, readonly, disableBulkDeletes, isHttp, client });
			const meta = getMeta(table);
			const patch = createPatch(originals, Array.isArray(subject) ? subject : [subject], meta);
			const { changed } = await applyGeneratedPatch(patch, strategy);
			if (Array.isArray(subject))
				return changed;
			else
				return changed[0];
		}

		async function update(subject, whereStrategy, strategy = { insertAndForget: true }) {
			validateStrategy(table, strategy, tables);
			const refinedWhereStrategy = withLockingStrategy(objectToStrategy(subject, whereStrategy, table), strategy);
			const JSONFilter2 = {
				path: 'getManyDto',
				args: [null, refinedWhereStrategy]
			};
			const rows = await executePath({ table, tables, tableConfigs, JSONFilter: JSONFilter2, baseFilter, customFilters, request, response, readonly, disableBulkDeletes, isHttp, client });
			const originals = new Array(rows.length);
			for (let i = 0; i < rows.length; i++) {
				const row = rows[i];
				originals[i] = { ...row };
				for (let p in subject) {
					row[p] = subject[p];
				}
			}
			const meta = getMeta(table);
			const patch = createPatch(originals, rows, meta);
			const { changed } = await applyGeneratedPatch(patch, strategy);
			return changed;
		}

		function withLockingStrategy(fetchStrategy, strategy) {
			const lockStrategy = extractLockingStrategy(strategy);
			if (!lockStrategy)
				return fetchStrategy;
			return mergeLockingStrategy(fetchStrategy, lockStrategy);
		}

		function extractLockingStrategy(strategy) {
			if (!strategy || typeof strategy !== 'object')
				return;
			const result = {};
			if (strategy.forUpdate)
				result.forUpdate = strategy.forUpdate;
			if (strategy.skipLocked)
				result.skipLocked = strategy.skipLocked;
			for (let name in strategy) {
				if (name === 'where' || name === 'orderBy' || name === 'limit' || name === 'offset' || name === 'forUpdate' || name === 'skipLocked')
					continue;
				const child = extractLockingStrategy(strategy[name]);
				if (child)
					result[name] = child;
			}
			return Object.keys(result).length > 0 ? result : undefined;
		}

		function mergeLockingStrategy(fetchStrategy, lockStrategy) {
			const result = { ...fetchStrategy };
			for (let name in lockStrategy) {
				const value = lockStrategy[name];
				if (name === 'forUpdate' || name === 'skipLocked')
					result[name] = value;
				else
					result[name] = mergeLockingStrategy(result[name] && typeof result[name] === 'object' ? result[name] : {}, value);
			}
			return result;
		}

		function objectToStrategy(object, whereStrategy, table, strategy = {}) {
			strategy = { ...whereStrategy, ...strategy };
			if (Array.isArray(object)) {
				for (let i = 0; i < object.length; i++) {
					objectToStrategy(object[i], table, strategy);
				}
				return;
			}
			for (let name in object) {
				const relation = table[name]?._relation;
				if (relation && !relation.columns) {//notJoin, that is one or many
					strategy[name] = {};
					objectToStrategy(object[name], whereStrategy?.[name], table[name], strategy[name]);
				}
				else
					strategy[name] = true;
			}
			return strategy;
		}


		async function aggregate(filter, strategy) {
			validateAggregateStrategy(strategy);
			filter = negotiateFilter(filter);
			const _baseFilter = !context.httpReadFilters?.has(table) && await invokeBaseFilter();
			if (_baseFilter)
				filter = filter.and(context, _baseFilter);
			let args = [context, filter].concat(Array.prototype.slice.call(arguments).slice(1));
			await negotiateWhereAndAggregate(strategy);
			return table.aggregate.apply(null, args);
		}

		async function distinct(filter, strategy) {
			validateAggregateStrategy(strategy);
			filter = negotiateFilter(filter);
			const _baseFilter = !context.httpReadFilters?.has(table) && await invokeBaseFilter();
			if (_baseFilter)
				filter = filter.and(context, _baseFilter);
			let args = [context, filter].concat(Array.prototype.slice.call(arguments).slice(1));
			await negotiateWhereAndAggregate(strategy);
			return table.distinct.apply(null, args);
		}



		async function negotiateWhereAndAggregate(strategy, filterTable = table, scope) {
			if (typeof strategy !== 'object')
				return;

			for (let name in strategy) {
				const target = strategy[name];
				if (isAdHocRelation(target))
					continue;
				if (isHttp && name === 'where')
					validateArgs(target);
				if (isFilter(target))
					strategy[name] = await parseFilter(strategy[name], filterTable, scope);
				else
					await negotiateWhereAndAggregate(strategy[name], filterTable, scope);
			}

		}

		async function getMany(filter, strategy) {
			if (isHttp && context.httpReadFilters?.size)
				return getManyDto(filter, strategy);
			validateStrategy(table, strategy, tables);
			filter = negotiateFilter(filter);
			const _baseFilter = await invokeBaseFilter();
			if (_baseFilter)
				filter = filter.and(context, _baseFilter);
			let args = [context, filter].concat(Array.prototype.slice.call(arguments).slice(1));
			await negotiateWhereAndAggregate(strategy);
			return table.getMany.apply(null, args);
		}

	}

	function validateStrategy(table, strategy, tables) {
		if (!strategy || typeof strategy !== 'object' || !table)
			return;

		for (let p in strategy) {
			validateOffset(strategy);
			validateLimit(strategy);
			validateOrderBy(table, strategy);
			if (isAdHocRelation(strategy[p])) {
				const isMappedName = table._columns?.some(column => column.alias === p) || table._relations?.[p];
				const reservedNames = new Set(['where', 'orderBy', 'limit', 'offset', 'forUpdate', 'skipLocked']);
				const isReservedName = reservedNames.has(p);
				if (isMappedName || isReservedName) {
					const e = new Error(`Ad-hoc relation property '${p}' conflicts with a mapped or reserved property`);
					// @ts-ignore
					e.status = 400;
					throw e;
				}
				const descriptor = strategy[p];
				const target = tables?.[descriptor.table];
				if (!target) {
					const e = new Error(`Ad-hoc relation target '${descriptor.table}' is not mapped or exposed`);
					// @ts-ignore
					e.status = 400;
					throw e;
				}
				if (descriptor.strategy?.forUpdate || descriptor.strategy?.skipLocked) {
					const e = new Error('Ad-hoc relations are read-only and cannot use row locking');
					// @ts-ignore
					e.status = 400;
					throw e;
				}
				validateStrategy(target, descriptor.strategy, tables);
			}
			else
				validateStrategy(table[p], strategy[p], tables);
		}
	}

	function validateAggregateStrategy(strategy) {
		if (!strategy)
			return;

		validateOffset(strategy);
		validateLimit(strategy);
		const reserved = new Set(['where', 'limit', 'offset', 'orderBy']);
		const aliases = Object.keys(strategy).filter(name => !reserved.has(name));
		try {
			parseAggregateOrderBy(strategy.orderBy, aliases);
		} catch (error) {
			error.status = 400;
			throw error;
		}
	}

	function validateLimit(strategy) {
		validatePagination.limit(strategy);
	}

	function validateOffset(strategy) {
		validatePagination.offset(strategy);
	}

	function validateOrderBy(table, strategy) {
		if (!('orderBy' in strategy) || !table)
			return;
		let orderBy = strategy.orderBy;
		if (!Array.isArray(orderBy))
			orderBy = [orderBy];
		orderBy.reduce(validate, []);

		function validate(_, element) {
			let parts = element.split(' ').filter(x => {
				x = x.toLowerCase();
				return (!(x === '' || x === 'asc' || x === 'desc'));
			});
			for (let p of parts) {
				let col = table[p];
				if (!(col && col.equal)) {
					const e = new Error('Unknown column: ' + p);
					// @ts-ignore
					e.status = 400;
					throw e;
				}
			}
		}
	}

	function validateArgs() {
		for (let i = 0; i < arguments.length; i++) {
			const filter = arguments[i];
			if (!filter)
				continue;
			if (filter && filter.isSafe === isSafe)
				continue;
			if (filter.sql || typeof (filter) === 'string') {
				const e = new Error('Raw filters are disallowed');
				// @ts-ignore
				e.status = 403;
				throw e;
			}
			if (Array.isArray(filter))
				for (let i = 0; i < filter.length; i++) {

					validateArgs(filter[i]);
				}
		}

	}

	function isFilter(json) {
		return json instanceof Object && 'path' in json && 'args' in json;
	}

	function isColumnRef(json) {
		return json instanceof Object && typeof json.__columnRef === 'string';
	}

	function isScopeRef(json) {
		return isColumnRef(json) && (/^\$root\./.test(json.__columnRef)
			|| /^\$scope\.[^.]+\./.test(json.__columnRef));
	}

	function resolveColumnRef(table, path) {
		let current = table;
		const parts = path.split('.');
		for (let i = 0; i < parts.length; i++) {
			if (current)
				current = current[parts[i]];
		}

		if (!current || typeof current._toFilterArg !== 'function') {
			let e = new Error(`Column reference '${path}' is invalid`);
			// @ts-ignore
			e.status = 400;
			throw e;
		}
		return current;
	}

	function setSafe(o) {
		if (o instanceof Object)
			Object.defineProperty(o, 'isSafe', {
				value: isSafe,
				enumerable: false

			});
	}

	function extractRelations(obj) {
		let flattened = {};

		function helper(relations) {
			Object.keys(relations).forEach(key => {

				flattened[key] = true;

				if (typeof relations[key] === 'object' && Object.keys(relations[key]?.relations)?.length > 0) {
					helper(relations[key].relations);
				}
			});
		}

		helper(obj.relations);

		return flattened;
	}

	function bindDb(client) {
		var domain = context;
		let p = domain.run(() => true);

		function run(fn) {
			return p.then(domain.run.bind(domain, fn));
		}

		return client({ transaction: run });

	}
}
module.exports = _executePath;
