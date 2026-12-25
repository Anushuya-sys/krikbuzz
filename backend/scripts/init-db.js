import { readFile } from 'node:fs/promises';
import { config } from '../src/config.js';
import { createPool } from '../src/db.js';

const db = createPool(config.databaseUrl);
await db.query(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));
await db.end();
console.log('Schema applied');
