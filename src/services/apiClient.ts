import { supabase } from '../utils/supabase/client';
import type {
  ConnectActionResponse,
  ConnectionRecord,
  ConnectionStatus,
  ContactRequestPayload,
  CreateOpportunityPayload,
  CreateTeamPayload,
  HackathonExperience,
  InstitutionConfig,
  NotificationItemData,
  NotificationSubscription,
  Opportunity,
  PostKind,
  PushPermissionState,
  Student,
  Team,
  TeamJoinRequest,
  UpdateOpportunityPayload,
  UpdateTeamPayload,
  User,
} from '../types/domain';

export interface BootstrapResponse {
  institution: InstitutionConfig;
  currentUser: User;
  opportunities: Opportunity[];
  teams?: Team[];
  notifications: NotificationItemData[];
  unreadCount: number;
  savedOpportunityIds: string[];
}

export interface PaginatedTeamsResponse {
  teams: Team[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface PaginatedStudentsResponse {
  students: Student[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface PaginatedOpportunitiesResponse {
  opportunities: Opportunity[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface PaginatedNotificationsResponse {
  notifications: NotificationItemData[];
  unreadCount: number;
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface StudentsQueryParams {
  q?: string;
  department?: string;
  year?: string;
  skill?: string;
  interestedIn?: string;
  availability?: string;
  minHackathons?: number;
  page?: number;
  limit?: number;
}

export interface OpportunitiesQueryParams {
  q?: string;
  postKind?: PostKind | 'All';
  type?: string;
  department?: string;
  year?: string;
  skill?: string;
  availability?: string;
  sort?: string;
  mine?: boolean;
  status?: 'active' | 'expired' | 'all';
  page?: number;
  limit?: number;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const REQUEST_TIMEOUT_MS = 12_000;
const inflightGets = new Map<string, Promise<unknown>>();
let sessionTokenPromise: Promise<string | null> | null = null;

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  if (!sessionTokenPromise) {
    sessionTokenPromise = supabase.auth
      .getSession()
      .then(({ data }) => data.session?.access_token ?? null)
      .catch(() => null)
      .finally(() => {
        sessionTokenPromise = null;
      });
  }
  return sessionTokenPromise;
}

function isRetryableTransientError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'AbortError') return false;
  if (err instanceof ApiError) {
    return err.status === 503 || err.status === 502 || err.status === 504;
  }
  return err instanceof TypeError; // network failure
}

function buildQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== 'All') {
      qs.set(key, String(value));
    }
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

async function executeFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Authorization')) {
    const token = await getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(path, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        code?: string;
      } | null;
      throw new ApiError(
        response.status,
        payload?.error || `Request failed (${response.status})`,
        payload?.code,
      );
    }

    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isIdempotentGet = method === 'GET' && !options.signal;

  if (isIdempotentGet) {
    const existing = inflightGets.get(path);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const run = async (): Promise<T> => {
    try {
      return await executeFetch<T>(path, options);
    } catch (err) {
      // Bounded single retry only for safe idempotent GET on transient 503/network failures
      if (method === 'GET' && !options.signal?.aborted && isRetryableTransientError(err)) {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        return executeFetch<T>(path, options);
      }
      throw err;
    }
  };

  if (isIdempotentGet) {
    const promise = run().finally(() => {
      inflightGets.delete(path);
    });
    inflightGets.set(path, promise);
    return promise;
  }

  return run();
}

export const apiClient = {
  getHealth(): Promise<{
    status: string;
    ok: boolean;
    database: string;
    supabaseConfigured: boolean;
  }> {
    return request('/api/health');
  },

  getInstitution(): Promise<{ institution: InstitutionConfig }> {
    return request('/api/institution');
  },

  bootstrap(): Promise<BootstrapResponse> {
    return request('/api/bootstrap');
  },

  getStudents(
    params: StudentsQueryParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedStudentsResponse> {
    const qs = buildQueryString({
      q: params.q,
      department: params.department,
      year: params.year,
      skill: params.skill,
      interestedIn: params.interestedIn,
      availability: params.availability,
      minHackathons: params.minHackathons,
      page: params.page,
      limit: params.limit,
    });
    return request(`/api/students${qs}`, { signal });
  },

  getStudentById(id: string, signal?: AbortSignal): Promise<{ student: Student }> {
    return request(`/api/students/${encodeURIComponent(id)}`, { signal });
  },

  getStudentConnectOptions(
    id: string,
    signal?: AbortSignal,
  ): Promise<ConnectActionResponse> {
    return request(`/api/students/${encodeURIComponent(id)}/connect`, { signal });
  },

  createConnection(payload: {
    receiverId: string;
    opportunityId?: string;
    status?: ConnectionStatus;
  }): Promise<{ connection: ConnectionRecord }> {
    return request('/api/connections', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getOpportunities(
    params: OpportunitiesQueryParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedOpportunitiesResponse> {
    const qs = buildQueryString({
      q: params.q,
      postKind: params.postKind,
      type: params.type,
      department: params.department,
      year: params.year,
      skill: params.skill,
      availability: params.availability,
      sort: params.sort,
      mine: params.mine ? 'true' : undefined,
      status: params.status,
      page: params.page,
      limit: params.limit,
    });
    return request(`/api/opportunities${qs}`, { signal });
  },

  getOpportunityById(id: string, signal?: AbortSignal): Promise<{ opportunity: Opportunity }> {
    return request(`/api/opportunities/${encodeURIComponent(id)}`, { signal });
  },

  getNotifications(
    params: { page?: number; limit?: number } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedNotificationsResponse> {
    const qs = buildQueryString({ page: params.page, limit: params.limit });
    return request(`/api/notifications${qs}`, { signal });
  },

  syncSupabaseUser(payload: { name?: string }): Promise<{
    user: User;
    profileComplete: boolean;
  }> {
    return request('/api/auth/supabase-sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  completeOnboarding(payload: {
    name: string;
    department: User['department'];
    year: User['year'];
    skills: string[];
    tools?: string[];
    interestedIn: User['interestedIn'];
    lookingFor?: User['lookingFor'];
    availability: User['availability'];
    phone?: string;
    showPhone?: boolean;
    whatsappAvailable?: boolean;
    hackathonExperience?: HackathonExperience;
  }): Promise<{ user: User }> {
    return request('/api/auth/onboarding', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMe(patch: Partial<User>): Promise<{ user: User }> {
    return request('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  createOpportunity(
    payload: CreateOpportunityPayload & { id?: string },
  ): Promise<{ opportunity: Opportunity }> {
    return request('/api/opportunities', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateOpportunity(
    id: string,
    patch: UpdateOpportunityPayload,
  ): Promise<{ opportunity: Opportunity; notification: NotificationItemData | null }> {
    return request(`/api/opportunities/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteOpportunity(id: string): Promise<{ ok: boolean; id: string }> {
    return request(`/api/opportunities/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  toggleBookmark(opportunityId: string): Promise<{ saved: boolean }> {
    return request(`/api/opportunities/${encodeURIComponent(opportunityId)}/bookmark`, {
      method: 'POST',
    });
  },

  markNotificationRead(id: string): Promise<{ ok: boolean }> {
    return request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  },

  markAllNotificationsRead(): Promise<{ ok: boolean }> {
    return request('/api/notifications/read-all', { method: 'PATCH' });
  },

  subscribePush(
    permissionState: PushPermissionState,
  ): Promise<{ subscription: NotificationSubscription }> {
    return request('/api/notifications/subscribe', {
      method: 'POST',
      body: JSON.stringify({
        endpoint: 'https://push.peergrid.example/vapid-placeholder',
        permissionState,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      }),
    });
  },

  sendContactRequest(payload: ContactRequestPayload): Promise<{ ok: boolean; id: string }> {
    return request('/api/contact-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Team Formation endpoints
  getTeams(
    params: { q?: string; category?: string; status?: string; page?: number; limit?: number } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedTeamsResponse> {
    const qs = buildQueryString(params);
    return request(`/api/teams${qs}`, { signal });
  },

  getMyTeams(signal?: AbortSignal): Promise<{ teams: Team[] }> {
    return request('/api/me/teams', { signal });
  },

  getMyTeamRequests(signal?: AbortSignal): Promise<{ requests: TeamJoinRequest[] }> {
    return request('/api/me/team-requests', { signal });
  },

  getTeamById(teamId: string, signal?: AbortSignal): Promise<{ team: Team }> {
    return request(`/api/teams/${encodeURIComponent(teamId)}`, { signal });
  },

  createTeam(payload: CreateTeamPayload): Promise<{ team: Team }> {
    return request('/api/teams', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateTeam(teamId: string, payload: UpdateTeamPayload): Promise<{ team: Team }> {
    return request(`/api/teams/${encodeURIComponent(teamId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  publishTeam(teamId: string): Promise<{ team: Team }> {
    return request(`/api/teams/${encodeURIComponent(teamId)}/publish`, {
      method: 'POST',
    });
  },

  closeTeam(teamId: string): Promise<{ team: Team }> {
    return request(`/api/teams/${encodeURIComponent(teamId)}/close`, {
      method: 'POST',
    });
  },

  leaveTeam(teamId: string): Promise<{ ok: boolean }> {
    return request(`/api/teams/${encodeURIComponent(teamId)}/leave`, {
      method: 'POST',
    });
  },

  requestToJoinTeam(
    teamId: string,
    payload: { roleId: string; message?: string },
  ): Promise<{ request: TeamJoinRequest }> {
    return request(`/api/teams/${encodeURIComponent(teamId)}/requests`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getTeamRequests(teamId: string, signal?: AbortSignal): Promise<{ requests: TeamJoinRequest[] }> {
    return request(`/api/teams/${encodeURIComponent(teamId)}/requests`, { signal });
  },

  acceptTeamRequest(
    teamId: string,
    requestId: string,
  ): Promise<{ team: Team; request: TeamJoinRequest }> {
    return request(
      `/api/teams/${encodeURIComponent(teamId)}/requests/${encodeURIComponent(requestId)}/accept`,
      { method: 'POST' },
    );
  },

  rejectTeamRequest(
    teamId: string,
    requestId: string,
    reason?: string,
  ): Promise<{ request: TeamJoinRequest }> {
    return request(
      `/api/teams/${encodeURIComponent(teamId)}/requests/${encodeURIComponent(requestId)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    );
  },

  cancelTeamRequest(requestId: string): Promise<{ ok: boolean; id: string; status: string }> {
    return request(`/api/team-requests/${encodeURIComponent(requestId)}/cancel`, {
      method: 'POST',
    });
  },
};
