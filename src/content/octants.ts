/**
 * The 8 octants, keyed by (x-sign, y-sign, z-sign). The label and
 * description are the one-liner we surface next to a result point.
 *
 * Axis conventions (see questions.ts):
 *   x = competence  (+ = technical, − = non-technical)
 *   y = compliance  (+ = yes-man,   − = no-man)
 *   z = authenticity(+ = genuine,   − = performative)
 */
export interface Octant {
  id: string;
  label_en: string;
  label_zh: string;
  description_en: string;
  description_zh: string;
}

export const octants: Octant[] = [
  {
    id: '+++',
    label_en: 'The Loyal Expert',
    label_zh: '忠诚专家',
    description_en: 'Technical, cooperative, and genuinely engaged.',
    description_zh: '有技术、顺应上级、且真实表达。',
  },
  {
    id: '++-',
    label_en: 'The Technical Courtier',
    label_zh: '技术应酬型',
    description_en: 'Technical and compliant, but performing a role.',
    description_zh: '有技术，表面服从，但在扮演角色。',
  },
  {
    id: '+-+',
    label_en: 'The Principled Skeptic',
    label_zh: '原则怀疑者',
    description_en: 'Technical and independent; calls it as they see it.',
    description_zh: '有技术、独立判断，有一说一。',
  },
  {
    id: '+--',
    label_en: 'The Hidden Dissident',
    label_zh: '伪装不服者',
    description_en: 'Technical and non-compliant, but conceals it.',
    description_zh: '有技术、内心不服，但表面掩饰。',
  },
  {
    id: '-++',
    label_en: 'The Earnest Apprentice',
    label_zh: '诚恳学徒',
    description_en: 'Less technical, compliant, and sincere about it.',
    description_zh: '技术一般、服从上级，坦诚承认。',
  },
  {
    id: '-+-',
    label_en: 'The Bluffing Climber',
    label_zh: '吹嘘上位者',
    description_en: 'Less technical but compliant and strategically performative.',
    description_zh: '技术一般、服从上级，靠包装上升。',
  },
  {
    id: '--+',
    label_en: 'The Outspoken Generalist',
    label_zh: '直率杂家',
    description_en: 'Less technical, non-compliant, and genuinely so.',
    description_zh: '技术一般、不服从，且真实表达。',
  },
  {
    id: '---',
    label_en: 'The Covert Disruptor',
    label_zh: '暗中搞事者',
    description_en: 'Less technical, non-compliant, and hiding both.',
    description_zh: '技术一般、不服从，还隐藏一切。',
  },
];

export const octantById = new Map(octants.map((o) => [o.id, o]));
