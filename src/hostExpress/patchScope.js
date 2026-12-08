const emptyFilter = require('../emptyFilter');
const getSession = require('../table/getSessionContext');
const negotiateFilter = require('../table/column/negotiateRawSqlFilter');
const foreignKeyFilter = require('../table/relation/newForeignKeyFilter');
const { isAdHocRelation } = require('../adHocRelation');

function deny() {
	throw Object.assign(new Error('This PATCH operation cannot be authorized with the configured base filter.'), { status: 403 });
}

function unavailable() {
	throw Object.assign(new Error('Row not found or unavailable.'), { status: 404 });
}

async function patchScope(context, { table, tables, tableConfigs }, strategy, resolveFilter) {
	const names = new Map();
	for (const [name, target] of Object.entries(tables || {})) {
		if (tableConfigs?.[name]?.baseFilter) {
			if (names.has(target))
				deny();
			names.set(target, name);
		}
	}
	if (!names.size)
		return;

	function reachableFilters(target, seen = new Set(), filtered = []) {
		if (!seen.has(target)) {
			seen.add(target);
			if (names.has(target))
				filtered.push(target);
			for (const rel of Object.values(target._relations))
				reachableFilters(rel.childTable, seen, filtered);
		}
		return filtered;
	}

	const scopedTables = reachableFilters(table);
	const scopedWrites = scopedTables.length > 0;
	if (scopedWrites || hasScopedProjection(strategy))
		validateProjection(table, strategy);
	if (!scopedWrites)
		return;
	const session = getSession(context);
	const filters = new Map();
	for (const target of scopedTables)
		await filterFor(target);
	const pending = new Map();
	return { existing, changed, deleted, finish, validatePath, validateInsert, validateDelete, scopedKeys, deny, unavailable };

	function requireTransaction() {
		if (!session.transactionActive || session.transactionLess || session.engine === 'sap')
			deny();
	}

	function changed(target, row, parent, relation) {
		const checks = pending.get(row) || [];
		if (!checks.some(check => check.parent === parent && check.relation === relation))
			checks.push({ target, parent, relation });
		pending.set(row, checks);
	}

	function deleted(row) {
		pending.delete(row);
	}

	async function finish() {
		for (const [row, checks] of pending) {
			for (const { target, parent, relation } of checks)
				await verify(target, row, parent, relation);
		}
	}

	async function scopedKeys(target, rows) {
		let keys = emptyFilter;
		for (const row of rows) {
			let pk = emptyFilter;
			for (const col of target._primaryColumns)
				pk = pk.and(context, col.eq(context, row[col.alias]));
			if (pk === emptyFilter)
				deny();
			keys = keys.or(context, pk);
		}
		if (keys === emptyFilter)
			deny();
		return keys.and(context, await filterFor(target));
	}

	async function filterFor(target) {
		if (!filters.has(target)) {
			const name = names.get(target);
			const filter = name && await resolveFilter(name, target);
			const sql = filter && negotiateFilter(context, filter, target, true);
			filters.set(target, sql?.sql() ? sql.prepend('(').append(')') : emptyFilter);
		}
		return filters.get(target);
	}

	async function existing(target, key, parent, relation) {
		requireTransaction();
		if (!Array.isArray(key) || key.length !== target._primaryColumns.length || key.some(v => !['number', 'string', 'boolean'].includes(typeof v)))
			unavailable();
		const pk = Object.fromEntries(target._primaryColumns.map((col, i) => [col.alias, key[i]]));
		await verify(target, pk, parent, relation, true);
	}

	async function verify(target, row, parent, relation, lock = false) {
		let filter = await scopedKeys(target, [row]);
		if (relation)
			filter = filter.and(context, foreignKeyFilter(context, relation.joinRelation, parent));
		const columns = Object.fromEntries(target._primaryColumns.map(col => [col.alias, true]));
		if (lock && (session.engine !== 'sqlite' || strategy?.forUpdate || strategy?.skipLocked)) {
			columns.forUpdate = true;
			columns.skipLocked = !!strategy?.skipLocked;
		}
		const rows = await target.getManyDto(context, filter, columns);
		if (!rows.length)
			unavailable();
	}

	function validatePath(target, path, relation) {
		const name = path[0];
		if (target._columns.some(col => col.alias === name)) {
			if (target._primaryColumns.some(col => col.alias === name)
				|| relation?.joinRelation.columns.some(col => col.alias === name))
				deny();
		}
		else {
			const rel = target._relations[name];
			if (!rel?.joinRelation || rel.isMany && path.length < 2)
				deny();
		}
	}

	function validateInsert(target, value, options) {
		requireTransaction();
		// A conflict-handling insert may update an existing, invisible row.
		if (!value || typeof value !== 'object' || Array.isArray(value)
			|| options.concurrency && options.concurrency !== 'optimistic'
			|| target._primaryColumns.some(col => options[col.alias]?.concurrency && options[col.alias].concurrency !== 'optimistic')
			|| Object.keys(value).some(name => !target._columns.some(col => col.alias === name)
				&& !target._relations[name]?.joinRelation))
			deny();
	}

	function validateDelete(target, seen = new Set()) {
		if (seen.has(target))
			return;
		seen.add(target);
		for (const rel of Object.values(target._relations)) {
			if (!rel.joinRelation)
				continue;
			if (names.has(rel.childTable))
				deny();
			validateDelete(rel.childTable, seen);
		}
	}

	function hasScopedProjection(projection) {
		if (!projection || typeof projection !== 'object')
			return false;
		if (isAdHocRelation(projection) && tables[projection.table] && reachableFilters(tables[projection.table]).length)
			return true;
		return Object.values(projection).some(hasScopedProjection);
	}

	function validateProjection(target, projection) {
		if (projection && typeof projection === 'object' && ('path' in projection || 'args' in projection))
			deny();
		for (const [name, value] of Object.entries(projection || {})) {
			if (isAdHocRelation(value)) {
				const child = tables[value.table];
				if (!child)
					deny();
				validateProjection(child, value.strategy);
			}
			else if (Object.hasOwn(target._relations, name) && value !== false) {
				const child = target._relations[name].childTable;
				validateProjection(child, value);
			}
			else if (value && typeof value === 'object') {
				if (name === 'orderBy' && Array.isArray(value) && value.every(v => typeof v === 'string'))
					continue;
				validateExpression(target, value);
			}
		}
	}

	// PATCH projections are reads. Only accept predicates on mapped columns;
	// a request expression must never dispatch another table operation.
	function validateExpression(target, expr) {
		if (Array.isArray(expr)) {
			expr.forEach(arg => validateExpression(target, arg));
			return;
		}
		if (!expr || typeof expr !== 'object')
			return;
		if (Object.keys(expr).length === 1 && typeof expr.__columnRef === 'string' && /^(?:\$(?:root|scope\.s\d+)\.)?\w+$/.test(expr.__columnRef))
			return;
		if (Object.keys(expr).length !== 2 || typeof expr.path !== 'string' || !Array.isArray(expr.args))
			deny();
		const parts = expr.path.split('.');
		const op = parts.pop();
		for (const part of parts) {
			if (Object.hasOwn(target._relations, part)) {
				target = target._relations[part].childTable;
			}
			else if (!target._columns.some(col => col.alias === part))
				deny();
		}
		if (!/^(_aggregate|groupCount|where|and|or|not|eq|equal|ne|notEqual|lt|lessThan|le|lessThanOrEqual|gt|greaterThan|ge|greaterThanOrEqual|in|between|startsWith|endsWith|contains|exists|any|all|none|count)$/i.test(op))
			deny();
		expr.args.forEach(arg => validateExpression(target, arg));
	}
}

module.exports = patchScope;
