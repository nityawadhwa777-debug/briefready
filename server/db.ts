import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AnalysisMode,
  FullIntelligenceAnalysis,
  IntakeMode,
  ProjectRecord,
  ProjectStatus,
  ProjectVersion,
  SimulationScenario,
  StructuredIntake,
  UserProfile,
} from '../src/types/briefready.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'briefready.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    company TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'Product Lead',
    password_hash TEXT,
    auth_provider TEXT NOT NULL DEFAULT 'email',
    firebase_uid TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    client_name TEXT NOT NULL,
    company_name TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Web Application',
    status TEXT NOT NULL DEFAULT 'needs_clarification',
    is_demo INTEGER NOT NULL DEFAULT 0,
    analysis_mode TEXT NOT NULL DEFAULT 'live_ai',
    completeness_score INTEGER NOT NULL DEFAULT 0,
    confirmed_count INTEGER NOT NULL DEFAULT 0,
    unclear_count INTEGER NOT NULL DEFAULT 0,
    missing_count INTEGER NOT NULL DEFAULT 0,
    high_risk_count INTEGER NOT NULL DEFAULT 0,
    current_version_number INTEGER NOT NULL DEFAULT 1,
    intake_mode TEXT NOT NULL DEFAULT 'upload_paste',
    raw_input_text TEXT NOT NULL,
    structured_intake_json TEXT,
    source_file_name TEXT,
    analysis_json TEXT NOT NULL,
    simulations_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS project_versions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    version_number INTEGER NOT NULL,
    label TEXT NOT NULL,
    raw_input_text TEXT NOT NULL,
    structured_intake_json TEXT,
    analysis_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_versions_project ON project_versions(project_id, version_number ASC);
`);

export interface DbUserRow {
  id: string;
  email: string;
  name: string;
  company: string;
  role: string;
  password_hash: string | null;
  auth_provider: string;
  firebase_uid: string | null;
  created_at: string;
}

export function toUserProfile(row: DbUserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    company: row.company,
    role: row.role,
    authProvider: row.auth_provider === 'google' ? 'google' : 'email',
    createdAt: row.created_at,
  };
}

export function findUserByEmail(email: string): DbUserRow | undefined {
  const stmt = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1');
  return stmt.get(email.trim()) as DbUserRow | undefined;
}

export function findUserById(id: string): DbUserRow | undefined {
  const stmt = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
  return stmt.get(id) as DbUserRow | undefined;
}

export function createUser(input: {
  id: string;
  email: string;
  name: string;
  company?: string;
  role?: string;
  passwordHash: string | null;
  authProvider: 'email' | 'google';
  firebaseUid?: string | null;
}): DbUserRow {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO users (id, email, name, company, role, password_hash, auth_provider, firebase_uid, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    input.id,
    input.email.trim().toLowerCase(),
    input.name.trim(),
    (input.company ?? '').trim(),
    (input.role ?? 'Product Lead').trim(),
    input.passwordHash,
    input.authProvider,
    input.firebaseUid ?? null,
    now
  );
  return findUserById(input.id)!;
}

export function updateUserProfile(
  id: string,
  updates: { name?: string; company?: string; role?: string; firebaseUid?: string; passwordHash?: string }
): DbUserRow | undefined {
  const existing = findUserById(id);
  if (!existing) return undefined;

  const stmt = db.prepare(`
    UPDATE users
    SET name = ?, company = ?, role = ?, firebase_uid = ?, password_hash = ?
    WHERE id = ?
  `);
  stmt.run(
    updates.name !== undefined ? updates.name.trim() : existing.name,
    updates.company !== undefined ? updates.company.trim() : existing.company,
    updates.role !== undefined ? updates.role.trim() : existing.role,
    updates.firebaseUid !== undefined ? updates.firebaseUid : existing.firebase_uid,
    updates.passwordHash !== undefined ? updates.passwordHash : existing.password_hash,
    id
  );
  return findUserById(id);
}

export function createPasswordResetRecord(input: {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
}): void {
  const stmt = db.prepare(`
    INSERT INTO password_resets (id, user_id, token_hash, expires_at, used, created_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `);
  stmt.run(input.id, input.userId, input.tokenHash, input.expiresAt, new Date().toISOString());
}

export function findValidPasswordReset(
  userId: string,
  tokenHash: string
): { id: string; user_id: string; expires_at: string } | undefined {
  const stmt = db.prepare(`
    SELECT id, user_id, expires_at FROM password_resets
    WHERE user_id = ? AND token_hash = ? AND used = 0
    ORDER BY created_at DESC LIMIT 1
  `);
  const row = stmt.get(userId, tokenHash) as { id: string; user_id: string; expires_at: string } | undefined;
  if (!row) return undefined;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return undefined;
  }
  return row;
}

export function markPasswordResetUsed(id: string): void {
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(id);
}

interface DbProjectRow {
  id: string;
  user_id: string;
  name: string;
  client_name: string;
  company_name: string;
  category: string;
  status: string;
  is_demo: number;
  analysis_mode: string;
  completeness_score: number;
  confirmed_count: number;
  unclear_count: number;
  missing_count: number;
  high_risk_count: number;
  current_version_number: number;
  intake_mode: string;
  raw_input_text: string;
  structured_intake_json: string | null;
  source_file_name: string | null;
  analysis_json: string;
  simulations_json: string;
  created_at: string;
  updated_at: string;
}

interface DbVersionRow {
  id: string;
  project_id: string;
  version_number: number;
  label: string;
  raw_input_text: string;
  structured_intake_json: string | null;
  analysis_json: string;
  created_at: string;
}

function rowToProject(row: DbProjectRow, versions?: ProjectVersion[]): ProjectRecord {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    clientName: row.client_name,
    companyName: row.company_name,
    category: row.category,
    status: row.status as ProjectStatus,
    isDemo: Boolean(row.is_demo),
    analysisMode: row.analysis_mode as AnalysisMode,
    completenessScore: row.completeness_score,
    confirmedCount: row.confirmed_count,
    unclearCount: row.unclear_count,
    missingCount: row.missing_count,
    highRiskCount: row.high_risk_count,
    currentVersionNumber: row.current_version_number,
    intakeMode: row.intake_mode as IntakeMode,
    rawInputText: row.raw_input_text,
    structuredIntake: row.structured_intake_json
      ? (JSON.parse(row.structured_intake_json) as StructuredIntake)
      : null,
    sourceFileName: row.source_file_name,
    analysis: JSON.parse(row.analysis_json) as FullIntelligenceAnalysis,
    simulations: JSON.parse(row.simulations_json || '[]') as SimulationScenario[],
    versions,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToVersion(row: DbVersionRow): ProjectVersion {
  return {
    id: row.id,
    projectId: row.project_id,
    versionNumber: row.version_number,
    label: row.label,
    rawInputText: row.raw_input_text,
    structuredIntake: row.structured_intake_json
      ? (JSON.parse(row.structured_intake_json) as StructuredIntake)
      : null,
    analysis: JSON.parse(row.analysis_json) as FullIntelligenceAnalysis,
    createdAt: row.created_at,
  };
}

export function listProjectsForUser(userId: string): ProjectRecord[] {
  const rows = db
    .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as unknown as DbProjectRow[];
  return rows.map((r) => rowToProject(r));
}

export function getProjectForUser(projectId: string, userId: string): ProjectRecord | undefined {
  const row = db
    .prepare('SELECT * FROM projects WHERE id = ? AND user_id = ? LIMIT 1')
    .get(projectId, userId) as DbProjectRow | undefined;
  if (!row) return undefined;

  const versionRows = db
    .prepare('SELECT * FROM project_versions WHERE project_id = ? ORDER BY version_number ASC')
    .all(projectId) as unknown as DbVersionRow[];

  return rowToProject(row, versionRows.map(rowToVersion));
}

export function insertProject(project: ProjectRecord, baselineVersionId: string): ProjectRecord {
  const stmt = db.prepare(`
    INSERT INTO projects (
      id, user_id, name, client_name, company_name, category, status,
      is_demo, analysis_mode, completeness_score, confirmed_count, unclear_count,
      missing_count, high_risk_count, current_version_number, intake_mode,
      raw_input_text, structured_intake_json, source_file_name, analysis_json,
      simulations_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    project.id,
    project.userId,
    project.name,
    project.clientName,
    project.companyName,
    project.category,
    project.status,
    project.isDemo ? 1 : 0,
    project.analysisMode,
    project.completenessScore,
    project.confirmedCount,
    project.unclearCount,
    project.missingCount,
    project.highRiskCount,
    project.currentVersionNumber,
    project.intakeMode,
    project.rawInputText,
    project.structuredIntake ? JSON.stringify(project.structuredIntake) : null,
    project.sourceFileName,
    JSON.stringify(project.analysis),
    JSON.stringify(project.simulations),
    project.createdAt,
    project.updatedAt
  );

  insertProjectVersion({
    id: baselineVersionId,
    projectId: project.id,
    versionNumber: 1,
    label: 'Baseline v1',
    rawInputText: project.rawInputText,
    structuredIntake: project.structuredIntake,
    analysis: project.analysis,
    createdAt: project.createdAt,
  });

  return getProjectForUser(project.id, project.userId)!;
}

