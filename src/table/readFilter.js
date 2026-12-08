const newParameterized = require('./query/newParameterized');
const quote = require('./quote');

// A server filter is compiled against the mapped table name. Keep that name
// inside its own SELECT when the same table appears under another SQL alias.
function readFilter(context, table, alias) {
	const filter = context.httpReadFilters?.get(table);
	if (!filter)
		return;
	if (alias === table._dbName)
		return filter;
	const name = quote(context, table._dbName);
	const outer = quote(context, alias);
	if (!table._primaryColumns.length)
		throw Object.assign(new Error('Cannot scope a relation without a primary key.'), { status: 403 });
	const keys = table._primaryColumns.map(col => {
		const key = quote(context, col._dbName);
		return name + '.' + key + '=' + outer + '.' + key;
	});
	return newParameterized('EXISTS (SELECT 1 FROM ' + name + ' ' + name + ' WHERE ' + keys.join(' AND ') + ' AND ')
		.append(filter).append(')');
}

module.exports = readFilter;
