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

test.each(['express', 'hono'])('%s keeps the server filter and bulk delete policy', async adapter => {
	const db = map.sqlite(':memory:');
	const config = { item: { baseFilter: db => db.item.id.eq(1), disableBulkDeletes: true } };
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
	}
	finally {
		if (server)
			await new Promise(resolve => server.close(resolve));
		await db.close();
	}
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
