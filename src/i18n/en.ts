export type Translation = {
  app: { title: string; tagline: string };
  nav: { home: string; settings: string };
  home: {
    heroTitle: string;
    heroSubtitle: string;
    startCta: string;
    learnMore: string;
    axis: Record<
      'competence' | 'compliance' | 'authenticity',
      { label: string; positive: string; negative: string }
    >;
  };
  common: { language: string; theme: string; back: string; next: string; submit: string };
};

export const en: Translation = {
  app: {
    title: 'Career Axis 3D',
    tagline: 'A three-axis workplace coordinate',
  },
  nav: {
    home: 'Home',
    settings: 'Settings',
  },
  home: {
    heroTitle: 'Where do you stand at work?',
    heroSubtitle:
      'A 6-minute assessment that places you on a three-dimensional workplace map: competence, compliance, and authenticity.',
    startCta: 'Start assessment',
    learnMore: 'Learn more',
    axis: {
      competence: { label: 'Competence', positive: 'technical', negative: 'non-technical' },
      compliance: { label: 'Compliance', positive: 'yes-man', negative: 'no-man' },
      authenticity: { label: 'Authenticity', positive: 'genuine', negative: 'performative' },
    },
  },
  common: {
    language: 'Language',
    theme: 'Theme',
    back: 'Back',
    next: 'Next',
    submit: 'Submit',
  },
};
