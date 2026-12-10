import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { apiClient, ApiError } from '../services/apiClient';
import { collabService } from '../services/collabService';
import type {
  ContactRequestPayload,
  CreateOpportunityPayload,
  HackathonExperience,
  InstitutionConfig,
  NotificationItemData,
  NotificationSubscription,
  Opportunity,
  PushPermissionState,
  Team,
  UpdateOpportunityPayload,
  User,
} from '../types/domain';
import { mapAuthError, mapOperationError } from '../utils/authErrors';
import { isAllowedInstitutionEmail, normalizeEmail } from '../utils/emailDomain';
import { clearPrivateServiceWorkerCaches } from '../utils/pwa/registerSw';
import { supabase } from '../utils/supabase/client';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'warning';
}

export type ProfileSyncStatus =
  | 'IDLE'
  | 'PROFILE_SYNC_PENDING'
  | 'PROFILE_SYNC_SUCCESS'
  | 'PROFILE_SYNC_FAILED';

export interface OnboardingPayload {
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
}

interface AuthActionResult {
  ok: boolean;
  error?: string;
  onboardingCompleted?: boolean;
}

interface AppContextValue {
  institution: InstitutionConfig;
  currentUser: User | null;
  isAuthenticated: boolean;
  authChecking: boolean;
  profileSyncStatus: ProfileSyncStatus;
  authRestrictionError: string | null;
  clearAuthRestrictionError: () => void;
  isLoadingData: boolean;
  dataError: string | null;
  opportunities: Opportunity[];
  teams: Team[];
  notifications: NotificationItemData[];
  unreadCount: number;
  notificationsHasMore: boolean;
  loadMoreNotifications: () => Promise<void>;
  savedOpportunityIds: string[];
  dismissedOpportunityIds: string[];
  pushPermission: PushPermissionState;
  pushBannerDismissed: boolean;
  pushSubscription: NotificationSubscription | null;
  toasts: ToastMessage[];
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  refreshData: () => Promise<User | null>;
  retryProfileSync: () => Promise<boolean>;
  signInWithSupabase: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithSupabase: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  completeOnboarding: (payload: OnboardingPayload) => Promise<boolean>;
  updateCurrentUser: (patch: Partial<User>) => Promise<boolean>;
  createOpportunity: (payload: CreateOpportunityPayload) => Promise<Opportunity | null>;
  updateOpportunity: (id: string, patch: UpdateOpportunityPayload) => Promise<boolean>;
  closeOpportunity: (id: string) => Promise<boolean>;
  deleteOpportunity: (id: string) => Promise<boolean>;
  toggleSaveOpportunity: (id: string) => Promise<void>;
  dismissOpportunity: (id: string) => void;
  undoDismissOpportunity: (id: string) => void;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  sendContactRequest: (payload: ContactRequestPayload) => Promise<boolean>;
  requestWebPushPermission: () => Promise<void>;
  dismissPushBanner: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const PUSH_BANNER_KEY = 'peergrid_push_banner_dismissed';

function detectBrowserPushPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as PushPermissionState;
}

function readPushBannerDismissed(): boolean {
  try {
    return localStorage.getItem(PUSH_BANNER_KEY) === 'true';
  } catch {
    return false;
  }
}

