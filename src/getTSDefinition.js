const typeMap = {
	StringColumn: 'string',
	BooleanColumn: 'boolean',
	UUIDColumn: 'string',
	BinaryColumn: 'string',
	JSONColumn: 'object',
	DateColumn: 'Date | string',
	NumberColumn: 'number',
};

function getTSDefinition(tableConfigs, {isNamespace = false, isHttp = false} = {}) {
	const rootTablesAdded = new Map();
	const tableNames = new Set();
	const tablesAdded = new Map();
	let src = '';
	const defs = tableConfigs.map(getTSDefinitionTable).join('');
	const tables = tableConfigs.reduce((tables, x) => {
		tables[x.name] = x.table;
		return tables;
	}, {});
	src += getPrefixTs(isNamespace);
	if (isNamespace)
		src += startNamespace(tables, isHttp);
	src += defs;
	src += getAdHocScopeTs(tables);
	src += getRdbClientTs(tables, isHttp);
	if (isNamespace)
		src += '}';
	return src;


	function getTSDefinitionTable({table, customFilters, name}) {
		let Name = name.substr(0, 1).toUpperCase() + name.substr(1);
		name = name.substr(0, 1).toLowerCase() + name.substr(1);
		let result = '' + getTable(table, Name, name, customFilters);
		return result;
	}

	function getTable(table, Name, name, customFilters) {
		const _columns = columns(table);
		const _tableRelations = tableRelations(table);
		return `
export interface ${Name}Table {
	count(filter?: RawFilter): Promise<number>;
	getAll(): Promise<${Name}Array>;
	getAll(fetchingStrategy: ${Name}Strategy): Promise<${Name}Array>;
	getMany: {
		<Strategy extends ${Name}Strategy>(fetchingStrategy: Strategy): Promise<${Name}AdHocArray<Strategy>>;
		(filter?: RawFilter): Promise<${Name}Array>;
		(filter: RawFilter, fetchingStrategy: ${Name}Strategy): Promise<${Name}Array>;
		(${name}s: Array<${Name}>): Promise<${Name}Array>;
		(${name}s: Array<${Name}>, fetchingStrategy: ${Name}Strategy): Promise<${Name}Array>;
		plain<Strategy extends ${Name}Strategy>(fetchingStrategy: Strategy): Promise<Array<${Name} & AdHocProperties<Strategy>>>;
		plain(filter?: RawFilter): Promise<${Name}[]>;
		plain<Strategy extends ${Name}Strategy>(filter: RawFilter, fetchingStrategy: Strategy): Promise<Array<${Name} & AdHocProperties<Strategy>>>;
		plain(${name}s: Array<${Name}>): Promise<${Name}[]>;
		plain<Strategy extends ${Name}Strategy>(${name}s: Array<${Name}>, fetchingStrategy: Strategy): Promise<Array<${Name} & AdHocProperties<Strategy>>>;
	};
	getOne: {
		<Strategy extends ${Name}Strategy>(fetchingStrategy: Strategy): Promise<${Name}AdHocRow<Strategy>>;
		(filter?: RawFilter): Promise<${Name}Row>;
		(filter?: RawFilter, fetchingStrategy?: ${Name}Strategy): Promise<${Name}Row>;
		(${name}: ${Name}): Promise<${Name}Row>;
		(${name}: ${Name}, fetchingStrategy: ${Name}Strategy): Promise<${Name}Row>;
		plain<Strategy extends ${Name}Strategy>(fetchingStrategy: Strategy): Promise<(${Name} & AdHocProperties<Strategy>) | undefined>;
		plain(filter?: RawFilter): Promise<${Name} | undefined>;
		plain<Strategy extends ${Name}Strategy>(filter: RawFilter | undefined, fetchingStrategy: Strategy): Promise<(${Name} & AdHocProperties<Strategy>) | undefined>;
		plain(${name}: ${Name}): Promise<${Name} | undefined>;
		plain<Strategy extends ${Name}Strategy>(${name}: ${Name}, fetchingStrategy: Strategy): Promise<(${Name} & AdHocProperties<Strategy>) | undefined>;
	};
	getById: {
		(${getIdArgs(table)}): Promise<${Name}Row>;
		(${getIdArgs(table)}, fetchingStrategy: ${Name}Strategy): Promise<${Name}Row>;
		plain(${getIdArgs(table)}): Promise<${Name} | undefined>;
		plain<Strategy extends ${Name}Strategy>(${getIdArgs(table)}, fetchingStrategy: Strategy): Promise<(${Name} & AdHocProperties<Strategy>) | undefined>;
	};

	replace(${name}s: ${Name}[] | ${Name}): Promise<void>;
	replace(${name}s: ${Name}[], fetchingStrategy: ${Name}Strategy): Promise<${Name}Array>;
	replace(${name}: ${Name}, fetchingStrategy: ${Name}Strategy): Promise<${Name}Row>;
	
	update(${name}: ${Name}): Promise<void>;
	update(${name}: ${Name}, whereStrategy: ${Name}Strategy): Promise<void>;
	update(${name}: ${Name}, whereStrategy: ${Name}Strategy): Promise<void>;
	update(${name}: ${Name}, whereStrategy: ${Name}Strategy, fetchingStrategy: ${Name}Strategy): Promise<${Name}Row[]>;

	updateChanges(${name}s: ${Name}[], old${name}s: ${Name}[]): Promise<${Name}Array>;
	updateChanges(${name}s: ${Name}[],old${name}s: ${Name}[], fetchingStrategy: ${Name}Strategy): Promise<${Name}Array>;
	updateChanges(${name}: ${Name}, old${name}: ${Name}): Promise<${Name}Row>;
	updateChanges(${name}: ${Name},old${name}: ${Name}, fetchingStrategy: ${Name}Strategy): Promise<${Name}Row>;
	
	insert(${name}s: ${Name}[]): Promise<${Name}Array>;
	insert(${name}s: ${Name}[], fetchingStrategy: ${Name}Strategy): Promise<${Name}Array>;
	insert(${name}: ${Name}): Promise<${Name}Row>;
	insert(${name}: ${Name}, fetchingStrategy: ${Name}Strategy): Promise<${Name}Row>;
	insertAndForget(${name}s: ${Name}[]): Promise<void>;
	insertAndForget(${name}: ${Name}): Promise<void>;
	delete(filter?: RawFilter): Promise<void>;
	delete(${name}s: Array<${Name}>): Promise<void>;
	deleteCascade(filter?: RawFilter): Promise<void>;
	deleteCascade(${name}s: Array<${Name}>): Promise<void>;
	proxify(${name}s: ${Name}[]): ${Name}Array;
	proxify(${name}s: ${Name}[], fetchingStrategy: ${Name}Strategy): ${Name}Array;
	proxify(${name}: ${Name}): ${Name}Row;
	proxify(${name}: ${Name}, fetchingStrategy: ${Name}Strategy): ${Name}Row;
	patch(patch: JsonPatch): Promise<void>;
	patch(patch: JsonPatch, concurrency: ${Name}Concurrency, fetchingStrategy?: ${Name}Strategy): Promise<void>;	
	customFilters: ${Name}CustomFilters;
	${_columns}
	${_tableRelations}
}

export interface ${Name}ExpressConfig {
	baseFilter?: RawFilter | ((context: ExpressContext) => RawFilter | Promise<RawFilter>);
    customFilters?: Record<string, (context: ExpressContext,...args: any[]) => RawFilter | Promise<RawFilter>>;
    concurrency?: ${Name}Concurrency;
    readonly?: boolean;
    disableBulkDeletes?: boolean;
}

export interface ${Name}HonoConfig {
	baseFilter?: RawFilter | ((context: HonoContext) => RawFilter | Promise<RawFilter>);
    customFilters?: Record<string, (context: HonoContext,...args: any[]) => RawFilter | Promise<RawFilter>>;
    concurrency?: ${Name}Concurrency;
    readonly?: boolean;
    disableBulkDeletes?: boolean;
}

export interface ${Name}CustomFilters {
	${getCustomFilters(customFilters)}
}

export interface ${Name}Array extends Array<${Name}> {
	saveChanges(): Promise<void>;
	saveChanges(concurrency: ${Name}Concurrency, fetchingStrategy?: ${Name}Strategy): Promise<void>;
	acceptChanges(): void;
	clearChanges(): void;
	refresh(): Promise<void>;
	refresh(fetchingStrategy: ${Name}Strategy): Promise<void>;
	delete(): Promise<void>;
	delete(options: ${Name}Concurrency): Promise<void>;
}

export interface ${Name}Row extends ${Name} {
	saveChanges(): Promise<void>;
	saveChanges(concurrency: ${Name}Concurrency, fetchingStrategy?: ${Name}Strategy): Promise<void>;
	acceptChanges(): void;
	clearChanges(): void;
	refresh(): Promise<void>;
	refresh(fetchingStrategy: ${Name}Strategy): Promise<void>;
	delete(): Promise<void>;
	delete(options: ${Name}Concurrency): Promise<void>;
}

${Concurrency(table, Name, true)}
`;
	}

	function getIdArgs(table) {
		let result = [];
		for (let i = 0; i < table._primaryColumns.length; i++) {
			let column = table._primaryColumns[i];
			result.push(`${column.alias}: ${typeMap[column.tsType]}`);
		}
		return result.join(', ');
	}


	function tableRelations(table) {
		let relations = table._relations;
		let result = '';
		for (let relationName in relations) {
			const tableName = getTableName(relations[relationName], relationName);
			result += `${relationName}: ${tableName}RelatedTable;`;
		}
		return result;
	}


	function columns(table) {
		let result = '';
		let separator = '';
		for (let i = 0; i < table._columns.length; i++) {
			let column = table._columns[i];
			result += `${separator}${column.alias} : ${column.tsType};`;
			separator = `
	`;
		}
		return result;
	}

	function Concurrency(table, name, isRoot) {
		name = pascalCase(name);
		if (!isRoot) {
			if (tablesAdded.has(table))
				return '';
			else {
				tablesAdded.set(table, name);
			}
		}
		let otherConcurrency = '';
		let concurrencyRelations = '';
		let strategyRelations = '';
		let regularRelations = '';
		let relations = table._relations;
		let relationName;

		let separator = `
	`;
		let visitor = {};
		visitor.visitJoin = function(relation) {
			const tableTypeName = getTableName(relation, relationName);

			otherConcurrency += `${Concurrency(relation.childTable, tableTypeName)}`;
			concurrencyRelations += `${relationName}?: ${tableTypeName}Concurrency;${separator}`;
			strategyRelations += `${relationName}?: ${tableTypeName}Strategy<Root> | boolean;${separator}`;
			regularRelations += `${relationName}?: ${tableTypeName} | null;${separator}`;
		};
		visitor.visitOne = visitor.visitJoin;
		visitor.visitMany = function(relation) {
			const tableTypeName = getTableName(relation, relationName);
			otherConcurrency += `${Concurrency(relation.childTable, tableTypeName)}`;
			concurrencyRelations += `${relationName}?: ${tableTypeName}Concurrency;${separator}`;
			strategyRelations += `${relationName}?: ${tableTypeName}Strategy<Root> | boolean;${separator}`;
			regularRelations += `${relationName}?: ${tableTypeName}[] | null;${separator}`;
		};

		for (relationName in relations) {
			var relation = relations[relationName];
			relation.accept(visitor);
		}

		let row = '';
		let adHocResultTypes = `
export type ${name}AdHocRow<Strategy extends ${name}Strategy> = ${name}Row & AdHocProperties<Strategy>;
export type ${name}AdHocArray<Strategy extends ${name}Strategy> = ${name}Array & Array<${name}AdHocRow<Strategy>>;
`;
		if (!isRoot) {
			adHocResultTypes = '';
			row = `export interface ${name}RelatedTable {
	${columns(table)}
	${tableRelations(table)}
	all: (selector: (table: ${name}RelatedTable) => RawFilter) => Filter;
	any: (selector: (table: ${name}RelatedTable) => RawFilter) => Filter;
	none: (selector: (table: ${name}RelatedTable) => RawFilter) => Filter;
	exists: () => Filter;	
}`;
		}

		return `
export interface ${name}Concurrency {
	readonly?: boolean;
	concurrency?: Concurrency;
	${concurrencyColumns(table)}
	${concurrencyRelations}
}

export interface ${name} {
	${regularColumns(table)}
	${regularRelations}
}

export interface ${name}TableBase {	
	${columns(table)}
	${tableRelations(table)}
}


export interface ${name}AdHocTable<Root, Current> {
	many(fetchingStrategy?: ${name}AdHocStrategy<Root, Current>): AdHocMany<${name}>;
	one(fetchingStrategy?: ${name}AdHocStrategy<Root, Current>): AdHocOne<${name}>;
}

export interface ${name}Strategy<Root = ${name}TableBase> {
	[property: string]: boolean | number | string | object | undefined
		| ((table: ${name}TableBase, context: AdHocFactoryContext<Root, ${name}TableBase>) => unknown);
	${strategyColumns(table)}
	${strategyRelations}
	limit?: number;
	offset?: number;
	orderBy?: Array<${orderByColumns(table)}> | ${orderByColumns(table)};
	where?: (table: ${name}TableBase) => RawFilter;
	forUpdate?: boolean;
	skipLocked?: boolean;
}

export type ${name}AdHocStrategy<Root, Current> = Omit<${name}Strategy<Root>, 'where' | 'forUpdate' | 'skipLocked'> & {
	where?: RawFilter | ((table: ${name}TableBase) => RawFilter);
	forUpdate?: never;
	skipLocked?: never;
};

${adHocResultTypes}

${otherConcurrency}

${row}`;

	}

	function getTableName(relation, relationName) {
		let name = rootTablesAdded.get(relation.childTable);
		if (name)
			return name;
		else {
			let name = pascalCase(relationName);
			let count = 2;
			while (tableNames.has(name)) {
				name = name + 'x' + count;
				count++;
			}
			rootTablesAdded.set(relation.childTable, name);
			tableNames.add(name);
			return name;
		}
	}
}

