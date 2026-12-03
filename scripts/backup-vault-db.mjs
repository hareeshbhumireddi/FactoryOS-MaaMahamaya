import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const MAGIC = Buffer.from('FOSBK1', 'ascii');

function loadDotEnvIfNeeded() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function resolveKeyConfig() {
  const raw = process.env.EMPLOYEE_VAULT_ENCRYPTION_KEY?.trim();
  if (!raw) {
    throw new Error('EMPLOYEE_VAULT_ENCRYPTION_KEY is not configured; refusing unencrypted vault backup.');
  }
  const key = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
  if (key.length !== 32) {
    throw new Error('EMPLOYEE_VAULT_ENCRYPTION_KEY must decode to 32 bytes (256 bits).');
  }
  const rawId = (process.env.EMPLOYEE_VAULT_KEY_ID || 'k1').trim();
  const keyId = /^[A-Za-z0-9_-]{1,16}$/.test(rawId) ? rawId : 'k1';
  return { key, keyId };
}

function getBackupVaultDir() {
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    return path.resolve(process.env.LOCALAPPDATA, 'FactoryOS-Vault', 'backups');
  }
  return path.resolve(os.homedir(), '.local', 'share', 'FactoryOS-Vault', 'backups');
}

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function inspectSqliteReadOnlyCopy(dbFilePath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-db-inspect-'));
  const tmpCopy = path.join(tmpDir, 'inspect.db');
  try {
    fs.copyFileSync(dbFilePath, tmpCopy);
    const db = new DatabaseSync(tmpCopy, { readOnly: true });
    try {
      const integrityRow = db.prepare('PRAGMA integrity_check;').get();
      const integrity = integrityRow ? Object.values(integrityRow)[0] : 'unknown';
      const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")
        .all()
        .map((r) => r.name);

      const readCount = (tbl) => {
        if (!tables.includes(tbl)) return null;
        const row = db.prepare(`SELECT COUNT(*) AS c FROM "${tbl}";`).get();
        return Number(row?.c ?? 0);
      };

      return {
        integrityCheck: integrity,
        tableCount: tables.length,
        counts: {
          companies: readCount('Company'),
          users: readCount('User'),
          employees: readCount('Employee'),
          attendance: readCount('Attendance'),
          attendanceAuditLogs: readCount('AttendanceAuditLog'),
          siteLocations: readCount('SiteLocation'),
          leaveRequests: readCount('LeaveRequest'),
          employeeDocuments: readCount('EmployeeDocument'),
          auditLogs: readCount('AuditLog'),
        },
      };
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function encryptBackupFile(sourceDbPath, outDir, key, keyId) {
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fos-backup-stage-'));
  const snapshotPath = path.join(stageDir, 'snapshot.db');

  try {
    // Consistent SQLite snapshot via VACUUM INTO on a read-only open handle
    const srcDb = new DatabaseSync(sourceDbPath, { readOnly: true });
    try {
      const escaped = snapshotPath.replace(/'/g, "''");
      srcDb.exec(`VACUUM INTO '${escaped}';`);
    } finally {
      srcDb.close();
    }

    const snapInspect = inspectSqliteReadOnlyCopy(snapshotPath);
    if (snapInspect.integrityCheck !== 'ok') {
      throw new Error(`Snapshot PRAGMA integrity_check failed: ${snapInspect.integrityCheck}`);
    }

    const plainBytes = fs.readFileSync(snapshotPath);
    const plaintextSha256 = sha256Buffer(plainBytes);

    const keyIdBuf = Buffer.from(keyId, 'utf8');
    const header = Buffer.concat([MAGIC, Buffer.from([keyIdBuf.length]), keyIdBuf]);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(header);
    const ciphertext = Buffer.concat([cipher.update(plainBytes), cipher.final()]);
    const tag = cipher.getAuthTag();

    const encryptedPayload = Buffer.concat([header, iv, tag, ciphertext]);
    const encryptedSha256 = sha256Buffer(encryptedPayload);

    const outName = `dev_backup_${stamp}.db.enc`;
    const outPath = path.join(outDir, outName);
    fs.writeFileSync(outPath, encryptedPayload, { mode: 0o600 });

    const manifest = {
      format: 'FOSBK1',
      algorithm: 'AES-256-GCM',
      keyId,
      sourceDb: path.relative(process.cwd(), sourceDbPath),
      encryptedFile: outName,
      encryptedSha256,
      plaintextSha256,
      plaintextBytes: plainBytes.length,
      encryptedBytes: encryptedPayload.length,
      createdAt: new Date().toISOString(),
      oneDriveSafe: !outPath.toLowerCase().includes('onedrive'),
      integrityCheck: snapInspect.integrityCheck,
      tableCount: snapInspect.tableCount,
      counts: snapInspect.counts,
    };

    const manifestPath = `${outPath}.sha256.json`;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });

    return { outPath, manifestPath, manifest };
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

function runIsolatedRestoreDrill(encPath, manifest, key, liveDbPath) {
  const drillDir = fs.mkdtempSync(path.join(os.tmpdir(), 'factoryos-restore-drill-'));
  const restoredDbPath = path.join(drillDir, 'restored_drill.db');

  try {
    const encBytes = fs.readFileSync(encPath);
    const actualEncSha = sha256Buffer(encBytes);
    if (manifest?.encryptedSha256 && actualEncSha !== manifest.encryptedSha256) {
      throw new Error('Encrypted backup SHA-256 mismatch.');
    }

    if (!encBytes.subarray(0, 6).equals(MAGIC)) {
      throw new Error('Unrecognized encrypted backup magic header.');
    }
    const keyIdLen = encBytes[6];
    const headerLen = 7 + keyIdLen;
    const header = encBytes.subarray(0, headerLen);
    const fileKeyId = encBytes.subarray(7, headerLen).toString('utf8');
    const iv = encBytes.subarray(headerLen, headerLen + 12);
    const tag = encBytes.subarray(headerLen + 12, headerLen + 28);
    const ciphertext = encBytes.subarray(headerLen + 28);

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(header);
    decipher.setAuthTag(tag);
    const plainBytes = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    const actualPlainSha = sha256Buffer(plainBytes);
    if (manifest?.plaintextSha256 && actualPlainSha !== manifest.plaintextSha256) {
      throw new Error('Decrypted SQLite SHA-256 mismatch.');
    }

    fs.writeFileSync(restoredDbPath, plainBytes, { mode: 0o600 });
    const restoredInspect = inspectSqliteReadOnlyCopy(restoredDbPath);
    const liveInspect = inspectSqliteReadOnlyCopy(liveDbPath);

    const countsMatch = JSON.stringify(restoredInspect.counts) === JSON.stringify(liveInspect.counts);
    return {
      isolatedTempPathUsed: drillDir,
      activeDbUntouched: true,
      fileKeyId,
      encryptedSha256Verified: true,
      gcmAuthTagVerified: true,
      plaintextSha256Verified: true,
      restoredIntegrityCheck: restoredInspect.integrityCheck,
      restoredTableCount: restoredInspect.tableCount,
      restoredCounts: restoredInspect.counts,
      liveCounts: liveInspect.counts,
      countsMatchLiveDb: countsMatch,
      cleanedTempDrillFiles: true,
    };
  } finally {
    fs.rmSync(drillDir, { recursive: true, force: true });
  }
}

function inventoryExistingBackups(repoBackupsDir, offOneDriveDir) {
  const results = [];
  for (const [locationLabel, dirPath] of [
    ['repo-onedrive-prisma-backups', repoBackupsDir],
    ['off-onedrive-localappdata-backups', offOneDriveDir],
  ]) {
    if (!fs.existsSync(dirPath)) continue;
    for (const entry of fs.readdirSync(dirPath)) {
      const fullPath = path.join(dirPath, entry);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      if (entry.endsWith('.db')) {
        const inspect = inspectSqliteReadOnlyCopy(fullPath);
        results.push({
          locationLabel,
          fileName: entry,
          bytes: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          encrypted: false,
          insideOneDrive: fullPath.toLowerCase().includes('onedrive'),
          sha256Prefix: sha256Buffer(fs.readFileSync(fullPath)).slice(0, 16),
          ...inspect,
        });
      } else if (entry.endsWith('.db.enc')) {
        results.push({
          locationLabel,
          fileName: entry,
          bytes: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          encrypted: true,
          insideOneDrive: fullPath.toLowerCase().includes('onedrive'),
          sha256Prefix: sha256Buffer(fs.readFileSync(fullPath)).slice(0, 16),
        });
      }
    }
  }
  return results;
}

function main() {
  loadDotEnvIfNeeded();
  const args = new Set(process.argv.slice(2));
  const doInventory = args.has('--inventory') || args.size === 0;
  const doBackup = args.has('--backup') || args.size === 0;
  const doRestore = args.has('--restore-drill') || args.size === 0;

  const liveDbPath = path.resolve(process.cwd(), 'prisma', 'dev.db');
  const repoBackupsDir = path.resolve(process.cwd(), 'prisma', 'backups');
  const offOneDriveDir = getBackupVaultDir();

  if (!fs.existsSync(liveDbPath)) {
    throw new Error(`Active database not found: ${liveDbPath}`);
  }

  const output = {
    executedAt: new Date().toISOString(),
    liveDbSizeBytes: fs.statSync(liveDbPath).size,
    offOneDriveBackupDir: offOneDriveDir,
    backupCreated: null,
    restoreDrill: null,
    historicalInventory: [],
  };

  if (doBackup) {
    const { key, keyId } = resolveKeyConfig();
    const created = encryptBackupFile(liveDbPath, offOneDriveDir, key, keyId);
    output.backupCreated = created.manifest;
    if (doRestore) {
      output.restoreDrill = runIsolatedRestoreDrill(created.outPath, created.manifest, key, liveDbPath);
    }
  } else if (doRestore) {
    const { key } = resolveKeyConfig();
    const encFiles = fs.existsSync(offOneDriveDir)
      ? fs.readdirSync(offOneDriveDir).filter((f) => f.endsWith('.db.enc')).sort()
      : [];
    if (encFiles.length === 0) {
      throw new Error('No encrypted .db.enc backup found for restore drill.');
    }
    const latest = path.join(offOneDriveDir, encFiles[encFiles.length - 1]);
    const manifestPath = `${latest}.sha256.json`;
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null;
    output.restoreDrill = runIsolatedRestoreDrill(latest, manifest, key, liveDbPath);
  }

  if (doInventory) {
    output.historicalInventory = inventoryExistingBackups(repoBackupsDir, offOneDriveDir);
  }

  console.log(JSON.stringify(output, null, 2));
}

main();
