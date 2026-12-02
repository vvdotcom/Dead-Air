// Placeholder for scripts owned by later spec rows. Hooks call them with `npm run --if-present`,
// so they must exist and exit 0 until their row implements them.
const [name = 'unknown', row = '?'] = process.argv.slice(2);
console.log(`STUB ${name}: owned by row ${row}`);