function getAdHocScopeTs(tables) {
	const dbProperties = Object.keys(tables)
		.map(name => `\t${name}: ${pascalCase(name)}AdHocTable<Root, Current>;`)
		.join('\n');
	return `
export interface AdHocDb<Root, Current> {
${dbProperties}
}
export interface AdHocFactoryContext<Root, Current> {
	db: AdHocDb<Root, Current>;
	root: Root;
}
`;
}

function regularColumns(table) {
	let result = '';
	let separator = '';
	for (let i = 0; i < table._columns.length; i++) {
		let column = table._columns[i];
		if (column._notNull)
			result += `${separator}${column.alias} : ${typeMap[column.tsType]};`;
		else
			result += `${separator}${column.alias}? : ${typeMap[column.tsType]} | null;`;
		separator = `
	`;
	}
	return result;
}

function orderByColumns(table) {
	let result = '';
	let separator = '';
	for (let i = 0; i < table._columns.length; i++) {
		let column = table._columns[i];
		result += `${separator}'${column.alias}' | '${column.alias} desc'`;
		separator = '| ';
	}
	return result;
}


function pascalCase(name) {
	return name[0].toUpperCase() + name.substr(1);
}

function concurrencyColumns(table) {
	let result = '';
	let separator = '';
	for (let i = 0; i < table._columns.length; i++) {
		let column = table._columns[i];
		result += `${separator}${column.alias}? : ColumnConcurrency;`;
		separator = `
	`;
	}
	return result;
}

