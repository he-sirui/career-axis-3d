import { useEffect } from 'react';
import { AssessmentFlow } from '@/components/assessment/AssessmentFlow';
import { AppShell } from '@/components/layout/AppShell';
import { useAssessmentStore } from '@/store/assessmentStore';

export function Assessment() {
  const init = useAssessmentStore((s) => s.init);
  useEffect(() => {
    init('self');
  }, [init]);

  return (
    <AppShell>
      <AssessmentFlow source="self" resultBasePath="/result" />
    </AppShell>
  );
}
