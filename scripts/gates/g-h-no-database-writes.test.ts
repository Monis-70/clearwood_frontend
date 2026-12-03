import { describe, expect, it } from 'vitest';

import { databaseWrites, gate } from './g-h-no-database-writes.mjs';
import { repoFiles } from './lib.mjs';

describe('G-H no direct database write (D49)', () => {
  it('finds SQL, database clients, `docker exec` and the MySQL port', () => {
    const lines = [
      "spawnSync('docker', ['exec', 'x']); run('docker exec clearwood-local-mysql-1 mysql -e x');",
      'await db.query("UPDATE Product SET status = \'ACTIVE\' WHERE slug = ?");',
      'const sql = `INSERT INTO Coupon (code) VALUES (?)`;',
      'await prisma.$executeRaw`DELETE FROM CartItem`;',
      "import { PrismaClient } from '@prisma/client';",
      "const url = 'mysql://root:x@127.0.0.1:3317/clearwood';",
    ].join('\n');
    const findings = databaseWrites('e2e-real/proof.spec.ts', lines);
    expect(findings.map((finding) => finding.split(': ')[1])).toEqual([
      'runs a command in a container',
      'opens a MySQL connection',
      'a SQL write',
      'a SQL write',
      'a SQL write',
      'a database client',
      'a database client',
      'opens a MySQL connection',
      'the local MySQL port',
    ]);
  });

  it('leaves the storefront’s own words and API calls alone', () => {
    const lines = [
      "await page.getByRole('button', { name: 'Update cart' }).click();",
      "await request.patch('/api/v1/cart/items/x', { data: { qty: 2 } });",
      '// Restore through the admin UI: never UPDATE Product SET … (D49)',
      'const removed = await deleteFromWishlist(item);',
    ].join('\n');
    expect(databaseWrites('e2e/cart.spec.ts', lines)).toEqual([]);
  });

  it('passes on this repository', () => {
    expect(gate.check(repoFiles()).findings).toEqual([]);
  });
});
