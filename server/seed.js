const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcrypt');
require('dotenv').config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  // === Categories ===
  const categories = [
    { name: 'Road damage / Pothole', baseWeight: 6 },
    { name: 'Garbage collection', baseWeight: 5 },
    { name: 'Theft / Security', baseWeight: 9 },
    { name: 'Water / Drainage', baseWeight: 7 },
    { name: 'Streetlight / Electricity', baseWeight: 6 },
    { name: 'Other', baseWeight: 2 },
  ];

  for (const c of categories) {
    await prisma.category.upsert({
      where: { name: c.name },
      update: { baseWeight: c.baseWeight },
      create: c,
    });
  }
  console.log('Categories seeded');

  // === Admin (from env — never hardcoded) ===
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPass = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_FULL_NAME || 'Administrator';
  const adminWard = process.env.ADMIN_WARD || 'Nyeri Town';

  if (!adminEmail || !adminPass) {
    console.warn('⚠️  ADMIN_EMAIL / ADMIN_PASSWORD not set in .env — skipping admin seed');
  } else {
    const passwordHash = await bcrypt.hash(adminPass, 12);
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        fullName: adminName,
        email: adminEmail,
        passwordHash,
        role: 'admin',
        ward: adminWard,
      },
    });
    console.log(`✅ Admin user seeded (${adminEmail})`);
  }

  // === Citizen test user (from env, optional) ===
  const citizenEmail = process.env.CITIZEN_EMAIL || 'citizen@test.com';
  const citizenPass = process.env.CITIZEN_PASSWORD || 'Test@123';

  const citizenHash = await bcrypt.hash(citizenPass, 12);
  await prisma.user.upsert({
    where: { email: citizenEmail },
    update: {},
    create: {
      fullName: 'Test Citizen',
      email: citizenEmail,
      passwordHash: citizenHash,
      role: 'citizen',
      ward: 'Nyeri Town',
    },
  });
  console.log(`✅ Citizen user seeded (${citizenEmail})`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());