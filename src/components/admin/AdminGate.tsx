import { KeyRound, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { getStoredToken, storeToken, verifyToken } from '@/db/adminAuth';

interface Props {
  onUnlock: () => void;
}

export function AdminGate({ onUnlock }: Props) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  // If we already have a token in this session, re-verify (the server may have
  // rotated ADMIN_TOKEN since we stored it). Fast path for repeat visits.
  useEffect(() => {
    const cached = getStoredToken();
    if (!cached) return;
    (async () => {
      const ok = await verifyToken(cached);
      if (ok) onUnlock();
    })();
  }, [onUnlock]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) return;
    setChecking(true);
    try {
      const ok = await verifyToken(password);
      if (!ok) {
        setError(isZh ? '口令错误' : 'Incorrect password');
        return;
      }
      storeToken(password);
      onUnlock();
    } finally {
      setChecking(false);
    }
  };

  return (
    <section className="mx-auto flex min-h-[60vh] max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
        <Lock size={14} />
        Admin
      </div>
      <h2 className="mb-2 text-2xl font-medium tracking-tight">
        {isZh ? '解锁管理员视图' : 'Unlock admin view'}
      </h2>
      <p className="mb-6 text-sm text-muted-foreground">
        {isZh
          ? '输入全局管理口令。口令由服务器验证。'
          : 'Enter the global admin password. Verified against the server.'}
      </p>
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={isZh ? '口令' : 'Password'}
          autoComplete="current-password"
          className="w-full rounded-full border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
        />
        {error && <p className="text-xs text-red-500">{error}</p>}
        <Button type="submit" className="w-full" disabled={checking || !password}>
          <KeyRound size={14} />
          {checking ? (isZh ? '验证中…' : 'Checking…') : isZh ? '解锁' : 'Unlock'}
        </Button>
      </form>
    </section>
  );
}
