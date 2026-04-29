/**
 * 8 类型标签。基于三轴：
 *   X = 专业 (+) / 外行 (−)
 *   Y = 顺从 (+) / 独立 (−)
 *   Z = 本真 (+) / 扮演 (−)
 */

export interface Octant {
  id: string;
  label_en: string;
  label_zh: string;
  description_en: string;
  description_zh: string;
  image: string;
}

export const octants: Octant[] = [
  {
    id: '+++',
    label_en: 'Workhorse',
    label_zh: '老黄牛',
    description_en: 'Real skill, plays ball, no pretense.',
    description_zh: '有真本事，配合大局，不装。',
    image: '/octants/workhorse.webp',
  },
  {
    id: '++-',
    label_en: 'Elite Performer',
    label_zh: '精英表演家',
    description_en: 'Truly capable, compliant — and performing every moment of it.',
    description_zh: '有真本事、配合公司，但每一步都在演。',
    image: '/octants/elite-performer.webp',
  },
  {
    id: '+-+',
    label_en: 'Hardcore Rebel',
    label_zh: '硬核刺头',
    description_en: 'Real skill, calls it as they see it — even when it hurts.',
    description_zh: '有本事、敢顶、有一说一。',
    image: '/octants/hardcore-rebel.webp',
  },
  {
    id: '+--',
    label_en: 'Closet Schemer',
    label_zh: '阴谋技术宅',
    description_en: 'Competent, privately dissenting, quietly working their own angle.',
    description_zh: '有本事、心里不服、暗中使劲。',
    image: '/octants/closet-schemer.webp',
  },
  {
    id: '-++',
    label_en: 'Earnest Apprentice',
    label_zh: '老实学徒',
    description_en: 'Still learning, cooperative, and upfront about both.',
    description_zh: '还在学、肯配合、不懂就承认。',
    image: '/octants/earnest-apprentice.webp',
  },
  {
    id: '-+-',
    label_en: 'Spin Doctor',
    label_zh: '吹水精',
    description_en: 'Not much under the hood, very compliant, very performative.',
    description_zh: '没啥干货、嘴上配合、极会包装。',
    image: '/octants/spin-doctor.webp',
  },
  {
    id: '--+',
    label_en: 'Blunt Outsider',
    label_zh: '耿直门外汉',
    description_en: 'Not the expert, not the follower, and not pretending either.',
    description_zh: '不懂也不服，但有一说一。',
    image: '/octants/blunt-outsider.webp',
  },
  {
    id: '---',
    label_en: 'Office Pot-stirrer',
    label_zh: '搅屎棍',
    description_en: 'Low skill, low compliance, high pretense — pick your battles.',
    description_zh: '不懂、不服、还爱搞事，请小心。',
    image: '/octants/office-pot-stirrer.webp',
  },
];

export const octantById = new Map(octants.map((o) => [o.id, o]));