function strategyColumns(table) {
	let primarySet = new Set(table._primaryColumns);
	let result = '';
	let separator = '';
	for (let i = 0; i < table._columns.length; i++) {
		let column = table._columns[i];
		if (primarySet.has(column))
			continue;
		result += `${separator}${column.alias}? : boolean;`;
		separator = `
	`;
	}
	return result;
}

function getCustomFilters(filters) {
	return getLeafNames(filters);

	function getLeafNames(obj, tabs = '\t\t\t\t\t') {
		let result = '';
		for (let p in obj) {
			if (typeof obj[p] === 'object' && obj[p] !== null) {
				result += '\n' + tabs + p + ': {' + tabs + getLeafNames(obj[p], tabs + '\t');
				result += '\n' + tabs + '}';
			}
			else if (typeof obj[p] === 'function')
				result += '\n' + tabs + p + ': (' + getParamNames(obj[p]) + ') => import(\'orange-orm\').Filter;';
		}
		return result;
	}
}

function getParamNames(func) {
	let STRIP_COMMENTS = /((\/\/.*$)|(\/\*[\s\S]*?\*\/))/mg;
	let ARGUMENT_NAMES = /([^\s,]+)/g;

	let fnStr = func.toString().replace(STRIP_COMMENTS, '');
	let result = fnStr.slice(fnStr.indexOf('(') + 1, fnStr.indexOf(')')).match(ARGUMENT_NAMES);
	if (result === null)
		return '';
	return result.slice(1).join(': unknown, ') + ': unknown';
}

