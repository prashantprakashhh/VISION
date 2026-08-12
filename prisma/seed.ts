import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import path from "path";
import { config } from "dotenv";

// Load .env.local manually since tsx doesn't load it automatically
config({ path: path.resolve(process.cwd(), ".env.local") });

const dbPath = path.resolve(process.cwd(), "prisma/dev.db");
const adapter = new PrismaLibSql({ url: `file:${dbPath}` });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const prisma = new PrismaClient({ adapter } as any);

async function main() {
  const email = process.env.ADMIN_SEED_EMAIL;
  if (!email) {
    console.error("❌ Set ADMIN_SEED_EMAIL in your .env.local before running the seed script.");
    process.exit(1);
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`❌ No user found with email: ${email}`);
    console.error("The user must sign up on QuizPrep first, then run this script.");
    process.exit(1);
  }

  await prisma.user.update({
    where: { email },
    data: { role: "ADMIN" },
  });

  console.log(`✅ ${user.name} (${email}) promoted to ADMIN in the database.`);
  console.log("✅ Admin role is stored in the application database.");
  console.log("⚠️  Then sign out and sign back in for the change to take effect.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
