var newColumnSql = require('./singleQuery/newShallowColumnSql');
var newWhereSql = require('../../../table/query/singleQuery/newWhereSql');
var newParameterized = require('../../../table/query/newParameterized');
var lockSql = require('../../../table/query/singleQuery/lockSql');

function _new(context, table, filter, span, alias, subQueries, orderBy, limit, offset) {
	var columnSql = newColumnSql(context, table, alias, span);
	var whereSql = newWhereSql(context, table, filter, alias);
	if (limit)
		limit = limit + ' ';
	const tableHint = lockSql.tableHintSql(context, span);

	let join = newParameterized('');
	const set = new Set();
	for (let key in span.aggregates) {
		const agg = span.aggregates[key];
		for (let sql of agg.joins) {
			const key = typeof sql === 'string' ? sql : sql.sql();
			if (!set.has(key)) {
				join = join.append(sql);
				set.add(key);
			}
		}
	}


	return newParameterized('select ' + limit + columnSql).append(subQueries).append(' from ' + `[${table._dbName}] [${alias}]` + tableHint).append(join).append(whereSql).append(orderBy + offset);
}

module.exports = _new;