function buildPendingSyncShell(
  supabaseUser: { id: string; email?: string; user_metadata?: Record<string, unknown> },
  institutionId: string,
  fallbackName?: string,
): User {
  return {
    id: supabaseUser.id,
    institutionId,
    name:
      fallbackName?.trim() ||
      (supabaseUser.user_metadata?.full_name as string | undefined) ||
      '',
    email: normalizeEmail(supabaseUser.email || ''),
    department: 'CSE',
    year: '1st',
    skills: [],
    interestedIn: [],
    availability: 'Available',
    contactPreferences: { showEmail: true, showPhone: false },
    notificationPreferences: {
      newOpportunities: true,
      matchingOpportunities: true,
      contactRequests: true,
      opportunityUpdates: true,
    },
    createdAt: new Date().toISOString(),
    onboardingCompleted: false,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [institution, setInstitution] = useState<InstitutionConfig>(() =>
    collabService.getInstitutionConfig(),
  );
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [profileSyncStatus, setProfileSyncStatus] = useState<ProfileSyncStatus>('IDLE');
  const [authRestrictionError, setAuthRestrictionError] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [notifications, setNotifications] = useState<NotificationItemData[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notificationsPage, setNotificationsPage] = useState<number>(1);
  const [notificationsHasMore, setNotificationsHasMore] = useState<boolean>(false);
  const [savedOpportunityIds, setSavedOpportunityIds] = useState<string[]>([]);
  const [dismissedOpportunityIds, setDismissedOpportunityIds] = useState<string[]>([]);

  const [pushPermission, setPushPermission] = useState<PushPermissionState>(() =>
    detectBrowserPushPermission(),
  );
  const [pushBannerDismissed, setPushBannerDismissed] = useState<boolean>(() =>
    readPushBannerDismissed(),
  );
  const [pushSubscription, setPushSubscription] = useState<NotificationSubscription | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const manualAuthInFlightRef = useRef(false);
  const refreshInFlightRef = useRef<Promise<User | null> | null>(null);
  const institutionIdRef = useRef(institution.id);
  const auth401HandledRef = useRef(false);

  useEffect(() => {
    institutionIdRef.current = institution.id;
  }, [institution.id]);

  const clearAuthRestrictionError = useCallback(() => {
    setAuthRestrictionError(null);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const clearSessionState = useCallback(() => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    setProfileSyncStatus('IDLE');
    setOpportunities([]);
    setTeams([]);
    setNotifications([]);
    setUnreadCount(0);
    setNotificationsPage(1);
    setNotificationsHasMore(false);
    setSavedOpportunityIds([]);
    setDismissedOpportunityIds([]);
    setDataError(null);
    setIsLoadingData(false);
  }, []);

  const rejectNonInstitutionSession = useCallback(
    async (message: string) => {
      await supabase?.auth.signOut().catch(() => {});
      clearSessionState();
      await clearPrivateServiceWorkerCaches();
      setAuthRestrictionError(message);
    },
    [clearSessionState],
  );

  const refreshData = useCallback(async (): Promise<User | null> => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const task = (async (): Promise<User | null> => {
      setIsLoadingData(true);
      setDataError(null);
      setProfileSyncStatus('PROFILE_SYNC_PENDING');
      try {
        const data = await apiClient.bootstrap();
        auth401HandledRef.current = false;
        setInstitution(data.institution);
        setCurrentUser(data.currentUser);
        setIsAuthenticated(true);
        setOpportunities(data.opportunities);
        setTeams(data.teams ?? []);
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
        setNotificationsPage(1);
        setNotificationsHasMore(data.notifications.length >= 25);
        setSavedOpportunityIds(data.savedOpportunityIds);
        setAuthRestrictionError(null);
        setProfileSyncStatus('PROFILE_SYNC_SUCCESS');
        return data.currentUser;
      } catch (err) {
        if (err instanceof ApiError && (err.code === 'SKCET_EMAIL_REQUIRED' || err.status === 403)) {
          await rejectNonInstitutionSession(
            'LetJoin is currently available only to SKCET students. Please use your @skcet.ac.in email address.',
          );
          return null;
        }
        // Prevent 401 refresh loops if session token is revoked/invalid
        if (err instanceof ApiError && err.status === 401 && !auth401HandledRef.current) {
          auth401HandledRef.current = true;
          await supabase?.auth.signOut().catch(() => {});
          clearSessionState();
          await clearPrivateServiceWorkerCaches();
          return null;
        }
        setProfileSyncStatus('PROFILE_SYNC_FAILED');
        setDataError("We're having trouble loading this right now. Please try again.");
        return null;
      } finally {
        setIsLoadingData(false);
        refreshInFlightRef.current = null;
      }
    })();

    refreshInFlightRef.current = task;
    return task;
  }, [clearSessionState, rejectNonInstitutionSession]);

  const retryProfileSync = useCallback(async (): Promise<boolean> => {
    const user = await refreshData();
    return Boolean(user);
  }, [refreshData]);

  useEffect(() => {
    let active = true;

    apiClient
      .getInstitution()
      .then((res) => {
        if (active) setInstitution(res.institution);
      })
      .catch(() => {});

    async function validateAndLoadSession(sessionUser: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    }) {
      const email = sessionUser.email || '';
      if (!isAllowedInstitutionEmail(email)) {
        await rejectNonInstitutionSession('Please sign in with your SKCET student email.');
        return;
      }
      setIsAuthenticated(true);
      const synced = await refreshData();
      if (!synced && active && !auth401HandledRef.current) {
        // Keep authenticated Supabase session intact even if Neon API sync failed transiently
        setCurrentUser((prev) => prev ?? buildPendingSyncShell(sessionUser, institutionIdRef.current));
      }
    }

    let initialBootstrapped = false;

    async function initSession() {
      if (!supabase) {
        if (active) {
          clearSessionState();
          setAuthChecking(false);
        }
        return;
      }

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!active) return;

        if (session?.user?.email && session.access_token) {
          initialBootstrapped = true;
          await validateAndLoadSession(session.user);
          if (active) setAuthChecking(false);
        } else {
          clearSessionState();
          setAuthChecking(false);
        }
      } catch {
        if (active) {
          clearSessionState();
          setAuthChecking(false);
        }
      }
    }

    initSession();

    if (!supabase) {
      return () => {
        active = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        auth401HandledRef.current = false;
        clearSessionState();
        setAuthChecking(false);
        return;
      }
      if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') &&
        session?.user?.email &&
        session.access_token
      ) {
        if (manualAuthInFlightRef.current) return;
        // Skip redundant immediate SIGNED_IN fired alongside initSession on mount
        if (event === 'SIGNED_IN' && initialBootstrapped) {
          initialBootstrapped = false;
          return;
        }
        setAuthChecking(false);
        validateAndLoadSession(session.user);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [clearSessionState, refreshData, rejectNonInstitutionSession]);

  const signInWithSupabase = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const normalized = normalizeEmail(email);
      if (!isAllowedInstitutionEmail(normalized, institution.emailDomain)) {
        return {
          ok: false,
          error: 'LetJoin is currently available only to SKCET students.',
        };
      }

      if (!supabase) {
        return {
          ok: false,
          error: 'Authentication is temporarily unavailable. Please try again later.',
        };
      }

      setAuthRestrictionError(null);
      manualAuthInFlightRef.current = true;
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalized,
          password,
        });

        if (error || !data.user?.email || !data.session?.access_token) {
          return { ok: false, error: mapAuthError(error?.message) };
        }

        if (!isAllowedInstitutionEmail(data.user.email, institution.emailDomain)) {
          await rejectNonInstitutionSession('LetJoin is currently available only to SKCET students.');
          return {
            ok: false,
            error: 'LetJoin is currently available only to SKCET students.',
          };
        }

        setIsAuthenticated(true);
        const loadedUser = await refreshData();
        if (!loadedUser) {
          // Auth succeeded, Neon profile sync failed transiently — keep session and enter recoverable state
          setCurrentUser(buildPendingSyncShell(data.user, institution.id));
          return {
            ok: true,
            onboardingCompleted: false,
          };
        }

        showToast({
          title: 'Signed in',
          description: 'Welcome back to LetJoin.',
          variant: 'success',
        });
        return {
          ok: true,
          onboardingCompleted: loadedUser.onboardingCompleted,
        };
      } catch (err) {
        return { ok: false, error: mapAuthError((err as Error).message) };
      } finally {
        manualAuthInFlightRef.current = false;
      }
    },
    [institution.emailDomain, institution.id, refreshData, rejectNonInstitutionSession, showToast],
  );

  const signUpWithSupabase = useCallback(
    async (fullName: string, email: string, password: string): Promise<AuthActionResult> => {
      const normalized = normalizeEmail(email);
      if (!isAllowedInstitutionEmail(normalized, institution.emailDomain)) {
        return {
          ok: false,
          error: `Please use your SKCET email address ending with @${institution.emailDomain}.`,
        };
      }

      if (!supabase) {
        return {
          ok: false,
          error: 'Authentication is temporarily unavailable. Please try again later.',
        };
      }

      setAuthRestrictionError(null);
      manualAuthInFlightRef.current = true;
      try {
        const cleanName = fullName.trim();

        const { data, error } = await supabase.auth.signUp({
          email: normalized,
          password,
          options: {
            data: {
              full_name: cleanName,
            },
          },
        });

        if (error) {
          return { ok: false, error: mapAuthError(error.message) };
        }

        if (!data.user?.email || !data.session?.access_token) {
          return {
            ok: false,
            error:
              "We couldn't complete your sign-up because an active session was not returned. Please check Supabase email confirmation settings.",
          };
        }

        if (!isAllowedInstitutionEmail(data.user.email, institution.emailDomain)) {
          await rejectNonInstitutionSession(
            `Please use your SKCET email address ending with @${institution.emailDomain}.`,
          );
          return {
            ok: false,
            error: `Please use your SKCET email address ending with @${institution.emailDomain}.`,
          };
        }

        // AUTH_SUCCESS achieved; now attempt Neon profile sync without masking auth success
        setIsAuthenticated(true);
        setProfileSyncStatus('PROFILE_SYNC_PENDING');

        try {
          const synced = await apiClient.syncSupabaseUser({ name: cleanName });
          setCurrentUser(synced.user);
          await refreshData();
          return {
            ok: true,
            onboardingCompleted: synced.profileComplete,
          };
        } catch {
          setProfileSyncStatus('PROFILE_SYNC_FAILED');
          setCurrentUser(buildPendingSyncShell(data.user, institution.id, cleanName));
          return {
            ok: true,
            onboardingCompleted: false,
          };
        }
      } catch (err) {
        return { ok: false, error: mapAuthError((err as Error).message) };
      } finally {
        manualAuthInFlightRef.current = false;
      }
    },
    [institution.emailDomain, institution.id, refreshData, rejectNonInstitutionSession],
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        ok: false,
        error: 'Authentication is temporarily unavailable. Please try again later.',
      };
    }

    setAuthRestrictionError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      return { ok: false, error: mapAuthError(error.message) };
    }
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    try {
      await supabase?.auth.signOut();
    } finally {
      clearSessionState();
      setAuthRestrictionError(null);
      try {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const key = sessionStorage.key(i);
          if (key && key.startsWith('peergrid_onboarding_draft_')) {
            sessionStorage.removeItem(key);
          }
        }
      } catch {
        // Ignore storage access errors
      }
      await clearPrivateServiceWorkerCaches();
    }
  }, [clearSessionState]);

  const completeOnboarding = useCallback(
    async (payload: OnboardingPayload): Promise<boolean> => {
      setProfileSyncStatus('PROFILE_SYNC_PENDING');
      try {
        const { user } = await apiClient.completeOnboarding(payload);
        setCurrentUser(user);
        setIsAuthenticated(true);
        setProfileSyncStatus('PROFILE_SYNC_SUCCESS');
        await refreshData();
        showToast({
          title: 'Profile completed',
          description: 'You can now discover students and post opportunities.',
          variant: 'success',
        });
        return true;
      } catch (err) {
        setProfileSyncStatus('PROFILE_SYNC_FAILED');
        showToast({
          title: 'Could not save profile',
          description: mapOperationError((err as Error).message),
          variant: 'warning',
        });
        return false;
      }
    },
    [refreshData, showToast],
  );

  const updateCurrentUser = useCallback(
    async (patch: Partial<User>): Promise<boolean> => {
      try {
        const { user } = await apiClient.updateMe(patch);
        setCurrentUser(user);
        setOpportunities((prev) =>
          prev.map((opp) =>
            opp.createdById === user.id
              ? {
                  ...opp,
                  createdBy: {
                    ...opp.createdBy,
                    name: user.name,
                    department: user.department,
                    year: user.year,
                    email: user.contactPreferences.showEmail ? user.email : undefined,
                    phone: user.contactPreferences.showPhone ? user.phone : undefined,
                    contactPreferences: user.contactPreferences,
                  },
                }
              : opp,
          ),
        );
        showToast({ title: 'Preferences saved', variant: 'success' });
        return true;
      } catch (err) {
        showToast({
          title: 'Could not save preferences',
          description: mapOperationError((err as Error).message),
          variant: 'warning',
        });
        return false;
      }
    },
    [showToast],
  );

  const createOpportunity = useCallback(
    async (payload: CreateOpportunityPayload): Promise<Opportunity | null> => {
      try {
        const { opportunity } = await apiClient.createOpportunity(payload);
        setOpportunities((prev) =>
          prev.some((o) => o.id === opportunity.id) ? prev : [opportunity, ...prev],
        );
        showToast({
          title: payload.postKind === 'INTERESTED' ? 'Interest posted' : 'Invite posted',
          description:
            payload.postKind === 'INTERESTED'
              ? 'Creators with matching Invites have been notified.'
              : 'Matching students across departments can now discover it.',
          variant: 'success',
        });
        return opportunity;
      } catch (err) {
        showToast({
          title: 'Could not post opportunity',
          description: mapOperationError((err as Error).message),
          variant: 'warning',
        });
        return null;
      }
    },
    [showToast],
  );

  const updateOpportunity = useCallback(
    async (id: string, patch: UpdateOpportunityPayload): Promise<boolean> => {
      try {
        const { opportunity } = await apiClient.updateOpportunity(id, patch);
        setOpportunities((prev) => prev.map((opp) => (opp.id === id ? opportunity : opp)));
        showToast({ title: 'Opportunity updated', variant: 'success' });
        return true;
      } catch (err) {
        showToast({
          title: 'Could not update opportunity',
          description: mapOperationError((err as Error).message),
          variant: 'warning',
        });
        return false;
      }
    },
    [showToast],
  );

  const closeOpportunity = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        const { opportunity, notification } = await apiClient.updateOpportunity(id, {
          status: 'closed',
        });
        setOpportunities((prev) => prev.map((opp) => (opp.id === id ? opportunity : opp)));
        if (notification) {
          setNotifications((prev) => [notification, ...prev]);
          setUnreadCount((c) => c + 1);
        }
        showToast({ title: 'Post closed', description: 'Moved to Expired / Closed tab.' });
        return true;
      } catch (err) {
        showToast({
          title: 'Could not close post',
          description: mapOperationError((err as Error).message),
          variant: 'warning',
        });
        return false;
      }
    },
    [showToast],
  );

  const deleteOpportunity = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await apiClient.deleteOpportunity(id);
        setOpportunities((prev) => prev.filter((opp) => opp.id !== id));
        showToast({ title: 'Post deleted' });
        return true;
      } catch (err) {
        showToast({
          title: 'Could not delete post',
          description: mapOperationError((err as Error).message),
          variant: 'warning',
        });
        return false;
      }
    },
    [showToast],
  );

  const toggleSaveOpportunity = useCallback(
    async (id: string) => {
      try {
        const { saved } = await apiClient.toggleBookmark(id);
        setSavedOpportunityIds((prev) =>
          saved ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id),
        );
        showToast({
          title: saved ? 'Opportunity saved' : 'Removed from saved',
        });
      } catch {
        showToast({ title: 'Could not update bookmark', variant: 'warning' });
      }
    },
    [showToast],
  );

  const dismissOpportunity = useCallback(
    (id: string) => {
      setDismissedOpportunityIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      showToast({ title: 'Hidden from recommendations' });
    },
    [showToast],
  );

  const undoDismissOpportunity = useCallback((id: string) => {
    setDismissedOpportunityIds((prev) => prev.filter((item) => item !== id));
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => {
      const target = prev.find((n) => n.id === id);
      if (target && !target.read) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      return prev.map((n) => (n.id === id ? { ...n, read: true } : n));
    });
    try {
      await apiClient.markNotificationRead(id);
    } catch {
      // Non-blocking
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    try {
      await apiClient.markAllNotificationsRead();
      showToast({ title: 'All notifications marked as read' });
    } catch {
      showToast({ title: 'Could not mark notifications as read', variant: 'warning' });
    }
  }, [showToast]);

  const loadMoreNotifications = useCallback(async () => {
    if (!notificationsHasMore) return;
    const nextPage = notificationsPage + 1;
    try {
      const res = await apiClient.getNotifications({ page: nextPage, limit: 25 });
      setNotifications((prev) => {
        const seen = new Set(prev.map((n) => n.id));
        const added = res.notifications.filter((n) => !seen.has(n.id));
        return [...prev, ...added];
      });
      setUnreadCount(res.unreadCount);
      setNotificationsPage(res.page);
      setNotificationsHasMore(res.hasMore);
    } catch {
      showToast({ title: 'Could not load older notifications', variant: 'warning' });
    }
  }, [notificationsHasMore, notificationsPage, showToast]);

  const sendContactRequest = useCallback(
    async (payload: ContactRequestPayload): Promise<boolean> => {
      try {
        await apiClient.sendContactRequest(payload);
        if (payload.opportunityId && currentUser) {
          setOpportunities((prev) =>
            prev.map((opp) => {
              if (opp.id !== payload.opportunityId) return opp;
              if (opp.interestedStudentIds.includes(currentUser.id)) return opp;
              return {
                ...opp,
                interestedCount: opp.interestedCount + 1,
                interestedStudentIds: [...opp.interestedStudentIds, currentUser.id],
              };
            }),
          );
        }
        showToast({
          title: 'Collaboration request sent',
          description: 'The student has been notified with your message and profile.',
          variant: 'success',
        });
        return true;
      } catch (err) {
        showToast({
          title: 'Could not send request',
          description: mapOperationError((err as Error).message),
          variant: 'warning',
        });
        return false;
      }
    },
    [currentUser, showToast],
  );

  const dismissPushBanner = useCallback(() => {
    setPushBannerDismissed(true);
    try {
      localStorage.setItem(PUSH_BANNER_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const requestWebPushPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      dismissPushBanner();
      showToast({
        title: 'Browser push unavailable',
        description: 'In-app notifications remain active.',
      });
      return;
    }

    try {
      const result = (await Notification.requestPermission()) as PushPermissionState;
      setPushPermission(result);
      dismissPushBanner();
      if (result === 'granted') {
        const { subscription } = await apiClient.subscribePush(result);
        setPushSubscription(subscription);
        showToast({
          title: 'Browser notifications enabled',
          description: 'Subscription saved for Web Push delivery.',
          variant: 'success',
        });
      } else {
        showToast({
          title: 'In-app notifications active',
          description: 'You can enable browser alerts anytime in Settings.',
        });
      }
    } catch {
      dismissPushBanner();
    }
  }, [dismissPushBanner, showToast]);

  const value: AppContextValue = {
    institution,
    currentUser,
    isAuthenticated,
    authChecking,
    profileSyncStatus,
    authRestrictionError,
    clearAuthRestrictionError,
    isLoadingData,
    dataError,
    opportunities,
    teams,
    notifications,
    unreadCount,
    notificationsHasMore,
    loadMoreNotifications,
    savedOpportunityIds,
    dismissedOpportunityIds,
    pushPermission,
    pushBannerDismissed,
    pushSubscription,
    toasts,
    showToast,
    dismissToast,
    refreshData,
    retryProfileSync,
    signInWithSupabase,
    signUpWithSupabase,
    signInWithGoogle,
    signOut,
    completeOnboarding,
    updateCurrentUser,
    createOpportunity,
    updateOpportunity,
    closeOpportunity,
    deleteOpportunity,
    toggleSaveOpportunity,
    dismissOpportunity,
    undoDismissOpportunity,
    markNotificationRead,
    markAllNotificationsRead,
    sendContactRequest,
    requestWebPushPermission,
    dismissPushBanner,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
