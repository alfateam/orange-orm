import { beforeAll, afterAll, beforeEach, describe, expect, test } from 'vitest';
import express from 'express';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
const orange = require('../src');

const map = orange.map(x => ({
	item: x.table('patch_item').map(({ column }) => ({
		id: column('id').numeric().primary(),
		tenant: column('tenant').numeric(),
		label: column('label').string()
	})),
	line: x.table('patch_line').map(({ column }) => ({
		itemId: column('item_id').numeric().primary(),
		seq: column('seq').numeric().primary(),
		visible: column('visible').numeric(),
		label: column('label').string()
	}))
})).map(x => ({
	item: x.item.map(({ hasMany, hasOne }) => ({
		lines: hasMany(x.line).by('itemId'),
		onlyLine: hasOne(x.line).by('itemId')
	})),
	line: x.line.map(({ references }) => ({
		item: references(x.item).by('itemId'),
		sameItem: references(x.item).by('itemId')
	}))
}));

describe.each(['sqlite', 'postgres'])('%s baseFilter', provider => {
	describe.each(['express', 'hono'])('%s PATCH', adapter => {
		let db, server, client, tenant, status;

		beforeAll(async () => {
			db = provider === 'sqlite' ? map.sqlite(':memory:')
				: map.postgres('postgres://postgres:postgres@postgres/postgres', { size: 1 });
			await db.query('create temporary table patch_item (id integer primary key, tenant integer, label text)');
			await db.query('create temporary table patch_line (item_id integer, seq integer, visible integer, label text, primary key (item_id, seq))');
			const config = {
				item: { baseFilter: async (db, req) => db.item.tenant.eq(Number(req.headers['x-tenant'])) },
				line: { baseFilter: db.line.visible.eq(1) }
			};
			if (adapter === 'express') {
				const app = express().use(express.json()).use(db.express(config));
				server = await new Promise(resolve => {
					const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
				});
			}
			else {
				const app = new Hono().all('/', db.hono(config));
				server = await new Promise(resolve => {
					const listener = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' }, () => resolve(listener));
				});
			}
			client = map.http(`http://127.0.0.1:${server.address().port}/`);
			client.interceptors.request.use(req => {
				req.headers['x-tenant'] = String(tenant);
				return req;
			});
			client.interceptors.response.use(res => res, error => {
				status = error.response.status;
				throw error;
			});
		});

		beforeEach(async () => {
			tenant = 1;
			await db.query('delete from patch_line');
			await db.query('delete from patch_item');
			await db.query('insert into patch_item values (1, 1, \'draft\'), (2, 1, \'draft\'), (3, 2, \'draft\')');
			await db.query('insert into patch_line values (1, 1, 1, \'open\'), (1, 2, 0, \'hidden\'), (3, 1, 1, \'open\')');
		});

		afterAll(async () => {
			if (server)
				await new Promise(resolve => server.close(resolve));
			if (db)
				await db.close();
		});

		test('filters before paging on getMany, refresh and save', async () => {
			const settings = { lines: { orderBy: 'seq desc', limit: 1 } };
			const item = await client.item.getById(1, settings);
			expect(item.lines.map(x => x.seq)).toEqual([1]);
			await item.refresh();
			expect(item.lines.map(x => x.seq)).toEqual([1]);
			item.label = 'saved';
			await item.saveChanges();
			expect(item.lines.map(x => x.seq)).toEqual([1]);
		});

		test('keeps visible parents when all their children are hidden', async () => {
			await db.query('update patch_line set visible = 0 where item_id = 1');
			const item = await client.item.getById(1, { lines: true, onlyLine: true });
			expect(item.lines).toEqual([]);
			expect(item.onlyLine).toBeNull();
			const line = await client.line.getById(3, 1, { item: { lines: true }, sameItem: true });
			expect(line.item).toBeNull();
			expect(line.sameItem).toBeNull();
		});

		test('applies filters at each level of a nested collection', async () => {
			const line = await client.line.getById(1, 1, { item: { lines: { orderBy: 'seq' } }, sameItem: true });
			expect(line.item.lines.map(x => x.seq)).toEqual([1]);
			expect(line.sameItem.id).toBe(1);
		});

		test('scopes exists and correlated counts, including zero', async () => {
			const select = where => client.item.getMany({ where, orderBy: 'id' }).then(rows => rows.map(r => r.id));
			expect(await select(x => x.lines.exists())).toEqual([1]);
			expect(await select(x => x.lines.count().eq(1))).toEqual([1]);
			await db.query('update patch_line set visible = 0 where item_id = 1');
			expect(await select(x => x.lines.exists())).toEqual([]);
			expect(await select(x => x.lines.count().eq(0))).toEqual([1, 2]);
			const item = await client.item.getById(1, { visibleCount: x => x.count(line => line.lines.seq) });
			expect(item.visibleCount).toBe(0);
		});

		test('returns only visible related rows on save and supports composite child keys', async () => {
			const item = await client.item.getById(1, { lines: { orderBy: 'seq' } });
			item.lines[0].label = 'saved';
			await item.saveChanges();
			expect(item.lines.map(line => [line.seq, line.label])).toEqual([[1, 'saved']]);
			expect((await db.line.getById(1, 1)).label).toBe('saved');
		});

		test('rolls back the batch when access changes between fetching and saving', async () => {
			const items = await client.item.getMany({ orderBy: 'id' });
			await db.query('update patch_item set tenant = 2 where id = 2');
			for (const item of items)
				item.label = 'edited';
			await expect(items.saveChanges()).rejects.toThrow('Row not found or unavailable');
			expect(status).toBe(404);
			expect(await db.query('select distinct label from patch_item')).toEqual([{ label: 'draft' }]);
		});

		test('gives the same error for a deleted row and a row outside the filter', async () => {
			const item = await client.item.getById(1);
			tenant = 2;
			await expect(item.delete()).rejects.toThrow('Row not found or unavailable');
			expect(status).toBe(404);
			await db.query('delete from patch_item where id = 1');
			await expect(item.delete()).rejects.toThrow('Row not found or unavailable');
			expect(status).toBe(404);
		});

		test('checks the stored row on insert, insertAndForget and ownership changes', async () => {
			const item = await client.item.insert({ id: 4, tenant: 1, label: 'new' });
			item.tenant = 2;
			await expect(item.saveChanges()).rejects.toThrow('Row not found or unavailable');
			await expect(client.item.insertAndForget({ id: 5, tenant: 2, label: 'new' }))
				.rejects.toThrow('Row not found or unavailable');
			expect(await db.query('select id, tenant from patch_item where id >= 4')).toEqual([{ id: 4, tenant: 1 }]);
		});

		test('checks access with overwrite and rejects scoped conflict-handling inserts', async () => {
			const item = await client.item.getById(1);
			item.label = 'visible edit';
			await item.saveChanges({ concurrency: 'overwrite' });
			tenant = 2;
			item.label = 'stale edit';
			await expect(item.saveChanges({ concurrency: 'overwrite' })).rejects.toThrow('Row not found or unavailable');
			expect(status).toBe(404);
			const operations = client.createPatch([], [{ id: 1, tenant: 2, label: 'duplicate' }]);
			await expect(client.item.patch(operations, { concurrency: 'overwrite' })).rejects.toThrow('cannot be authorized');
			expect(status).toBe(403);
			expect((await db.item.getById(1)).label).toBe('visible edit');
		});

		test('applies the same stored-row check to patches generated by update and replace', async () => {
			await expect(client.item.update({ tenant: 2 }, x => x.id.eq(1)))
				.rejects.toThrow('Row not found or unavailable');
			await expect(client.item.replace({ id: 1, tenant: 2, label: 'edited' }))
				.rejects.toThrow('Row not found or unavailable');
			expect((await db.item.getById(1)).tenant).toBe(1);
		});

		test('allows deleting a visible leaf and rejects a cascade through filtered children', async () => {
			const line = await client.line.getById(1, 1);
			await line.delete();
			const item = await client.item.getById(1);
			await expect(item.delete()).rejects.toThrow('cannot be authorized');
			expect(status).toBe(403);
			expect(await db.query('select seq from patch_line where item_id = 1')).toEqual([{ seq: 2 }]);
		});

		test('checks a nested change against the child filter and its parent', async () => {
			const item = await client.item.getById(1, { lines: { orderBy: 'seq' } });
			await db.query('update patch_line set visible = 0 where item_id = 1');
			item.lines[0].label = 'edited';
			await expect(item.saveChanges()).rejects.toThrow('Row not found or unavailable');
			expect((await db.line.getById(1, 1)).label).toBe('open');
			const line = { itemId: 3, seq: 2, visible: 1, label: 'new' };
			const fresh = await client.item.getById(1, { lines: true });
			fresh.lines.push(line);
			await expect(fresh.saveChanges()).rejects.toThrow('cannot be authorized');
			expect(status).toBe(403);
			expect(await db.query('select seq from patch_line where item_id = 3')).toEqual([{ seq: 1 }]);
		});
	});
});
