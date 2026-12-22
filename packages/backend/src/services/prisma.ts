import { PrismaClient } from '@prisma/client';
require('../../scripts/storage.cjs');
export const prisma = new PrismaClient();
