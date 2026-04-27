import { PrismaClient, UserRole, UserStatus } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const username = process.argv[2];
  if (!username) {
    // eslint-disable-next-line no-console
    console.error("Usage: npm run make-admin -- <username>");
    process.exitCode = 2;
    return;
  }

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    // eslint-disable-next-line no-console
    console.error(`User not found: ${username}`);
    process.exitCode = 1;
    return;
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { role: UserRole.ADMIN, status: UserStatus.APPROVED },
    select: { id: true, username: true, fullName: true, role: true, status: true },
  });

  // eslint-disable-next-line no-console
  console.log("Updated user:", updated);
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

