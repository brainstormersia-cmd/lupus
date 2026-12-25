import { useMemo } from 'react';
import { useLupusSocket } from '../client/ws';
import { HostPanel } from '../components/HostPanel';

interface HostPageProps {
  code: string;
  hostToken: string | null;
  onExitHome: () => void;
}

export function HostPage({ code, hostToken, onExitHome }: HostPageProps) {
  const upperCode = code.toUpperCase();
  const effectiveToken = useMemo(() => {
    if (hostToken) return hostToken;
    try {
      return sessionStorage.getItem(`lupus_host_${upperCode}`);
    } catch {
      return null;
    }
  }, [hostToken, upperCode]);

  const { hostState, sendHostCommand, lastError } = useLupusSocket({
    auth: effectiveToken ? { kind: 'host', code: upperCode, hostToken: effectiveToken } : null,
  });

  if (!effectiveToken || !hostState) {
    return (
      <main className="min-h-screen bg-[#08131a] text-[#efe5cc] flex items-center justify-center p-6 text-center">
        <div className="panel-iron rounded-2xl p-8 max-w-md space-y-4">
          <h1 className="font-display text-2xl text-[#e4c373]">Accesso host richiesto</h1>
          <p className="text-sm text-[#cbbba0]">
            {lastError ?? 'Questo pannello è riservato all’organizzatore tramite il token privato della stanza.'}
          </p>
          <button type="button" onClick={onExitHome} className="btn-gold py-2.5 px-6 rounded-xl font-display text-sm">
            Torna alla home
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#08131a]">
      <HostPanel
        hostState={hostState}
        onCommand={sendHostCommand}
        joinUrl={`${window.location.origin}/join/${upperCode}`}
        standalone
      />
    </main>
  );
}
