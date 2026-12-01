const bcrypt = require('bcrypt');
const prisma = require('./db');

/**
 * Ensures an admin user exists on server startup.
 * Credentials come from environment variables — NOT source code.
 * If the admin already exists, this is a no-op.
 */
async function bootstrapAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_FULL_NAME || 'Administrator';
  const ward = process.env.ADMIN_WARD || 'Nyeri Town';

  if (!email || !password) {
    console.warn('⚠️  ADMIN_EMAIL or ADMIN_PASSWORD not set — skipping admin bootstrap');
    return;
  }

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.log('✅ Admin bootstrap: admin already exists, skipping');
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: 'admin',
        ward,
      },
    });
    console.log(`✅ Admin bootstrap: created admin user (${email})`);
  } catch (err) {
    console.error('❌ Admin bootstrap failed:', err.message);
  }
}

module.exports = bootstrapAdmin;