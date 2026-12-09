export function mapAuthError(rawMessage?: string): string {
  const msg = (rawMessage || '').toLowerCase();

  if (!msg) {
    return "We couldn't complete that request right now. Please try again.";
  }
  if (msg.includes('skcet_email_required')) {
    return 'PeerGrid is currently available only to SKCET students. Please use your @skcet.ac.in email address.';
  }
  if (
    msg.includes('already registered') ||
    msg.includes('already exists') ||
    msg.includes('user_already_exists')
  ) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return 'Incorrect email or password.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Please use your official SKCET student email.';
  }
  if (msg.includes('password') && (msg.includes('least') || msg.includes('weak') || msg.includes('short'))) {
    return 'Password must be at least 6 characters long.';
  }
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
    return 'Google sign-in is not enabled on this project yet.';
  }
  if (msg.includes('email not confirmed')) {
    return "We couldn't complete your sign-in because email confirmation is enabled in Supabase.";
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (
    msg.includes('invalid api key') ||
    msg.includes('apikey') ||
    msg.includes('no api key') ||
    msg.includes('not configured')
  ) {
    return 'Authentication is temporarily unavailable. Please try again later.';
  }
  if (msg.includes('fetch') || msg.includes('network') || msg.includes('failed to fetch')) {
    return 'Unable to connect right now. Check your internet connection and try again.';
  }

  return "We couldn't create your account right now. Please try again.";
}

export function mapOperationError(rawMessage?: string): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();
  if (!msg) {
    return "We're having trouble completing that right now. Please try again.";
  }
  if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('abort')) {
    return 'Unable to connect right now. Check your internet connection and try again.';
  }
  if (lower.includes('temporarily busy') || lower.includes('service unavailable')) {
    return 'The service is temporarily busy. Please try again.';
  }
  if (lower.includes('too many requests')) {
    return 'Too many requests. Please wait a moment and try again.';
  }
  return msg;
}
