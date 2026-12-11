/**
 * Prisma seed: creates a super-admin role with every permission and one admin user
 * (azim@example.local). On first run, prints a one-time password to the console.
 * Re-runs are idempotent: permissions are upserted, the admin user is created only
 * when missing.
 */
import crypto from "node:crypto";

import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

import { ALL_PERMISSIONS } from "../src/lib/auth/permissions";

const prisma = new PrismaClient();

async function main() {
  console.log("[seed] upserting permissions");
  for (const p of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { resource_action: { resource: p.resource, action: p.action } },
      update: {},
      create: { resource: p.resource, action: p.action },
    });
  }
  const allPerms = await prisma.permission.findMany();

  console.log("[seed] upserting super-admin role");
  const superAdmin = await prisma.role.upsert({
    where: { name: "Super Admin" },
    update: { description: "Full access to every module and setting." },
    create: { name: "Super Admin", description: "Full access to every module and setting." },
  });
  // Attach every permission to super-admin (idempotent).
  for (const perm of allPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: superAdmin.id, permissionId: perm.id } },
      update: {},
      create: { roleId: superAdmin.id, permissionId: perm.id },
    });
  }

  console.log("[seed] upserting staff role (orders + products + inventory view)");
  const staffPerms = allPerms.filter(
    (p) =>
      (["orders", "products", "inventory", "customers", "dashboard"].includes(p.resource) && p.action === "view") ||
      (p.resource === "inventory" && p.action === "edit"),
  );
  const staff = await prisma.role.upsert({
    where: { name: "Staff" },
    update: { description: "View orders, products, inventory, customers. Can edit inventory." },
    create: { name: "Staff", description: "View orders, products, inventory, customers. Can edit inventory." },
  });
  for (const perm of staffPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: staff.id, permissionId: perm.id } },
      update: {},
      create: { roleId: staff.id, permissionId: perm.id },
    });
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@dashboard.local").toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existing) {
    const tempPassword = process.env.SEED_ADMIN_PASSWORD ?? crypto.randomBytes(9).toString("base64url");
    const passwordHash = await bcrypt.hash(tempPassword, 12);
    const user = await prisma.user.create({
      data: {
        email: adminEmail,
        name: process.env.SEED_ADMIN_NAME ?? "Dashboard Admin",
        passwordHash,
      },
    });
    await prisma.userRole.create({ data: { userId: user.id, roleId: superAdmin.id } });
    console.log("");
    console.log("================= ADMIN LOGIN (SAVE THIS) =================");
    console.log(`  Email:    ${adminEmail}`);
    console.log(`  Password: ${tempPassword}`);
    console.log("  (change it after your first sign-in)");
    console.log("===========================================================");
  } else {
    console.log(`[seed] admin user ${adminEmail} already exists — skipping`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