function getPrefixTs(isNamespace) {
	if (isNamespace)
		return `
/* eslint-disable @typescript-eslint/no-empty-interface */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { BooleanColumn, JSONColumn, UUIDColumn, DateColumn, NumberColumn, BinaryColumn, StringColumn, Concurrency, Filter, RawFilter, TransactionOptions, Pool, Express, Hono, Url, ColumnConcurrency, JsonPatch } from 'orange-orm';
export { RequestHandler } from 'express';
export { Concurrency, Filter, RawFilter, Config, TransactionOptions, Pool } from 'orange-orm';
export = r;
declare function r(config: Config): r.RdbClient;
type HttpInterceptorManager<T> = {
	use(onFulfilled?: (value: T) => T | Promise<T>, onRejected?: (error: any) => any): string;
	eject(id: string): void;
};
type HttpRequestConfig = {
	baseURL?: string;
	url?: string;
	method?: string;
	headers: Record<string, string>;
	data?: any;
};
type HttpResponse<T = any> = {
	data: T;
	status: number;
	statusText: string;
	headers: Record<string, string>;
	config: HttpRequestConfig;
};
interface AdHocMany<T> {
	readonly __rdbAdHocRelation: 'many';
	readonly table: string;
	readonly strategy: Record<string, unknown>;
	readonly __result?: T[];
}
interface AdHocOne<T> {
	readonly __rdbAdHocRelation: 'one';
	readonly table: string;
	readonly strategy: Record<string, unknown>;
	readonly __result?: T | null;
}
type AdHocProperties<Strategy> = {
	[Property in keyof Strategy as Strategy[Property] extends (...args: any[]) => AdHocMany<any> | AdHocOne<any> ? Property : never]:
		Strategy[Property] extends (...args: any[]) => AdHocMany<infer Row> ? Row[] :
		Strategy[Property] extends (...args: any[]) => AdHocOne<infer Row> ? Row | null : never;
};
`;

	return `
/* eslint-disable @typescript-eslint/no-empty-interface */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import schema from './schema';
import type { BooleanColumn, JSONColumn, UUIDColumn, DateColumn, NumberColumn, BinaryColumn, StringColumn, Concurrency, Filter, RawFilter, TransactionOptions, Pool, Express, Hono, Url, ColumnConcurrency, JsonPatch } from 'orange-orm';
type HttpInterceptorManager<T> = {
	use(onFulfilled?: (value: T) => T | Promise<T>, onRejected?: (error: any) => any): string;
	eject(id: string): void;
};
type HttpRequestConfig = {
	baseURL?: string;
	url?: string;
	method?: string;
	headers: Record<string, string>;
	data?: any;
};
type HttpResponse<T = any> = {
	data: T;
	status: number;
	statusText: string;
	headers: Record<string, string>;
	config: HttpRequestConfig;
};
interface AdHocMany<T> {
	readonly __rdbAdHocRelation: 'many';
	readonly table: string;
	readonly strategy: Record<string, unknown>;
	readonly __result?: T[];
}
interface AdHocOne<T> {
	readonly __rdbAdHocRelation: 'one';
	readonly table: string;
	readonly strategy: Record<string, unknown>;
	readonly __result?: T | null;
}
type AdHocProperties<Strategy> = {
	[Property in keyof Strategy as Strategy[Property] extends (...args: any[]) => AdHocMany<any> | AdHocOne<any> ? Property : never]:
		Strategy[Property] extends (...args: any[]) => AdHocMany<infer Row> ? Row[] :
		Strategy[Property] extends (...args: any[]) => AdHocOne<infer Row> ? Row | null : never;
};
export default schema as RdbClient;`;
}

