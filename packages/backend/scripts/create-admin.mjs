import './storage.cjs';
// Run this ONCE after db:push to create your first admin user
// Usage: node scripts/create-admin.mjs

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();
const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log('Admin bootstrap skipped. Set ADMIN_EMAIL and ADMIN_PASSWORD to enable it.');
    return;
  }
  const name = process.env.ADMIN_NAME || 'IT Admin';

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== 'admin') console.warn('Existing employee account left unchanged. Choose a separate admin email.');
  } else {
    await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 12),
        name,
        role: 'admin',
      },
    });
    console.log(`✅ Admin user created: ${email}`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
