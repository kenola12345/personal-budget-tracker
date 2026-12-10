import { hashPassword } from "../src/lib/password.js";
import { prisma } from "../src/lib/prisma.js";

// Idempotent sample data. Both accounts use the password "password123" (development only!).
await prisma.user.deleteMany();

const passwordHash = await hashPassword("password123");
await prisma.user.create({
  data: { email: "alice@example.com", name: "Alice", passwordHash },
});
await prisma.user.create({
  data: { email: "admin@example.com", name: "Admin", passwordHash, role: "ADMIN" },
});
console.warn("Seeded: alice@example.com / admin@example.com (password: password123)");
await prisma.$disconnect();