export function insertProjectVersion(version: ProjectVersion): void {
  db.prepare(`
    INSERT INTO project_versions (
      id, project_id, version_number, label, raw_input_text,
      structured_intake_json, analysis_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    version.id,
    version.projectId,
    version.versionNumber,
    version.label,
    version.rawInputText,
    version.structuredIntake ? JSON.stringify(version.structuredIntake) : null,
    JSON.stringify(version.analysis),
    version.createdAt
  );
}

export function updateProjectRecord(project: ProjectRecord): ProjectRecord {
  db.prepare(`
    UPDATE projects SET
      name = ?,
      client_name = ?,
      company_name = ?,
      category = ?,
      status = ?,
      analysis_mode = ?,
      completeness_score = ?,
      confirmed_count = ?,
      unclear_count = ?,
      missing_count = ?,
      high_risk_count = ?,
      current_version_number = ?,
      raw_input_text = ?,
      structured_intake_json = ?,
      analysis_json = ?,
      simulations_json = ?,
      updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    project.name,
    project.clientName,
    project.companyName,
    project.category,
    project.status,
    project.analysisMode,
    project.completenessScore,
    project.confirmedCount,
    project.unclearCount,
    project.missingCount,
    project.highRiskCount,
    project.currentVersionNumber,
    project.rawInputText,
    project.structuredIntake ? JSON.stringify(project.structuredIntake) : null,
    JSON.stringify(project.analysis),
    JSON.stringify(project.simulations),
    project.updatedAt,
    project.id,
    project.userId
  );

  return getProjectForUser(project.id, project.userId)!;
}

export function deleteProjectForUser(projectId: string, userId: string): boolean {
  const result = db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(projectId, userId);
  return result.changes > 0;
}