function startNamespace(tables, isHttp) {
	return `
declare namespace r {${getTables(isHttp)}
`;

	function getTables(isHttp) {
		let result = '';
		for (let name in tables) {
			let Name = name.substring(0, 1).toUpperCase() + name.substring(1);
			result +=
				`
	const ${name}: ${Name}Table;`;
		}
		if (!isHttp)
			result += `

	function and(filter: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
	function or(filter: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
	function not(): Filter;
	function transaction(fn: (transaction: RdbTransaction, ctx: SyncTransactionContext) => Promise<unknown>, options?: TransactionOptions): Promise<void>;
	function query(filter: RawFilter | string): Promise<unknown[]>;
	function query<T>(filter: RawFilter | string): Promise<T[]>;
	function transaction(fn: (transaction: RdbTransaction, ctx: SyncTransactionContext) => Promise<unknown>, options?: TransactionOptions): Promise<void>;
	const filter: Filter;
	function express(): Express;
	function express(config: ExpressConfig): Express;
	function hono(): Hono;
	function hono(config: HonoConfig): Hono;
`;
		else
			result += `

	const interceptors: {
		request: HttpInterceptorManager<HttpRequestConfig>;
		response: HttpInterceptorManager<HttpResponse>;
	};
	function reactive(proxyMethod: (obj: unknown) => unknown): void;	
	function and(filter: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
	function or(filter: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
	function not(): Filter;
	const filter: Filter;
`;
		return result;
	}
}

