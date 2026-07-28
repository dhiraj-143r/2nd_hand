import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();

async function main() {
  const campuses = await db.campus.findMany({
    select: { id: true, name: true, requireApprovalToList: true },
  });
  console.log('Campus approval settings:');
  for (const c of campuses) {
    console.log(`  ${c.name}: requireApprovalToList = ${c.requireApprovalToList}`);
  }
  await db.$disconnect();
}
main();
