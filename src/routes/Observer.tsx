import { useEffect } from 'react';
import { AssessmentFlow } from '@/components/assessment/AssessmentFlow';
import { AppShell } from '@/components/layout/AppShell';
import { useAssessmentStore } from '@/store/assessmentStore';

export function Observer() {
  const init = useAssessmentStore((s) => s.init);
  useEffect(() => {
    init('observer');
  }, [init]);

  return (
    <AppShell badge="Observer">
      <AssessmentFlow source="observer" resultBasePath="/observer/result" />
    </AppShell>
  );
}
