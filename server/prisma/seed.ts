// Seed script for the starter goals (filled in on Day 7, per the build plan).
import "dotenv/config";
import { prisma } from "../src/db.js";

async function main() {
  const users = await prisma.user.count();
  console.log(`Seed: nothing to load yet (${users} user(s) in the database).`);
}

main().finally(() => prisma.$disconnect());
