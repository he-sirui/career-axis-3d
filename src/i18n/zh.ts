import type { Translation } from './en';

export const zh: Translation = {
  app: {
    title: '职场坐标 3D',
    tagline: '你的三维职场定位',
  },
  nav: {
    home: '首页',
    settings: '设置',
  },
  home: {
    heroTitle: '你在职场的位置是？',
    heroSubtitle: '一份 6 分钟的测评，把你定位在三维职场地图上：技术能力、服从倾向、真实与伪装。',
    startCta: '开始测评',
    learnMore: '了解更多',
    axis: {
      competence: { label: '技术', positive: '有技术', negative: '没技术' },
      compliance: { label: '服从', positive: 'Yes Man', negative: 'No Man' },
      authenticity: { label: '真伪', positive: '真实', negative: '伪装' },
    },
  },
  common: {
    language: '语言',
    theme: '主题',
    back: '返回',
    next: '下一步',
    submit: '提交',
  },
};
