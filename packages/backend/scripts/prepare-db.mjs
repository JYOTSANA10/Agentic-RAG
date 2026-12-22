import './storage.cjs';
import { PrismaClient } from '@prisma/client';

// On an existing SQLite database Prisma flags any new unique constraint.
// Add the nullable link and its index atomically only when the column is new.
const prisma = new PrismaClient();
try {
  await prisma.$transaction(async tx => {
    const columns = await tx.$queryRawUnsafe('PRAGMA table_info("Ticket")');
    if (columns.length && !columns.some(c => c.name === 'messageId')) {
      await tx.$executeRawUnsafe('ALTER TABLE "Ticket" ADD COLUMN "messageId" TEXT');
      await tx.$executeRawUnsafe('CREATE UNIQUE INDEX "Ticket_messageId_key" ON "Ticket"("messageId")');
    }
  });
} finally {
  await prisma.$disconnect();
}
