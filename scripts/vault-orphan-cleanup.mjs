/**
 * Safe Employee Vault Orphan Inventory & Cleanup Utility (SEC-08)
 *
 * Usage:
 *   node scripts/vault-orphan-cleanup.mjs            (defaults to --dry-run)
 *   node scripts/vault-orphan-cleanup.mjs --dry-run
 *   node scripts/vault-orphan-cleanup.mjs --confirm  (deletes ONLY verified orphaned files)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const isConfirm = process.argv.includes('--confirm');

function resolveDefaultBase() {
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    return path.join(process.env.LOCALAPPDATA, 'FactoryOS-Vault');
  }
  return path.join(os.homedir(), '.local', 'share', 'FactoryOS-Vault');
}

function getTargetDirectories() {
  const docDir = path.resolve(
    process.env.EMPLOYEE_DOCUMENTS_DIR || path.join(resolveDefaultBase(), 'employee-documents'),
  );
  const photoDir = path.resolve(
    process.env.EMPLOYEE_PHOTOS_DIR || path.join(resolveDefaultBase(), 'employee-photos'),
  );
  const legacyDocDir = path.resolve(process.cwd(), 'private', 'employee-documents');
  const legacyPhotoDir = path.resolve(process.cwd(), 'private', 'employee-photos');

  return Array.from(new Set([docDir, photoDir, legacyDocDir, legacyPhotoDir]));
}

async function run() {
  try {
    const dbDocs = await prisma.employeeDocument.findMany({
      where: { deletedAt: null },
      select: { storageKey: true },
    });
    const dbPhotos = await prisma.employee.findMany({
      where: { deletedAt: null, photoStorageKey: { not: null } },
      select: { photoStorageKey: true },
    });

    const activeKeys = new Set([
      ...dbDocs.map((d) => d.storageKey),
      ...dbPhotos.map((p) => p.photoStorageKey).filter(Boolean),
    ]);

    const dirs = getTargetDirectories();
    const inventory = [];

    for (const dir of dirs) {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        const fullPath = path.join(dir, name);
        const stat = fs.statSync(fullPath);
        if (!stat.isFile()) continue;
        const referenced = activeKeys.has(name);
        const fd = fs.openSync(fullPath, 'r');
        const buf = Buffer.alloc(12);
        const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
        fs.closeSync(fd);
        inventory.push({
          fileName: name,
          directory: dir,
          insideOneDrive: dir.toLowerCase().includes('onedrive'),
          sizeBytes: stat.size,
          lastModified: stat.mtime.toISOString(),
          headerPreview: buf.subarray(0, bytesRead).toString('latin1').replace(/[^\x20-\x7E]/g, '.'),
          status: referenced ? 'REFERENCED' : 'ORPHANED',
        });
      }
    }

    const orphans = inventory.filter((item) => item.status === 'ORPHANED');
    let deletedCount = 0;

    if (isConfirm) {
      for (const orphan of orphans) {
        const target = path.join(orphan.directory, orphan.fileName);
        if (fs.existsSync(target)) {
          fs.unlinkSync(target);
          deletedCount++;
        }
      }
    }

    console.log(
      JSON.stringify(
        {
          mode: isConfirm ? 'CONFIRMED_DELETE' : 'DRY_RUN',
          activeDatabaseDocuments: dbDocs.length,
          activeDatabasePhotos: dbPhotos.length,
          scannedDirectories: dirs,
          totalFilesFound: inventory.length,
          orphanedCount: orphans.length,
          deletedCount,
          inventory,
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Vault cleanup error:', err);
  process.exit(1);
});
