const readFilter = require('../../readFilter');
var newDiscriminatorSql = require('./newDiscriminatorSql');
var newParameterized = require('../../../table/query/newParameterized');

function newWhereSql(context, table, filter, alias) {
	var separator = ' where';
	var result = newParameterized('');
	const visibility = readFilter(context, table, alias);
	if (visibility)
		filter = filter.sql() ? filter.prepend('(').append(') AND ').append(visibility) : visibility;
	if (filter.sql()) {
		result = filter.prepend(separator + ' ');
		separator = ' AND';
	}
	const discriminator = newDiscriminatorSql(context, table, alias);
	if (discriminator)
		result = result.append(separator + discriminator);
	return result;
}

module.exports = newWhereSql;