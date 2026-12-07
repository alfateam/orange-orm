import { describe, test, beforeAll, afterAll, expect } from 'vitest';
const rdb = require('../src/index');
const express = require('express');
import { Hono } from 'hono';
const cors = require('cors');
const { json } = require('body-parser');
const initPg = require('./initPg');

const port = 3030;
let server;

const map = rdb.map(x => ({
	rls_test: x.table('rls_test').map(({ column }) => ({
		id: column('id').numeric().primary().notNullExceptInsert(),
		tenant_id: column('tenant_id').numeric(),
		value: column('value').string(),
	}))
}));

const db = map({ db: con => con.postgres('postgres://postgres:postgres@postgres/postgres', { size: 1 }) });

beforeAll(async () => {
	await initPg(db);
	await setupRls(db);
	hostExpress();
});

afterAll(async () => {
	if (server)
		await new Promise((resolve) => server.close(resolve));
	if (db?.close)
		await db.close();
});

describe('express RLS hooks (pg)', () => {
	test('filters rows by tenant header', async () => {
		const httpDb = map.http(`http://localhost:${port}/rdb`);
		httpDb.interceptors.request.use((config) => {
			config.headers['X-Tenant-Id'] = '1';
			return config;
		});

		const rows = await httpDb.rls_test.getMany();
		expect(rows.map(r => r.tenant_id)).toEqual([1, 1]);
	});

	test('denies rows without matching tenant', async () => {
		const httpDb = map.http(`http://localhost:${port}/rdb`);
		httpDb.interceptors.request.use((config) => {
			config.headers['X-Tenant-Id'] = '2';
			return config;
		});

		const rows = await httpDb.rls_test.getMany();
		expect(rows.map(r => r.tenant_id)).toEqual([2]);
	});
});

const config = {
	hooks: {
		transaction: {
			afterBegin: async (db, req) => {
				const raw = req.headers['x-tenant-id'];
				const tenantId = Number.parseInt(Array.isArray(raw) ? raw[0] : (raw || '0'), 10);
				const safeTenant = Number.isFinite(tenantId) ? tenantId : 0;
				await db.query('set local role rls_test_user');
				await db.query({sql: 'select set_config(\'app.tenant_id\', ?, true)', parameters: [String(safeTenant)]});
			}
		}
	}
};

function hostExpress() {
	const app = express();
	app.disable('x-powered-by')
		.use(json({ limit: '100mb' }))
		.use('/rdb', cors(), db.express(config));
	server = app.listen(port);
}

describe.each(['express', 'hono'])('%s PATCH with PostgreSQL RLS', adapter => {
	let request;
	beforeAll(() => {
		if (adapter === 'express')
			request = init => fetch(`http://localhost:${port}/rdb?table=rls_test`, init);
		else {
			const app = new Hono().all('/rdb', db.hono(config));
			request = init => app.request('/rdb?table=rls_test', init);
		}
	});

	const patch = operations => request({
		method: 'PATCH',
		headers: { 'content-type': 'application/json', 'x-tenant-id': '1' },
		body: JSON.stringify({ patch: operations })
	});

	test('returns the saved row and empty results for no changes and deletion', async () => {
		const row = await db.rls_test.insert({ tenant_id: 1, value: 'draft' });
		const path = '/[' + row.id + ']';
		const updated = await patch([{ op: 'replace', path: path + '/value', oldValue: 'draft', value: 'saved' }]);
		expect(updated.status).toBe(200);
		expect((await updated.json()).changed).toEqual([{ id: row.id, tenant_id: 1, value: 'saved' }]);

		const empty = await patch([]);
		expect(empty.status).toBe(200);
		expect((await empty.json()).changed).toEqual([]);

		const deleted = await patch([{ op: 'remove', path, oldValue: { id: row.id, tenant_id: 1, value: 'saved' } }]);
		expect(deleted.status).toBe(200);
		expect((await deleted.json()).changed).toEqual([]);
		expect(await db.rls_test.count(db.rls_test.id.eq(row.id))).toBe(0);
	});

	test('rolls back the whole PATCH when the tenant policy rejects a write', async () => {
		const first = await db.rls_test.insert({ tenant_id: 1, value: 'original' });
		const second = await db.rls_test.insert({ tenant_id: 1, value: 'original' });
		const result = await patch([
			{ op: 'replace', path: `/[${first.id}]/value`, oldValue: 'original', value: 'edited' },
			{ op: 'replace', path: `/[${second.id}]/tenant_id`, oldValue: 1, value: 2 }
		]);
		expect(result.ok).toBe(false);
		expect(await result.text()).toMatch(/row-level security/i);
		expect((await db.rls_test.getById(first.id)).value).toBe('original');
		expect((await db.rls_test.getById(second.id)).tenant_id).toBe(1);
	});
});

async function setupRls(db) {
	await db.query(`
		drop role if exists rls_test_user;
		create role rls_test_user;
		grant usage on schema public to rls_test_user;
		drop table if exists rls_test;
		create table rls_test (
			id serial primary key,
			tenant_id integer not null,
			value text not null
		);
		insert into rls_test (tenant_id, value) values
			(1, 'a'),
			(1, 'b'),
			(2, 'c');
		grant select, update, delete on rls_test to rls_test_user;
		alter table rls_test enable row level security;
		alter table rls_test force row level security;
		drop policy if exists rls_test_tenant on rls_test;
		create policy rls_test_tenant on rls_test
			for all
			using (tenant_id::text = current_setting('app.tenant_id', true))
			with check (tenant_id::text = current_setting('app.tenant_id', true));
	`);
}
