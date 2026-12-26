import React, { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { AppShell } from '@/components/app-shell';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RouterProvider, useRouterState } from '@tanstack/react-router';
import { SearchPreferencesPanel } from './panels/SearchPreferencesPanel.jsx';

import { Route as HomeRoute } from '@/routes/index';
import { Route as ApplicationsRoute } from '@/routes/applications';
import { Route as IngestRoute } from '@/routes/ingest';
import { Route as ResumesRoute } from '@/routes/resumes';
import { Route as CoverLettersRoute } from '@/routes/cover-letters';
import { Route as AuditsRoute } from '@/routes/audits';
import { Route as CredentialsRoute } from '@/routes/credentials';
import { Route as RecommendationsRoute } from '@/routes/recommendations';
import { Route as LinkedInRoute } from '@/routes/linkedin';
import { Route as CareerDevRoute } from '@/routes/career-development';
import { Route as PromptsRoute } from '@/routes/prompts';
import { Route as FeedbackRoute } from '@/routes/feedback';

const TOKEN_KEY = 'career_tally_token';

const ROUTES = {
  '/': HomeRoute.options.component,
  '/applications': ApplicationsRoute.options.component,
  '/ingest': IngestRoute.options.component,
  '/resumes': ResumesRoute.options.component,
  '/cover-letters': CoverLettersRoute.options.component,
  '/audits': AuditsRoute.options.component,
  '/credentials': CredentialsRoute.options.component,
  '/recommendations': RecommendationsRoute.options.component,
  '/linkedin': LinkedInRoute.options.component,
  '/career-development': CareerDevRoute.options.component,
  '/prompts': PromptsRoute.options.component,
  '/feedback': FeedbackRoute.options.component,
};

function SignInScreen({ onSignIn }) {
  const [token, setToken] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = token.trim();
    if (!trimmed) return;
    sessionStorage.setItem(TOKEN_KEY, trimmed);
    onSignIn(trimmed);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2.5 mb-5">
          <BrandMark className="h-7 w-7" />
          <div>
            <h1 className="font-heading text-lg font-bold tracking-tight text-foreground">Career Tally</h1>
            <p className="text-xs text-muted-foreground">Enter your workspace access token to continue.</p>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            type="password"
            placeholder="Bearer access token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            autoFocus
            autoComplete="off"
          />
          <Button type="submit" className="w-full">
            Sign In
          </Button>
        </form>
      </div>
    </div>
  );
}

function ActiveRoute({ token }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname === '/search-preferences') {
    return <SearchPreferencesPanel token={token} />;
  }
  const View = ROUTES[pathname] || ROUTES['/'];
  return <View />;
}

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) || '');

  useEffect(() => {
    const onSignOut = () => {
      sessionStorage.removeItem(TOKEN_KEY);
      setToken('');
    };
    window.addEventListener('ct-signout', onSignOut);
    return () => window.removeEventListener('ct-signout', onSignOut);
  }, []);

  if (!token) {
    return (
      <>
        <SignInScreen onSignIn={setToken} />
        <Toaster richColors position="bottom-right" />
      </>
    );
  }

  return (
    <RouterProvider>
      <AppShell>
        <ActiveRoute token={token} />
      </AppShell>
      <Toaster richColors position="bottom-right" />
    </RouterProvider>
  );
}
