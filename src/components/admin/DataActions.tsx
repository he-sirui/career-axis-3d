import { Download, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';

interface Props {
  onRefresh: () => void;
}

/**
 * Admin-page data actions. The admin view is cloud-only, so there is no
 * import/sync — just a refresh and a client-side JSON export of whatever is
 * currently in view. For a full database backup, use the Cloudflare D1 export
 * in the dashboard.
 */
export function DataActions({ onRefresh }: Props) {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === 'zh';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" onClick={onRefresh}>
        <RefreshCw size={14} />
        {isZh ? '刷新' : 'Refresh'}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={async () => {
          const [subjects, assessments] = await Promise.all([
            fetch('/api/subjects/admin', {
              headers: {
                Authorization: `Bearer ${sessionStorage.getItem('career-axis.admin.token') ?? ''}`,
              },
            }).then((r) => r.json()),
            fetch('/api/assessments/admin', {
              headers: {
                Authorization: `Bearer ${sessionStorage.getItem('career-axis.admin.token') ?? ''}`,
              },
            }).then((r) => r.json()),
          ]);
          const blob = new Blob(
            [JSON.stringify({ exportedAt: Date.now(), subjects, assessments }, null, 2)],
            { type: 'application/json' },
          );
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `career-axis-export-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        }}
      >
        <Download size={14} />
        {isZh ? '导出' : 'Export'}
      </Button>
    </div>
  );
}
