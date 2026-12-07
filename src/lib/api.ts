import type {
  ExportDocType,
  ExportFormat,
  FullIntelligenceAnalysis,
  IntakeMode,
  ProjectRecord,
  SimulationAddedFeature,
  StructuredIntake,
  UserProfile,
} from '../types/briefready';

let memoryAccessToken: string | null = null;

export function setMemoryToken(token: string | null): void {
  memoryAccessToken = token;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'BriefReady');

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAccessToken) {
    headers.set('Authorization', `Bearer ${memoryAccessToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(errMsg);
  }

  return (await res.json()) as T;
}

export const api = {
  health: () =>
    request<{ ok: boolean; aiConfigured: boolean; googleSignInConfigured: boolean }>('/api/health'),

  signup: async (payload: {
    name: string;
    email: string;
    password: string;
    company?: string;
    role?: string;
  }) => {
    const res = await request<{ user: UserProfile; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setMemoryToken(res.token);
    return res.user;
  },

  login: async (payload: { email: string; password: string }) => {
    const res = await request<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setMemoryToken(res.token);
    return res.user;
  },

  googleLogin: async (idToken: string) => {
    const res = await request<{ user: UserProfile; token: string }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    setMemoryToken(res.token);
    return res.user;
  },

  forgotPassword: (email: string) =>
    request<{ message: string; verificationCode?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    request<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: UserProfile }>('/api/auth/me'),

  updateProfile: (payload: { name: string; company: string; role: string }) =>
    request<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  logout: async () => {
    await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    setMemoryToken(null);
  },

  getDemoSample: () =>
    request<{
      metadata: { projectName: string; clientName: string; companyName: string; category: string };
      text: string;
    }>('/api/demo/sample'),

  extractFile: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<{ text: string; fileType: string; fileName: string }>('/api/files/extract', {
      method: 'POST',
      body: formData,
    });
  },

  listProjects: () => request<{ projects: ProjectRecord[] }>('/api/projects'),

  getProject: (id: string) => request<{ project: ProjectRecord }>(`/api/projects/${id}`),

  createProject: (payload: {
    intakeMode: IntakeMode;
    projectName?: string;
    clientName?: string;
    companyName?: string;
    category?: string;
    rawInputText?: string;
    structuredIntake?: StructuredIntake;
    sourceFileName?: string | null;
    isDemo?: boolean;
    useDeterministicDemoFallback?: boolean;
  }) =>
    request<{ project: ProjectRecord }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  duplicateProject: (id: string) =>
    request<{ project: ProjectRecord }>(`/api/projects/${id}/duplicate`, {
      method: 'POST',
    }),

  updateProjectMeta: (
    id: string,
    payload: { name?: string; clientName?: string; companyName?: string; category?: string; status?: string }
  ) =>
    request<{ project: ProjectRecord }>(`/api/projects/${id}/meta`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateProjectIntelligence: (
    id: string,
    analysis: FullIntelligenceAnalysis,
    regenerateBriefHtml = false
  ) =>
    request<{ project: ProjectRecord }>(`/api/projects/${id}/intelligence`, {
      method: 'PATCH',
      body: JSON.stringify({ analysis, regenerateBriefHtml }),
    }),

  reviseProject: (id: string, payload: { newInputText: string; versionLabel?: string }) =>
    request<{ project: ProjectRecord }>(`/api/projects/${id}/revise`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runSimulation: (
    id: string,
    payload: {
      name: string;
      addedFeatures: SimulationAddedFeature[];
      removedRequirementIds: string[];
      modifiedNotes: Array<{ id: string; note: string; hoursDelta: number }>;
    }
  ) =>
    request<{ project: ProjectRecord }>(`/api/projects/${id}/simulate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteSimulation: (id: string, simId: string) =>
    request<{ project: ProjectRecord }>(`/api/projects/${id}/simulate/${simId}`, {
      method: 'DELETE',
    }),

  deleteProject: (id: string) =>
    request<{ ok: boolean }>(`/api/projects/${id}`, {
      method: 'DELETE',
    }),

  downloadExportUrl: (id: string, docType: ExportDocType, format: ExportFormat) =>
    `/api/projects/${encodeURIComponent(id)}/export?docType=${encodeURIComponent(docType)}&format=${encodeURIComponent(format)}`,

  downloadBlob: async (url: string, fallbackName: string) => {
    const headers = new Headers();
    headers.set('X-Requested-With', 'BriefReady');
    if (memoryAccessToken) {
      headers.set('Authorization', `Bearer ${memoryAccessToken}`);
    }
    const res = await fetch(url, { headers, credentials: 'include' });
    if (!res.ok) {
      throw new Error('Failed to generate document download.');
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || fallbackName;
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  },
};