function getRdbClientTs(tables, isHttp) {
	return `
export interface RdbClient  {${getTables(isHttp)}
}
${isHttp ? '' : `
export interface RdbTransaction extends RdbClient {
	/** Held until transaction end. SQLite reserves write access to the entire main database. */
	advisoryLock(key: string): Promise<void>;
}
`}

export interface RdbConfig {
	db?: Pool | (() => Pool);
    readonly?: boolean;
    concurrency?: Concurrency;${getConcurrencyTables()}    
}

export interface MetaData {
    readonly?: boolean;
    concurrency?: Concurrency;${getConcurrencyTables()}
}

export interface ExpressConfig extends ExpressTables {
	db?: Pool | (() => Pool);
	concurrency?: Concurrency;
	readonly?: boolean;
	disableBulkDeletes?: boolean;
	hooks?: ExpressHooks;
	sync?: boolean | SyncServerConfig;
}

export interface SyncServerConfig {
	enabled?: boolean;
	changeTable?: string;
	appliedMutationsTable?: string;
	queue?: { concurrency?: number; maxPending?: number };
	limits?: {
		maxKeysPerBatch?: number;
		maxRowsPerBatch?: number;
		maxMutationsPerBatch?: number;
		maxChangeWindow?: number;
	};
}

export interface HonoConfig {
	db?: Pool | (() => Pool);
	tables?: HonoTables;
	concurrency?: Concurrency;
	readonly?: boolean;
	disableBulkDeletes?: boolean;
	hooks?: HonoHooks;
	sync?: boolean | SyncServerConfig;
}

export interface ExpressContext {
	request: import('express').Request;
	response: import('express').Response;
	client: RdbClient;
}		

export interface HonoRequest {
	method: string;
	query: Record<string, string>;
	headers: Record<string, string>;
	json(): Promise<unknown>;
}

export interface HonoResponse {
	status(code: number): HonoResponse;
	setHeader(name: string, value: string): HonoResponse;
	json(value: unknown): unknown;
	send(value: unknown): unknown;
}

export interface HonoContext {
	request: HonoRequest;
	response: HonoResponse;
	client: RdbClient;
}

export interface SyncTransactionContext {
	context: Record<string, unknown> & { operation?: string };
	memory: unknown;
}

export interface ExpressTransactionHooks {
	beforeBegin?: (db: Pool, request: import('express').Request, response: import('express').Response) => void | Promise<void>;
	afterBegin?: (db: Pool, request: import('express').Request, response: import('express').Response) => void | Promise<void>;
	beforeCommit?: (db: Pool, request: import('express').Request, response: import('express').Response) => void | Promise<void>;
	afterCommit?: (db: Pool, request: import('express').Request, response: import('express').Response) => void | Promise<void>;
	afterRollback?: (db: Pool, request: import('express').Request, response: import('express').Response, error?: unknown) => void | Promise<void>;
}

export interface ExpressHooks extends ExpressTransactionHooks {
	transaction?: ExpressTransactionHooks;
}

export interface HonoTransactionHooks {
	beforeBegin?: (db: Pool, request: HonoRequest, response: HonoResponse) => void | Promise<void>;
	afterBegin?: (db: Pool, request: HonoRequest, response: HonoResponse) => void | Promise<void>;
	beforeCommit?: (db: Pool, request: HonoRequest, response: HonoResponse) => void | Promise<void>;
	afterCommit?: (db: Pool, request: HonoRequest, response: HonoResponse) => void | Promise<void>;
	afterRollback?: (db: Pool, request: HonoRequest, response: HonoResponse, error?: unknown) => void | Promise<void>;
}

export interface HonoHooks extends HonoTransactionHooks {
	transaction?: HonoTransactionHooks;
}

export interface ExpressTables {${getExpressTables()}
}

export interface HonoTables {${getHonoTables()}
}
`;
	function getConcurrencyTables() {
		let result = '';
		for (let name in tables) {
			let Name = name.substring(0, 1).toUpperCase() + name.substring(1);
			result +=
			`
	${name}?: ${Name}Concurrency;`;
		}
		return result;
	}

	function getTables(isHttp) {
		let result = '';
		for (let name in tables) {
			let Name = name.substring(0, 1).toUpperCase() + name.substring(1);
			result +=
			`
	${name}: ${Name}Table;`;
		}
		if (isHttp)
			result += `
	(config: {db: Url}): RdbClient;
	interceptors: {
        request: HttpInterceptorManager<HttpRequestConfig>;
        response: HttpInterceptorManager<HttpResponse>;
    };
	reactive(proxyMethod: (obj: unknown) => unknown): void;
	and(filter: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
	or(filter: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
	not(): Filter;
	filter: Filter;
    createPatch(original: any[], modified: any[]): JsonPatch;
    createPatch(original: any, modified: any): JsonPatch;`;
		else
			result += `
	(config: RdbConfig): RdbClient;
	and(filter: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
	or(filter: RawFilter | RawFilter[], ...filters: RawFilter[]): Filter;
	not(): Filter;
	query(filter: RawFilter | string): Promise<unknown[]>;
	query<T>(filter: RawFilter | string): Promise<T[]>;
	transaction(fn: (transaction: RdbTransaction, ctx: SyncTransactionContext) => Promise<unknown>, options?: TransactionOptions): Promise<void>;
	filter: Filter;
	createPatch(original: any[], modified: any[]): JsonPatch;
	createPatch(original: any, modified: any): JsonPatch;
	express(): Express;
	express(config: ExpressConfig): Express;
	hono(): Hono;
	hono(config: HonoConfig): Hono;
	readonly metaData: MetaData;`;
		return result;
	}
	function getExpressTables() {
		let result = '';
		for (let name in tables) {
			let Name = name.substring(0, 1).toUpperCase() + name.substring(1);
			result +=
				`
	${name}?: boolean | ${Name}ExpressConfig;`;
		}
		return result;
	}
	function getHonoTables() {
		let result = '';
		for (let name in tables) {
			let Name = name.substring(0, 1).toUpperCase() + name.substring(1);
			result +=
				`
	${name}?: boolean | ${Name}HonoConfig;`;
		}
		return result;
	}
}

module.exports = getTSDefinition;
