/** Resets the owner login to the ADMIN_* values in .env (use if you are locked out). */
import { connectDB, disconnectDB } from '../config/db.js';
import { bootstrap, ensureOwner } from '../seed/bootstrap.js';

async function main() {
  await connectDB();
  await bootstrap();
  const owner = await ensureOwner({ reset: true });
  console.log(owner ? `Owner login now matches .env: ${owner.email}` : 'Nothing changed. Check ADMIN_* in .env.');
  await disconnectDB();
  process.exit(owner ? 0 : 1);
}

main().catch(async (error) => {
  console.error('Reset failed:', error.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
