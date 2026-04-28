import { useEffect, useState } from 'react';
import { repository } from '@/db/repository';
import type { Assessment, Subject } from '@/db/schema';

export function useAssessment(id: string | undefined) {
  const [state, setState] = useState<{
    loading: boolean;
    assessment: Assessment | null;
    subject: Subject | null;
  }>({ loading: true, assessment: null, subject: null });

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!id) {
        if (!cancelled) setState({ loading: false, assessment: null, subject: null });
        return;
      }
      const a = await repository.getAssessment(id);
      if (cancelled) return;
      if (!a) {
        setState({ loading: false, assessment: null, subject: null });
        return;
      }
      const subject = a.subjectId ? ((await repository.getSubject(a.subjectId)) ?? null) : null;
      if (!cancelled) setState({ loading: false, assessment: a, subject });
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [id]);

  return state;
}

export function useAllAssessments() {
  const [state, setState] = useState<{ loading: boolean; assessments: Assessment[] }>({
    loading: true,
    assessments: [],
  });
  useEffect(() => {
    let cancelled = false;
    repository.listAll().then((list) => {
      if (!cancelled) setState({ loading: false, assessments: list });
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
