import { KeyRound, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { hasPin, isAuthenticated, setPin, verifyPin } from '@/db/adminAuth';

interface Props {
  onUnlock: () => void;
}

export function AdminGate({ onUnlock }: Props) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const [mode, setMode] = useState<'loading' | 'setup' | 'unlock'>('loading');
  const [pin, setPinInput] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const run = async () => {
      if (isAuthenticated()) {
        onUnlock();
        return;
      }
      const present = await hasPin();
      setMode(present ? 'unlock' : 'setup');
    };
    run();
  }, [onUnlock]);

  if (mode === 'loading') {
    return (
      <div className="mx-auto max-w-sm px-4 py-24 text-sm text-muted-foreground">Loading…</div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'setup') {
      if (pin.length < 4) {
        setError(isZh ? 'PIN 至少 4 位' : 'PIN must be 4+ chars');
        return;
      }
      if (pin !== confirm) {
        setError(isZh ? '两次输入不一致' : 'PINs do not match');
        return;
      }
      await setPin(pin);
      onUnlock();
      return;
    }

    const ok = await verifyPin(pin);
    if (!ok) {
      setError(isZh ? 'PIN 错误' : 'Incorrect PIN');
      return;
    }
    onUnlock();
  };

  return (
    <section className="mx-auto flex min-h-[60vh] max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
        <Lock size={14} />
        Admin
      </div>
      <h2 className="mb-2 text-2xl font-medium tracking-tight">
        {mode === 'setup'
          ? isZh
            ? '创建管理 PIN'
            : 'Create admin PIN'
          : isZh
            ? '解锁管理员视图'
            : 'Unlock admin view'}
      </h2>
      <p className="mb-6 text-sm text-muted-foreground">
        {mode === 'setup'
          ? isZh
            ? '仅本机存储一个哈希，忘了就清空本地数据重置。'
            : 'Hash stored on this device only. Reset by clearing site data.'
          : isZh
            ? '一次会话，刷新后保留直到关闭标签。'
            : 'Kept for this browser session.'}
      </p>
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="password"
          value={pin}
          onChange={(e) => setPinInput(e.target.value)}
          placeholder="PIN"
          className="w-full rounded-full border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
        />
        {mode === 'setup' && (
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={isZh ? '再次输入 PIN' : 'Confirm PIN'}
            className="w-full rounded-full border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
        )}
        {error && <p className="text-xs text-red-500">{error}</p>}
        <Button type="submit" className="w-full">
          <KeyRound size={14} />
          {mode === 'setup' ? (isZh ? '设置 PIN' : 'Set PIN') : isZh ? '解锁' : 'Unlock'}
        </Button>
      </form>
    </section>
  );
}
