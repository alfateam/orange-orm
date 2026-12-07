import { expect, test, vi } from 'vitest';
import express from 'express';
import { Hono } from 'hono';
const orange = require('../src');
const hostLocal = require('../src/hostLocal');

const map = orange.map(x => ({
	item: x.table('item').map(({ column }) => ({
		id: column('id').numeric().primary()
	}))
}));

async function withHttpTable(adapter, config, run) {
	const db = map.sqlite(':memory:');
	let server;
	try {
		await db.query('create table item (id integer primary key)');
		await db.query('insert into item values (1), (2)');
		let request;
		if (adapter === 'express') {
			const app = express().use(express.json()).use(db.express(config));
			server = await new Promise(resolve => {
				const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
			});
			request = init => fetch(`http://127.0.0.1:${server.address().port}/?table=item`, init);
		}
		else {
			const app = new Hono().all('/', db.hono(config));
			request = init => app.request('/?table=item', init);
		}
		await run(request, db);
	}
	finally {
		if (server)
			await new Promise(resolve => server.close(resolve));
		await db.close();
	}
}

test.each(['express', 'hono'])('%s keeps the server filter and bulk delete policy', async adapter => {
	const config = { item: { baseFilter: db => db.item.id.eq(1), disableBulkDeletes: true } };
	await withHttpTable(adapter, config, async (request, db) => {
		const post = (path, options) => request({
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ path, args: [], options })
		});
		// A client-side preference must never replace the host's filter.
		const rows = await post('getManyDto', { baseFilter: { path: 'id.eq', args: [2] } });
		expect(rows.status).toBe(200);
		expect(await rows.json()).toEqual([{ id: 1 }]);
		expect((await post('delete', {})).status).toBe(403);
		expect(await db.query('select count(*) as total from item')).toEqual([{ total: 2 }]);
	});
});

test.each(['express', 'hono'])('%s runs PATCH hooks in the write transaction', async adapter => {
	const calls = [];
	const hooks = {
		beforeBegin: () => calls.push('beforeBegin'),
		afterBegin: (_db, req) => calls.push(req.method),
		beforeCommit: async (db, req) => {
			calls.push('beforeCommit');
			if (req.headers['x-rollback']) {
				expect(await db.item.count()).toBe(1);
				throw new Error('forced rollback');
			}
		},
		afterCommit: () => calls.push('afterCommit'),
		afterRollback: () => calls.push('afterRollback')
	};
	await withHttpTable(adapter, { hooks: { transaction: hooks } }, async (request, db) => {
		const patch = (operations, headers = {}) => request({
			method: 'PATCH',
			headers: { 'content-type': 'application/json', ...headers },
			body: JSON.stringify({ patch: operations })
		});
		const empty = await patch([]);
		expect(empty.status).toBe(200);
		expect((await empty.json()).changed).toEqual([]);
		expect(calls.splice(0)).toEqual(['beforeBegin', 'PATCH', 'beforeCommit', 'afterCommit']);

		const deletion = [{ op: 'remove', path: '/[1]', oldValue: { id: 1 } }];
		const rejected = await patch(deletion, { 'x-rollback': '1' });
		expect(rejected.ok).toBe(false);
		expect(await rejected.text()).toContain('forced rollback');
		expect(calls.splice(0)).toEqual(['beforeBegin', 'PATCH', 'beforeCommit', 'afterRollback']);
		expect(await db.item.count()).toBe(2);

		const deleted = await patch(deletion);
		expect(deleted.status).toBe(200);
		expect((await deleted.json()).changed).toEqual([]);
		expect(calls).toEqual(['beforeBegin', 'PATCH', 'beforeCommit', 'afterCommit']);
		expect(await db.item.count()).toBe(1);
	});
});

test('HTTP patch merges concurrency without replacing nested server permissions', async () => {
	const table = { _primaryColumns: [], _columns: [], _relations: {}, patch: vi.fn() };
	const lines = { _primaryColumns: [], _columns: [{ alias: 'name' }], _relations: {} };
	table._relations.lines = { childTable: lines, accept: visitor => visitor.visitMany({ childTable: lines }) };
	const permissions = { readonly: false, name: { readonly: true } };
	const host = hostLocal({
		isHttp: true, table, readonly: true, lines: permissions,
		transaction: fn => fn({ rdb: {} })
	});
	await host.patch({ patch: [], options: {
		strategy: {}, deduceStrategy: false, concurrency: 'optimistic',
		lines: { concurrency: 'skipOnConflict', name: { concurrency: 'overwrite' } }
	} });
	expect(table.patch.mock.calls[0][2]).toMatchObject({
		strategy: {}, deduceStrategy: false, concurrency: 'optimistic', readonly: true,
		lines: { readonly: false, concurrency: 'skipOnConflict', name: { readonly: true, concurrency: 'overwrite' } }
	});
	expect(permissions).toEqual({ readonly: false, name: { readonly: true } });
});
