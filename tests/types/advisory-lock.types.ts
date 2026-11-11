import orange from '../../src';

const map = orange.map(({ table }) => ({
  item: table('item').map(({ column }) => ({ id: column('id').numeric().primary() }))
}));
const db = map.sqlite(':memory:');
db.transaction(async tx => {
  await tx.advisoryLock('invoice:123');
  // @ts-expect-error Keys must be strings.
  await tx.advisoryLock(123);
  await tx.item.getById(1);
});
// @ts-expect-error Locks are available only inside a transaction.
db.advisoryLock('key');

const http = map.http('http://localhost');
// @ts-expect-error HTTP does not expose advisory locks.
http.advisoryLock('key');
// @ts-expect-error HTTP does not expose local transactions.
http.transaction(async () => {});
const configuredHttp = map({ db: con => con.http('http://localhost') });
// @ts-expect-error HTTP does not expose local transactions.
configuredHttp.transaction(async () => {});
// @ts-expect-error HTTP does not expose advisory locks.
configuredHttp.advisoryLock('key');
const derivedHttp = db({ db: con => con.http('http://localhost') });
// @ts-expect-error HTTP does not expose local transactions.
derivedHttp.transaction(async () => {});

const commands = { rename: (args: { name: string }) => {} };
const commandDb = map({ db: con => con.sqlite(':memory:'), commands });
commandDb.transaction(async (tx, ctx) => {
  ctx.context.operation = 'rename';
  await tx.advisoryLock('rename');
  await tx.commands.rename({ name: 'updated' });
  // @ts-expect-error Transaction commands retain their argument types.
  await tx.commands.rename({ name: 123 });
});
const commandHttp = map({ db: con => con.http('http://localhost'), commands });
commandHttp.commands.rename({ name: 'updated' });
// @ts-expect-error HTTP command clients do not expose local transactions.
commandHttp.transaction(async () => {});
// @ts-expect-error HTTP commands retain their argument types.
commandHttp.commands.rename({ name: 123 });
