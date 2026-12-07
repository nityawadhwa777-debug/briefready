import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { HelpSupportView, ProfileSettingsView } from './components/AccountPages';
import { AppShell, type NavRoute } from './components/AppShell';
import { AuthViews } from './components/AuthViews';
import { IntelligenceWorkspace } from './components/IntelligenceWorkspace';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ProjectBriefsExportCenter } from './components/ProjectBriefsExportCenter';
import { ProjectIntake } from './components/ProjectIntake';
import { ProjectsManager } from './components/ProjectsManager';
import { ToastProvider, useToast } from './components/ToastProvider';
import { api, setMemoryToken } from './lib/api';
import type { ProjectRecord, UserProfile } from './types/briefready';

function BriefReadyApp() {
  const { notify } = useToast();
  const [authChecking, setAuthChecking] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [aiConfigured, setAiConfigured] = useState(true);
  const [googleSignInAvailable, setGoogleSignInAvailable] = useState(false);

  const [route, setRoute] = useState<NavRoute>('overview');
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeProjectDetail, setActiveProjectDetail] = useState<ProjectRecord | null>(null);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    try {
      const res = await api.listProjects();
      setProjects(res.projects);
      if (res.projects.length > 0) {
        setActiveProjectId((prev) => prev || res.projects[0].id);
      } else {
        setActiveProjectId(null);
        setActiveProjectDetail(null);
      }
    } catch (err: any) {
      notify(err.message || 'Could not load projects.', 'error');
    } finally {
      setProjectsLoading(false);
    }
  }, [notify]);

  const loadProjectDetail = useCallback(
    async (projectId: string) => {
      try {
        const res = await api.getProject(projectId);
        setActiveProjectDetail(res.project);
      } catch (err: any) {
        notify(err.message || 'Could not load project details.', 'error');
      }
    },
    [notify]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const health = await api.health();
        if (mounted) {
          setAiConfigured(health.aiConfigured);
          setGoogleSignInAvailable(health.googleSignInConfigured);
        }
      } catch {
        // ignore transient health check error
      }

      try {
        const me = await api.me();
        if (mounted) {
          setUser(me.user);
        }
      } catch {
        // Not signed in yet
      } finally {
        if (mounted) setAuthChecking(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      loadProjects();
    }
  }, [user, loadProjects]);

  useEffect(() => {
    if (user && activeProjectId) {
      loadProjectDetail(activeProjectId);
    }
  }, [user, activeProjectId, loadProjectDetail]);

  const handleOpenProject = (id: string, destination: 'intelligence' | 'briefs' = 'intelligence') => {
    setActiveProjectId(id);
    setRoute(destination);
  };

  const handleProjectCreated = (project: ProjectRecord) => {
    setProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
    setActiveProjectId(project.id);
    setActiveProjectDetail(project);
    setRoute('intelligence');
  };

  const handleProjectUpdated = (updated: ProjectRecord) => {
    setActiveProjectDetail(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleLoadOneClickDemo = async () => {
    try {
      const sample = await api.getDemoSample();
      const res = await api.createProject({
        intakeMode: 'demo_file',
        projectName: sample.metadata.projectName,
        clientName: sample.metadata.clientName,
        companyName: sample.metadata.companyName,
        category: sample.metadata.category,
        rawInputText: sample.text,
        sourceFileName: 'veloce_atelier_client_brief_demo.pdf',
        isDemo: true,
        useDeterministicDemoFallback: true,
      });
      handleProjectCreated(res.project);
      notify('Demo project loaded into intelligence workflow.', 'success');
    } catch (err: any) {
      notify(err.message || 'Could not load demo project.', 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      setMemoryToken(null);
    }
    setUser(null);
    setProjects([]);
    setActiveProjectId(null);
    setActiveProjectDetail(null);
    setRoute('overview');
    notify('Signed out.', 'info');
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-[#5A5870]">
          <Loader2 className="w-4 h-4 animate-spin text-[#7C5DFA]" />
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthViews
        googleSignInAvailable={googleSignInAvailable}
        onAuthenticated={(u) => setUser(u)}
      />
    );
  }

  return (
    <AppShell
      user={user}
      activeRoute={route}
      activeProjectName={activeProjectDetail?.name}
      activeProjectIsDemo={activeProjectDetail?.isDemo}
      onNavigate={setRoute}
      onLogout={handleLogout}
    >
      {route === 'overview' && (
        <OverviewDashboard
          projects={projects}
          loading={projectsLoading}
          aiConfigured={aiConfigured}
          onNewProject={() => setRoute('new_project')}
          onOpenProject={handleOpenProject}
          onLoadOneClickDemo={handleLoadOneClickDemo}
        />
      )}

      {route === 'new_project' && (
        <ProjectIntake
          aiConfigured={aiConfigured}
          onProjectCreated={handleProjectCreated}
        />
      )}

      {route === 'projects' && (
        <ProjectsManager
          projects={projects}
          onRefresh={loadProjects}
          onOpenProject={handleOpenProject}
          onNewProject={() => setRoute('new_project')}
        />
      )}

      {route === 'intelligence' && (
        <IntelligenceWorkspace
          projects={projects}
          activeProject={activeProjectDetail}
          onSelectProject={(id) => setActiveProjectId(id)}
          onProjectUpdated={handleProjectUpdated}
          onOpenBriefCenter={() => setRoute('briefs')}
          onNewProject={() => setRoute('new_project')}
        />
      )}

      {route === 'briefs' && (
        <ProjectBriefsExportCenter
          projects={projects}
          activeProject={activeProjectDetail}
          onSelectProject={(id) => setActiveProjectId(id)}
          onProjectUpdated={handleProjectUpdated}
          onNewProject={() => setRoute('new_project')}
        />
      )}

      {(route === 'settings' || route === 'profile') && (
        <ProfileSettingsView
          user={user}
          aiConfigured={aiConfigured}
          mode={route}
          onUserUpdated={setUser}
          onLogout={handleLogout}
        />
      )}

      {route === 'help' && <HelpSupportView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <BriefReadyApp />
    </ToastProvider>
  );
}
