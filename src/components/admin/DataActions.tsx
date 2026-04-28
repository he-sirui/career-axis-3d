import { Cloud, CloudOff, Download, RefreshCw, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { repository } from '@/db/repository';

interface Props {
  onRefresh: () => void;
}

export function DataActions({ onRefresh }: Props) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [remoteOn, setRemoteOn] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const on = await repository.isRemoteAvailable();
      if (cancelled) return;
      setRemoteOn(on);
      if (on) setPending(await repository.pendingSyncCount());
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSync = async () => {
    if (!remoteOn) return;
    setSyncing(true);
    try {
      const { sent, pending } = await repository.syncPending();
      setPending(pending);
      setMessage(
        isZh ? `已同步 ${sent} 条，剩余 ${pending}` : `Synced ${sent}, ${pending} pending`,
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleExport = async () => {
    const json = await repository.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `career-axis-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const result = await repository.importJson(text);
      setMessage(
        isZh
          ? `已导入 ${result.subjects} 个对象，${result.assessments} 条测评`
          : `Imported ${result.subjects} subjects, ${result.assessments} assessments`,
      );
      onRefresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SyncBadge pending={pending} remoteOn={remoteOn} />
      {remoteOn && (
        <Button variant="secondary" size="sm" onClick={handleSync} disabled={syncing}>
          <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
          {isZh ? '同步' : 'Sync'}
        </Button>
      )}
      <Button variant="secondary" size="sm" onClick={handleExport}>
        <Download size={14} />
        {isZh ? '导出' : 'Export'}
      </Button>
      <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
        <Upload size={14} />
        {isZh ? '导入' : 'Import'}
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleFile}
      />
      {message && <span className="text-xs text-muted-foreground">{message}</span>}
    </div>
  );
}

function SyncBadge({ pending, remoteOn }: { pending: number | null; remoteOn: boolean | null }) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';
  if (remoteOn === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">
        …
      </span>
    );
  }
  if (!remoteOn) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">
        <CloudOff size={10} />
        {isZh ? '本地' : 'local-only'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">
      <Cloud size={10} />
      {pending === null
        ? '…'
        : pending === 0
          ? isZh
            ? '已同步'
            : 'synced'
          : isZh
            ? `${pending} 待同步`
            : `${pending} pending`}
    </span>
  );
}
