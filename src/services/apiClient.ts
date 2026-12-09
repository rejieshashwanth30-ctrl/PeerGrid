import { supabase } from '../utils/supabase/client';
import type {
  ContactRequestPayload,
  CreateOpportunityPayload,
  InstitutionConfig,
  NotificationItemData,
  NotificationSubscription,
  Opportunity,
  PushPermissionState,
  Student,
  UpdateOpportunityPayload,
  User,
} from '../types/domain';

export interface BootstrapResponse {
  institution: InstitutionConfig;
  currentUser: User;
  students: Student[];
  opportunities: Opportunity[];
  notifications: NotificationItemData[];
  savedOpportunityIds: string[];
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (supabase && !headers.has('Authorization')) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(payload?.error || `Request failed (${response.status})`);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  getHealth(): Promise<{
    ok: boolean;
    database: string;
    supabaseConfigured: boolean;
    now: string;
  }> {
    return request('/api/health');
  },

  getInstitution(): Promise<{ institution: InstitutionConfig }> {
    return request('/api/institution');
  },

  bootstrap(): Promise<BootstrapResponse> {
    return request('/api/bootstrap');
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
    interestedIn: User['interestedIn'];
    availability: User['availability'];
    phone?: string;
    showPhone?: boolean;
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
};
