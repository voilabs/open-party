import { lang } from '@/i18n';
import { RT } from './runtime';
import { createAuthClient } from 'better-auth/react';
import { usernameClient, adminClient, twoFactorClient } from 'better-auth/client/plugins';
export const authClient = createAuthClient({ baseURL: RT.apiUrl, basePath: '/api/auth', fetchOptions: { credentials: 'include', headers: { 'x-lang': lang } },  // so the emails it sends come in the same language
  plugins: [usernameClient(), adminClient(), twoFactorClient()] });
export const useSession = authClient.useSession;
