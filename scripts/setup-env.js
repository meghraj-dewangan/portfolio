/** Creates the three .env files from their examples. Existing files are never overwritten. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const secret = () => crypto.randomBytes(48).toString('hex');
// always satisfies the password rules: capital, small, number, symbol
const password = () => `Pf@${crypto.randomBytes(9).toString('base64url')}7a`;

function setValue(content, key, value) {
  return content.replace(new RegExp(`^${key}=\\s*$`, 'm'), () => `${key}=${value}`);
}

for (const app of ['backend', 'admin', 'frontend']) {
  const target = path.join(root, app, '.env');
  const example = path.join(root, app, '.env.example');

  if (!fs.existsSync(example)) continue;
  if (fs.existsSync(target)) {
    console.log(`= ${app}/.env already exists, left as it is`);
    continue;
  }

  let content = fs.readFileSync(example, 'utf8');
  if (app === 'backend') {
    content = setValue(content, 'JWT_ACCESS_SECRET', secret());
    content = setValue(content, 'JWT_REFRESH_SECRET', secret());
    content = setValue(content, 'SETTINGS_ENCRYPTION_KEY', secret());
    content = setValue(content, 'ADMIN_PASSWORD', password());
  }
  fs.writeFileSync(target, content);
  console.log(`+ created ${app}/.env`);
}

console.log('\nAdmin login is ADMIN_EMAIL and ADMIN_PASSWORD from backend/.env');
console.log('Change ADMIN_EMAIL and ADMIN_PASSWORD there BEFORE the first start if you like.');
