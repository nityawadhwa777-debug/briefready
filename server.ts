import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json';
import {
  clearSessionCookie,
  hashPassword,
  hashResetToken,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyGoogleIdToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  createPasswordResetRecord,
  createUser,
  deleteProjectForUser,
  findUserByEmail,
  findValidPasswordReset,
  getProjectForUser,
  insertProject,
  insertProjectVersion,
  listProjectsForUser,
  markPasswordResetUsed,
  toUserProfile,
  updateProjectRecord,
  updateUserProfile,
} from './server/db.ts';
import { generateProjectExport } from './server/exports.ts';
import {
  buildDemoSampleFile,
  DEMO_CLIENT_REQUIREMENTS_TEXT,
  DEMO_PROJECT_METADATA,
  extractTextFromUploadedFile,
} from './server/files.ts';
import {
  analyzeScopeChange,
  buildBriefHtml,
  computeProjectMetrics,
  computeSimulationScenario,
  enforceScopeIntegrityGuard,
  formatStructuredIntakeToText,
  isGeminiConfigured,
  runIntelligencePipeline,
} from './server/intelligence.ts';
import type {
  ExportDocType,
  ExportFormat,
  FullIntelligenceAnalysis,
  IntakeMode,
  ProjectRecord,
  StructuredIntake,
} from './src/types/briefready.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.use(express.json({ limit: '4mb' }));

  // ── Health & Capabilities ────────────────────────────────────────────────
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: isGeminiConfigured(),
      googleSignInConfigured: Boolean(firebaseConfig?.projectId && firebaseConfig?.apiKey),
    });
  });

  // ── Authentication Routes ────────────────────────────────────────────────
  app.post('/api/auth/signup', (req, res) => {
    try {
      const { email, password, name, company, role } = req.body ?? {};
      if (!email || typeof email !== 'string' || !email.includes('@')) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!password || typeof password !== 'string' || password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }
      if (!name || typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Full name is required.' });
        return;
      }

      const existing = findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const user = createUser({
        id: crypto.randomUUID(),
        email,
        name,
        company,
        role,
        passwordHash: hashPassword(password),
        authProvider: 'email',
      });

      const token = signSessionToken(user.id);
      setSessionCookie(res, token);
      res.status(201).json({ user: toUserProfile(user), token });
    } catch (err: any) {
      console.error('Signup error:', err);
      res.status(500).json({ error: 'Failed to create account.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = findUserByEmail(email);
      if (!user || !user.password_hash) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      if (!verifyPassword(password, user.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signSessionToken(user.id);
      setSessionCookie(res, token);
      res.json({ user: toUserProfile(user), token });
    } catch (err: any) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Authentication failed.' });
    }
  });

  app.post('/api/auth/google', async (req, res) => {
    try {
      const { idToken } = req.body ?? {};
      if (!idToken || typeof idToken !== 'string') {
        res.status(400).json({ error: 'Missing Google ID token.' });
        return;
      }

      const decoded = await verifyGoogleIdToken(idToken);
      const email = decoded.email;
      if (!email) {
        res.status(400).json({ error: 'Google account did not return an email address.' });
        return;
      }

      let user = findUserByEmail(email);
      if (!user) {
        user = createUser({
          id: crypto.randomUUID(),
          email,
          name: decoded.name || email.split('@')[0],
          company: '',
          role: 'Product Lead',
          passwordHash: null,
          authProvider: 'google',
          firebaseUid: decoded.uid,
        });
      } else if (!user.firebase_uid) {
        user = updateUserProfile(user.id, { firebaseUid: decoded.uid })!;
      }

      const token = signSessionToken(user.id);
      setSessionCookie(res, token);
      res.json({ user: toUserProfile(user), token });
    } catch (err: any) {
      console.error('Google auth error:', err);
      res.status(401).json({ error: 'Could not verify Google sign-in token.' });
    }
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    try {
      const { email } = req.body ?? {};
      if (!email || typeof email !== 'string') {
        res.status(400).json({ error: 'Email is required.' });
        return;
      }

      const user = findUserByEmail(email);
      if (!user) {
        // Avoid user enumeration while keeping UX clear
        res.json({
          message: 'If an account matches this email, a verification code has been issued.',
        });
        return;
      }

      const resetCode = String(crypto.randomInt(100000, 999999));
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      createPasswordResetRecord({
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash: hashResetToken(resetCode),
        expiresAt,
      });

      res.json({
        message: 'Verification code generated (valid for 15 minutes).',
        verificationCode: resetCode,
      });
    } catch (err: any) {
      console.error('Forgot password error:', err);
      res.status(500).json({ error: 'Could not initiate password reset.' });
    }
  });

  app.post('/api/auth/reset-password', (req, res) => {
    try {
      const { email, code, newPassword } = req.body ?? {};
      if (!email || !code || !newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
        res.status(400).json({ error: 'Email, 6-digit verification code, and new password (8+ chars) are required.' });
        return;
      }

      const user = findUserByEmail(String(email));
      if (!user) {
        res.status(400).json({ error: 'Invalid verification code or email.' });
        return;
      }

      const resetRow = findValidPasswordReset(user.id, hashResetToken(String(code).trim()));
      if (!resetRow) {
        res.status(400).json({ error: 'Verification code is invalid or expired.' });
        return;
      }

      updateUserProfile(user.id, { passwordHash: hashPassword(newPassword) });
      markPasswordResetUsed(resetRow.id);
      res.json({ message: 'Password updated successfully. You can now sign in.' });
    } catch (err: any) {
      console.error('Reset password error:', err);
      res.status(500).json({ error: 'Could not reset password.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.currentUser });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const { name, company, role } = req.body ?? {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Name cannot be empty.' });
      return;
    }
    const updated = updateUserProfile(req.currentUser!.id, {
      name: String(name),
      company: typeof company === 'string' ? company : undefined,
      role: typeof role === 'string' ? role : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toUserProfile(updated) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // ── Demo Sample File Downloads & Content ─────────────────────────────────
  app.get('/api/demo/sample', (_req, res) => {
    res.json({
      metadata: DEMO_PROJECT_METADATA,
      text: DEMO_CLIENT_REQUIREMENTS_TEXT,
    });
  });

  app.get('/api/demo/download/:format', async (req, res) => {
    try {
      const fmt = req.params.format.toLowerCase();
      if (fmt !== 'pdf' && fmt !== 'docx' && fmt !== 'txt') {
        res.status(400).json({ error: 'Supported demo formats: pdf, docx, txt.' });
        return;
      }
      const file = await buildDemoSampleFile(fmt);
      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
      res.send(file.buffer);
    } catch (err: any) {
      console.error('Demo download error:', err);
      res.status(500).json({ error: 'Failed to build demo file.' });
    }
  });

  // ── File Upload & Text Extraction ────────────────────────────────────────
  app.post(
    '/api/files/extract',
    requireAuth,
    upload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Please select a PDF, DOCX, or TXT file to upload.' });
          return;
        }
        const extracted = await extractTextFromUploadedFile(
          req.file.buffer,
          req.file.originalname,
          req.file.mimetype
        );
        res.json({
          text: extracted.text,
          fileType: extracted.fileType,
          fileName: req.file.originalname,
        });
      } catch (err: any) {
        res.status(400).json({ error: err.message || 'Could not read the uploaded file.' });
      }
    }
  );

  // ── Projects CRUD & Intelligence Pipeline ────────────────────────────────
  app.get('/api/projects', requireAuth, (req: AuthenticatedRequest, res) => {
    const projects = listProjectsForUser(req.currentUser!.id);
    res.json({ projects });
  });

  app.get('/api/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const project = getProjectForUser(String(req.params.id), req.currentUser!.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project });
  });

  app.post('/api/projects', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const {
        intakeMode,
        projectName,
        clientName,
        companyName,
        category,
        rawInputText,
        structuredIntake,
        sourceFileName,
        isDemo,
        useDeterministicDemoFallback,
      } = req.body ?? {};

      const mode: IntakeMode =
        intakeMode === 'structured' || intakeMode === 'demo_file' ? intakeMode : 'upload_paste';

      let effectiveText = typeof rawInputText === 'string' ? rawInputText.trim() : '';
      let parsedStructured: StructuredIntake | null = null;
      let resolvedProjectName = typeof projectName === 'string' ? projectName.trim() : '';
      let resolvedClientName = typeof clientName === 'string' ? clientName.trim() : '';
      let resolvedCompany = typeof companyName === 'string' ? companyName.trim() : '';
      let resolvedCategory = typeof category === 'string' ? category.trim() : 'Web Application';

      if (mode === 'structured' && structuredIntake) {
        parsedStructured = structuredIntake as StructuredIntake;
        effectiveText = formatStructuredIntakeToText(parsedStructured);
        resolvedProjectName = resolvedProjectName || parsedStructured.projectName?.trim() || 'Untitled Client Project';
        resolvedClientName = resolvedClientName || parsedStructured.clientName?.trim() || 'Client Stakeholder';
        resolvedCompany = resolvedCompany || parsedStructured.companyName?.trim() || '';
        resolvedCategory = resolvedCategory || parsedStructured.category?.trim() || 'Web Application';
      } else if (mode === 'demo_file') {
        effectiveText = effectiveText || DEMO_CLIENT_REQUIREMENTS_TEXT;
        resolvedProjectName = resolvedProjectName || DEMO_PROJECT_METADATA.projectName;
        resolvedClientName = resolvedClientName || DEMO_PROJECT_METADATA.clientName;
        resolvedCompany = resolvedCompany || DEMO_PROJECT_METADATA.companyName;
        resolvedCategory = resolvedCategory || DEMO_PROJECT_METADATA.category;
      }

      if (!effectiveText || effectiveText.length < 20) {
        res.status(400).json({
          error: 'Please provide at least a short project description (20+ characters) before running analysis.',
        });
        return;
      }

      if (!resolvedProjectName) {
        resolvedProjectName = 'Untitled Scope Project';
      }
      if (!resolvedClientName) {
        resolvedClientName = 'External Client';
      }

      const demoFlag = Boolean(isDemo || mode === 'demo_file');

      const { analysis, analysisMode } = await runIntelligencePipeline({
        rawInputText: effectiveText,
        projectName: resolvedProjectName,
        isDemo: demoFlag,
        allowDeterministicDemoFallback: Boolean(demoFlag && (useDeterministicDemoFallback ?? true)),
      });

      const metrics = computeProjectMetrics(analysis);
      const now = new Date().toISOString();
      const projectId = crypto.randomUUID();
      const baselineVersionId = crypto.randomUUID();

      const record: ProjectRecord = {
        id: projectId,
        userId: req.currentUser!.id,
        name: resolvedProjectName,
        clientName: resolvedClientName,
        companyName: resolvedCompany,
        category: resolvedCategory,
        status: metrics.recommendedStatus,
        isDemo: demoFlag,
        analysisMode,
        completenessScore: metrics.completenessScore,
        confirmedCount: metrics.confirmedCount,
        unclearCount: metrics.unclearCount,
        missingCount: metrics.missingCount,
        highRiskCount: metrics.highRiskCount,
        currentVersionNumber: 1,
        intakeMode: mode,
        rawInputText: effectiveText,
        structuredIntake: parsedStructured,
        sourceFileName: typeof sourceFileName === 'string' ? sourceFileName : null,
        analysis,
        simulations: [],
        createdAt: now,
        updatedAt: now,
      };

      const saved = insertProject(record, baselineVersionId);
      res.status(201).json({ project: saved });
    } catch (err: any) {
      console.error('Create project error:', err);
      res.status(400).json({ error: err.message || 'Failed to analyze project requirements.' });
    }
  });

  app.post('/api/projects/:id/duplicate', requireAuth, (req: AuthenticatedRequest, res) => {
    const source = getProjectForUser(String(req.params.id), req.currentUser!.id);
    if (!source) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const now = new Date().toISOString();
    const copy: ProjectRecord = {
      ...source,
      id: crypto.randomUUID(),
      name: `${source.name} (Copy)`,
      currentVersionNumber: 1,
      createdAt: now,
      updatedAt: now,
    };
    const saved = insertProject(copy, crypto.randomUUID());
    res.status(201).json({ project: saved });
  });

  app.patch('/api/projects/:id/meta', requireAuth, (req: AuthenticatedRequest, res) => {
    const existing = getProjectForUser(String(req.params.id), req.currentUser!.id);
    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const { name, clientName, companyName, category, status } = req.body ?? {};
    const updated = updateProjectRecord({
      ...existing,
      name: typeof name === 'string' && name.trim() ? name.trim() : existing.name,
      clientName:
        typeof clientName === 'string' && clientName.trim() ? clientName.trim() : existing.clientName,
      companyName: typeof companyName === 'string' ? companyName.trim() : existing.companyName,
      category: typeof category === 'string' && category.trim() ? category.trim() : existing.category,
      status:
        status === 'draft' ||
        status === 'needs_clarification' ||
        status === 'validated' ||
        status === 'brief_ready'
          ? status
          : existing.status,
      updatedAt: new Date().toISOString(),
    });
    res.json({ project: updated });
  });

  app.patch('/api/projects/:id/intelligence', requireAuth, (req: AuthenticatedRequest, res) => {
    const existing = getProjectForUser(String(req.params.id), req.currentUser!.id);
    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const { analysis, regenerateBriefHtml } = req.body ?? {};
    if (!analysis) {
      res.status(400).json({ error: 'Missing updated intelligence analysis payload.' });
      return;
    }

    const incoming = analysis as FullIntelligenceAnalysis;
    if (regenerateBriefHtml) {
      incoming.projectBrief = {
        ...incoming.projectBrief,
        richHtml: undefined,
      };
    }

    const guarded = enforceScopeIntegrityGuard(
      existing.rawInputText,
      incoming,
      existing.name,
      existing.isDemo
    );
    if (regenerateBriefHtml) {
      guarded.projectBrief.richHtml = buildBriefHtml(guarded.projectBrief, existing.name, existing.isDemo);
    }

    const metrics = computeProjectMetrics(guarded);
    const updated = updateProjectRecord({
      ...existing,
      analysis: guarded,
      completenessScore: metrics.completenessScore,
      confirmedCount: metrics.confirmedCount,
      unclearCount: metrics.unclearCount,
      missingCount: metrics.missingCount,
      highRiskCount: metrics.highRiskCount,
      status: metrics.recommendedStatus,
      updatedAt: new Date().toISOString(),
    });

    res.json({ project: updated });
  });

  app.post('/api/projects/:id/revise', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const existing = getProjectForUser(String(req.params.id), req.currentUser!.id);
      if (!existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const { newInputText, versionLabel } = req.body ?? {};
      if (!newInputText || typeof newInputText !== 'string' || newInputText.trim().length < 20) {
        res.status(400).json({ error: 'Updated client requirements must be at least 20 characters.' });
        return;
      }

      const trimmedNewText = newInputText.trim();
      const baseline = existing.versions?.[0];
      const baselineText = baseline?.rawInputText || existing.rawInputText;
      const baselineReqs = baseline?.analysis.extractedRequirements || existing.analysis.extractedRequirements;
      const baselineVerNum = baseline?.versionNumber || 1;
      const nextVersionNum = existing.currentVersionNumber + 1;

      const { analysis: nextAnalysis, analysisMode } = await runIntelligencePipeline({
        rawInputText: trimmedNewText,
        projectName: existing.name,
        isDemo: existing.isDemo,
        allowDeterministicDemoFallback: existing.isDemo,
      });

      const scopeChangeRadar = await analyzeScopeChange({
        baselineVersionNumber: baselineVerNum,
        baselineText,
        baselineReqs,
        newVersionNumber: nextVersionNum,
        newText: trimmedNewText,
        newReqs: nextAnalysis.extractedRequirements,
        isDemo: existing.isDemo,
      });

      const mergedAnalysis: FullIntelligenceAnalysis = {
        ...nextAnalysis,
        scopeChangeRadar,
      };

      const metrics = computeProjectMetrics(mergedAnalysis);
      const now = new Date().toISOString();

      insertProjectVersion({
        id: crypto.randomUUID(),
        projectId: existing.id,
        versionNumber: nextVersionNum,
        label:
          typeof versionLabel === 'string' && versionLabel.trim()
            ? versionLabel.trim()
            : `Revision v${nextVersionNum}`,
        rawInputText: trimmedNewText,
        structuredIntake: existing.structuredIntake,
        analysis: mergedAnalysis,
        createdAt: now,
      });

      const updated = updateProjectRecord({
        ...existing,
        rawInputText: trimmedNewText,
        analysisMode,
        currentVersionNumber: nextVersionNum,
        analysis: mergedAnalysis,
        completenessScore: metrics.completenessScore,
        confirmedCount: metrics.confirmedCount,
        unclearCount: metrics.unclearCount,
        missingCount: metrics.missingCount,
        highRiskCount: metrics.highRiskCount,
        status: metrics.recommendedStatus,
        updatedAt: now,
      });

      res.json({ project: updated });
    } catch (err: any) {
      console.error('Revise project error:', err);
      res.status(400).json({ error: err.message || 'Failed to analyze revised requirements.' });
    }
  });

  app.post('/api/projects/:id/simulate', requireAuth, (req: AuthenticatedRequest, res) => {
    const existing = getProjectForUser(String(req.params.id), req.currentUser!.id);
    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const { name, addedFeatures, removedRequirementIds, modifiedNotes } = req.body ?? {};
    const scenario = computeSimulationScenario({
      name: typeof name === 'string' ? name : 'What-If Scenario',
      baseEstimate: existing.analysis.effortEstimate,
      extractedRequirements: existing.analysis.extractedRequirements,
      addedFeatures: Array.isArray(addedFeatures) ? addedFeatures : [],
      removedRequirementIds: Array.isArray(removedRequirementIds) ? removedRequirementIds : [],
      modifiedNotes: Array.isArray(modifiedNotes) ? modifiedNotes : [],
    });

    const updated = updateProjectRecord({
      ...existing,
      simulations: [scenario, ...existing.simulations],
      updatedAt: new Date().toISOString(),
    });

    res.json({ project: updated, simulation: scenario });
  });

  app.delete('/api/projects/:id/simulate/:simId', requireAuth, (req: AuthenticatedRequest, res) => {
    const existing = getProjectForUser(String(req.params.id), req.currentUser!.id);
    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const updated = updateProjectRecord({
      ...existing,
      simulations: existing.simulations.filter((s) => s.id !== req.params.simId),
      updatedAt: new Date().toISOString(),
    });
    res.json({ project: updated });
  });

  app.delete('/api/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const ok = deleteProjectForUser(String(req.params.id), req.currentUser!.id);
    if (!ok) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/projects/:id/export', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const project = getProjectForUser(String(req.params.id), req.currentUser!.id);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const docType = String(req.query.docType || 'project_brief') as ExportDocType;
      const format = String(req.query.format || 'pdf') as ExportFormat;

      const validTypes: ExportDocType[] = [
        'project_brief',
        'requirement_checklist',
        'client_questionnaire',
        'risk_analysis',
        'test_cases',
      ];
      if (!validTypes.includes(docType)) {
        res.status(400).json({ error: 'Invalid export document type.' });
        return;
      }
      if (format !== 'pdf' && format !== 'docx') {
        res.status(400).json({ error: 'Export format must be pdf or docx.' });
        return;
      }

      const exported = await generateProjectExport(project, docType, format);
      res.setHeader('Content-Type', exported.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exported.fileName}"`);
      res.send(exported.buffer);
    } catch (err: any) {
      console.error('Export error:', err);
      res.status(500).json({ error: 'Failed to generate export document.' });
    }
  });

  // ── Vite / Static Frontend Serving ───────────────────────────────────────
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BriefReady server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
