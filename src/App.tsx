import { useCallback, useEffect, useState } from 'react';
import { HomePage } from './pages/HomePage';
import { HostPage } from './pages/HostPage';
import { PlayerPage } from './pages/PlayerPage';
import { ShowcasePage } from './pages/ShowcasePage';
import { TvPage } from './pages/TvPage';

interface RouteState {
  pathname: string;
  search: string;
}

function getRoute(): RouteState {
  return {
    pathname: window.location.pathname,
    search: window.location.search,
  };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => getRoute());
  const [createdHostToken, setCreatedHostToken] = useState<string | null>(null);
  const [resumeSession, setResumeSession] = useState<{ code: string; name: string } | null>(null);

  useEffect(() => {
    if (route.pathname !== '/') return;
    let cancelled = false;
    try {
      const raw = localStorage.getItem('lupus_last_session');
      if (!raw) {
        setResumeSession(null);
        return;
      }
      const parsed = JSON.parse(raw) as { code?: string; name?: string; playerToken?: string };
      if (!parsed?.code || !parsed?.name || !parsed?.playerToken) return;
      const code = parsed.code.toUpperCase();
      fetch(`/api/rooms/${code}/info`)
        .then((res) => {
          if (cancelled) return;
          if (res.ok) {
            setResumeSession({ code, name: parsed.name! });
          } else {
            localStorage.removeItem('lupus_last_session');
            setResumeSession(null);
          }
        })
        .catch(() => {});
    } catch {
      // ignore storage errors
    }
    return () => {
      cancelled = true;
    };
  }, [route.pathname]);

  useEffect(() => {
    const onPop = () => setRoute(getRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path);
    setRoute(getRoute());
  }, []);

  const handleCreateGame = useCallback(async () => {
    const res = await fetch('/api/rooms', { method: 'POST' });
    if (!res.ok) throw new Error('create failed');
    const data = (await res.json()) as { code: string; hostToken: string };
    try {
      sessionStorage.setItem(`lupus_host_${data.code}`, data.hostToken);
    } catch {
      // ignore storage errors
    }
    setCreatedHostToken(data.hostToken);
    navigate(`/tv/${data.code}`);
  }, [navigate]);

  // ?autostart=1 convenience for automated verification
  useEffect(() => {
    const params = new URLSearchParams(route.search);
    if (route.pathname === '/' && params.get('autostart') === '1') {
      void handleCreateGame();
    }
  }, [route.pathname, route.search, handleCreateGame]);

  const parts = route.pathname.split('/').filter(Boolean);
  const query = new URLSearchParams(route.search);

  if (parts[0] === 'tv' && parts[1]) {
    const token = createdHostToken || query.get('token');
    return <TvPage code={parts[1]} initialHostToken={token} onExitHome={() => navigate('/')} />;
  }

  if (parts[0] === 'host' && parts[1]) {
    const token = query.get('token') || createdHostToken;
    return <HostPage code={parts[1]} hostToken={token} onExitHome={() => navigate('/')} />;
  }

  if (parts[0] === 'join' || parts[0] === 'play') {
    return <PlayerPage initialCode={parts[1]} onExitHome={() => navigate('/')} />;
  }

  if (parts[0] === 'anteprima') {
    return <ShowcasePage onExitHome={() => navigate('/')} />;
  }

  return (
    <HomePage
      onCreateGame={handleCreateGame}
      onJoinClick={() => navigate('/join')}
      resumeSession={resumeSession}
      onResume={(code) => navigate(`/join/${code}`)}
    />
  );
}
