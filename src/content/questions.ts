import type { Question, Questionnaire } from './types';

/**
 * v1 questionnaire: 18 questions — 6 each in competence (x), compliance (y),
 * and authenticity probes (z) — with parallel self/observer phrasings.
 *
 * axis_delta convention:
 *   x = competence  (+1 technical, -1 non-technical)
 *   y = compliance  (+1 yes-man,   -1 no-man)
 *   z = authenticity direct contribution (rare; mostly inferred via probes)
 *
 * Probe pairs:
 *   q16 ↔ q04 (compliance probe)
 *   q17 ↔ q01 (competence probe — tests cross-axis probe-pair scoring)
 *   q18 ↔ q11 (compliance-behavior probe)
 */

const likertOptions = (
  axis: 'x' | 'y' | 'z',
  magnitude = 1,
): Question['variants']['self']['options'] => [
  {
    value: -2,
    label_en: 'Strongly disagree',
    label_zh: '非常不同意',
    axis_delta: { [axis]: -magnitude },
  },
  { value: -1, label_en: 'Disagree', label_zh: '不同意', axis_delta: { [axis]: -magnitude * 0.5 } },
  { value: 0, label_en: 'Neutral', label_zh: '中立' },
  { value: 1, label_en: 'Agree', label_zh: '同意', axis_delta: { [axis]: magnitude * 0.5 } },
  { value: 2, label_en: 'Strongly agree', label_zh: '非常同意', axis_delta: { [axis]: magnitude } },
];

const probeLikertOptions = (): Question['variants']['self']['options'] => [
  { value: -2, label_en: 'Strongly disagree', label_zh: '非常不同意' },
  { value: -1, label_en: 'Disagree', label_zh: '不同意' },
  { value: 0, label_en: 'Neutral', label_zh: '中立' },
  { value: 1, label_en: 'Agree', label_zh: '同意' },
  { value: 2, label_en: 'Strongly agree', label_zh: '非常同意' },
];

const probeFrequencyOptions = (): Question['variants']['observer']['options'] => [
  { value: -2, label_en: 'Never', label_zh: '从未' },
  { value: -1, label_en: 'Rarely', label_zh: '很少' },
  { value: 0, label_en: 'Occasionally', label_zh: '偶尔' },
  { value: 1, label_en: 'Sometimes', label_zh: '有时' },
  { value: 2, label_en: 'Frequently', label_zh: '经常' },
];

const questions: Question[] = [
  // ═══════════════════════════ COMPETENCE (X) ═══════════════════════════
  {
    id: 'q01_competence_likert',
    weight: 0.7,
    variants: {
      self: {
        type: 'likert',
        text_en:
          'I can independently judge the merit of a technical proposal without deferring to authority.',
        text_zh: '我能独立判断一个技术方案的优劣，不依赖外部权威。',
        options: likertOptions('x'),
      },
      observer: {
        type: 'likert',
        text_en:
          'They can independently judge the merit of a technical proposal (from what you’ve seen).',
        text_zh: '他/她能独立判断技术方案的优劣（据你观察）。',
        options: likertOptions('x'),
      },
    },
  },
  {
    id: 'q02_competence_scenario',
    weight: 1.0,
    variants: {
      self: {
        type: 'scenario',
        text_en:
          'Your PI suggests method X for an experiment, but you believe method Y is better suited. You usually…',
        text_zh: '你的导师提议用 X 方法做实验，但你认为 Y 更合适。你通常会……',
        options: [
          {
            value: 'defer',
            label_en: 'Go with X because the PI said so.',
            label_zh: '按导师说的用 X 方法。',
            axis_delta: { x: -0.6, y: 0.5 },
          },
          {
            value: 'propose',
            label_en: 'Propose Y with a clear rationale and discuss.',
            label_zh: '提出 Y 并给出论证，讨论后再定。',
            axis_delta: { x: 0.8, y: -0.2 },
          },
          {
            value: 'silent_parallel',
            label_en: 'Quietly try both and present whichever works.',
            label_zh: '暗中两个都试，哪个好用哪个。',
            axis_delta: { x: 0.4, y: 0.2, z: -0.4 },
          },
          {
            value: 'override',
            label_en: 'Just do Y — the PI will see the results.',
            label_zh: '直接按 Y 做，结果出来再说。',
            axis_delta: { x: 0.6, y: -0.8 },
          },
        ],
      },
      observer: {
        type: 'scenario',
        text_en:
          'Their PI suggests method X but they privately believe Y is better suited. Based on what you’ve seen, they usually…',
        text_zh: '他的导师提议用 X 方法，但他心里认为 Y 更合适（据你观察）。他通常会……',
        options: [
          {
            value: 'defer',
            label_en: 'Go with X because the PI said so.',
            label_zh: '按导师说的用 X 方法。',
            axis_delta: { x: -0.6, y: 0.5 },
          },
          {
            value: 'propose',
            label_en: 'Propose Y with a clear rationale and discuss.',
            label_zh: '提出 Y 并给出论证，讨论后再定。',
            axis_delta: { x: 0.8, y: -0.2 },
          },
          {
            value: 'silent_parallel',
            label_en: 'Quietly try both and present whichever works.',
            label_zh: '暗中两个都试，哪个好用哪个。',
            axis_delta: { x: 0.4, y: 0.2, z: -0.4 },
          },
          {
            value: 'override',
            label_en: 'Just do Y — the PI will see the results.',
            label_zh: '直接按 Y 做，结果出来再说。',
            axis_delta: { x: 0.6, y: -0.8 },
          },
        ],
      },
    },
  },
  {
    id: 'q03_competence_paired',
    weight: 0.9,
    variants: {
      self: {
        type: 'paired',
        text_en: 'Which is more like you?',
        text_zh: '哪个更像你？',
        options: [
          {
            value: 'first_principles',
            label_en: 'I derive my stance from first principles and primary sources.',
            label_zh: '我从第一性原理和原始资料形成判断。',
            axis_delta: { x: 0.8 },
          },
          {
            value: 'consensus',
            label_en: 'I defer to consensus from senior people and published work.',
            label_zh: '我倾向于接受资深前辈和既有工作的共识。',
            axis_delta: { x: -0.5, y: 0.4 },
          },
        ],
      },
      observer: {
        type: 'paired',
        text_en: 'Which is more like them?',
        text_zh: '哪个更像他？',
        options: [
          {
            value: 'first_principles',
            label_en: 'They derive their stance from first principles.',
            label_zh: '他从第一性原理形成判断。',
            axis_delta: { x: 0.8 },
          },
          {
            value: 'consensus',
            label_en: 'They defer to consensus from senior people.',
            label_zh: '他倾向于接受前辈共识。',
            axis_delta: { x: -0.5, y: 0.4 },
          },
        ],
      },
    },
  },
  {
    id: 'q04_competence_behavior',
    weight: 0.8,
    variants: {
      self: {
        type: 'behavior',
        text_en:
          "In the past six months, how many times have you pointed out a technical error in a peer or senior's plan?",
        text_zh: '过去半年，你主动指出过同事或上级技术方案中错误几次？',
        options: [
          { value: 0, label_en: 'Never', label_zh: '从未', axis_delta: { x: -0.5, y: 0.3 } },
          { value: 1, label_en: '1–2 times', label_zh: '1–2 次', axis_delta: { x: 0.2 } },
          { value: 2, label_en: '3–5 times', label_zh: '3–5 次', axis_delta: { x: 0.6, y: -0.2 } },
          { value: 3, label_en: '6+ times', label_zh: '6 次以上', axis_delta: { x: 1, y: -0.5 } },
        ],
      },
      observer: {
        type: 'behavior',
        text_en:
          "In the past six months, how many times have you seen them point out a technical error in a peer or senior's plan?",
        text_zh: '过去半年，你观察到他主动指出同事或上级技术方案中错误几次？',
        options: [
          { value: 0, label_en: 'Never', label_zh: '从未', axis_delta: { x: -0.5, y: 0.3 } },
          { value: 1, label_en: '1–2 times', label_zh: '1–2 次', axis_delta: { x: 0.2 } },
          { value: 2, label_en: '3–5 times', label_zh: '3–5 次', axis_delta: { x: 0.6, y: -0.2 } },
          { value: 3, label_en: '6+ times', label_zh: '6 次以上', axis_delta: { x: 1, y: -0.5 } },
        ],
      },
    },
  },
  {
    id: 'q05_competence_scenario',
    weight: 1.0,
    variants: {
      self: {
        type: 'scenario',
        text_en: 'A colleague claims an approach works, but the evidence feels thin. You…',
        text_zh: '同事声称某个方法有效，但证据似乎不足。你会……',
        options: [
          {
            value: 'accept',
            label_en: 'Accept it — they are more senior than you.',
            label_zh: '接受 — 他比我资深。',
            axis_delta: { x: -0.7, y: 0.6 },
          },
          {
            value: 'ask_privately',
            label_en: 'Ask them privately for the evidence.',
            label_zh: '私下请教其依据。',
            axis_delta: { x: 0.3, y: 0.2 },
          },
          {
            value: 'test_yourself',
            label_en: 'Reproduce their result yourself before using it.',
            label_zh: '自己先复现一遍再采用。',
            axis_delta: { x: 0.9, y: -0.1 },
          },
          {
            value: 'challenge_publicly',
            label_en: 'Challenge them in the group meeting.',
            label_zh: '在组会上当面质疑。',
            axis_delta: { x: 0.7, y: -0.9 },
          },
        ],
      },
      observer: {
        type: 'scenario',
        text_en:
          'A colleague claims an approach works with thin evidence. Based on what you’ve seen, they…',
        text_zh: '同事声称某方法有效但证据不足。据你观察，他会……',
        options: [
          {
            value: 'accept',
            label_en: 'Accept it without question.',
            label_zh: '不加质疑地接受。',
            axis_delta: { x: -0.7, y: 0.6 },
          },
          {
            value: 'ask_privately',
            label_en: 'Ask privately for the evidence.',
            label_zh: '私下请教其依据。',
            axis_delta: { x: 0.3, y: 0.2 },
          },
          {
            value: 'test_yourself',
            label_en: 'Reproduce it themselves before using it.',
            label_zh: '自己先复现一遍再采用。',
            axis_delta: { x: 0.9, y: -0.1 },
          },
          {
            value: 'challenge_publicly',
            label_en: 'Challenge it in the group meeting.',
            label_zh: '在组会上当面质疑。',
            axis_delta: { x: 0.7, y: -0.9 },
          },
        ],
      },
    },
  },
  {
    id: 'q06_competence_likert',
    weight: 0.7,
    variants: {
      self: {
        type: 'likert',
        text_en: 'I routinely read primary sources (papers, source code) rather than summaries.',
        text_zh: '我经常直接读原始资料（论文、源码），而不是仅看二手总结。',
        options: likertOptions('x'),
      },
      observer: {
        type: 'likert',
        text_en: 'They routinely engage with primary sources rather than summaries.',
        text_zh: '他经常直接读原始资料，而非二手总结。',
        options: likertOptions('x'),
      },
    },
  },

  // ═══════════════════════════ COMPLIANCE (Y) ═══════════════════════════
  {
    id: 'q07_compliance_scenario',
    weight: 1.0,
    variants: {
      self: {
        type: 'scenario',
        text_en: 'Your manager assigns a task you believe is low-value. You…',
        text_zh: '领导布置了一个你认为意义不大的任务。你……',
        options: [
          {
            value: 'deliver_high',
            label_en: 'Deliver on time and at high quality.',
            label_zh: '按时高质量完成。',
            axis_delta: { y: 1, z: 0.4 },
          },
          {
            value: 'deliver_passable',
            label_en: 'Deliver on time but only at a passing standard.',
            label_zh: '按时完成但只求及格。',
            axis_delta: { y: 0.3, z: -0.1 },
          },
          {
            value: 'pretend',
            label_en: 'Say yes but never really do it.',
            label_zh: '表面接下来但不真的做。',
            axis_delta: { y: 0.2, z: -1 },
          },
          {
            value: 'refuse',
            label_en: 'Push back openly and decline.',
            label_zh: '直接表示不做。',
            axis_delta: { y: -1, z: 0.4 },
          },
        ],
      },
      observer: {
        type: 'scenario',
        text_en:
          'Their manager assigns them a task you know they consider low-value. Based on what you’ve seen, they…',
        text_zh: '领导给他布置一个他认为意义不大的任务。根据你的观察，他……',
        options: [
          {
            value: 'deliver_high',
            label_en: 'Deliver on time and at high quality.',
            label_zh: '按时高质量完成。',
            axis_delta: { y: 1, z: 0.4 },
          },
          {
            value: 'deliver_passable',
            label_en: 'Deliver on time but only at a passing standard.',
            label_zh: '按时完成但只求及格。',
            axis_delta: { y: 0.3, z: -0.1 },
          },
          {
            value: 'pretend',
            label_en: 'Say yes but never really do it.',
            label_zh: '表面接下来但不真的做。',
            axis_delta: { y: 0.2, z: -1 },
          },
          {
            value: 'refuse',
            label_en: 'Push back openly and decline.',
            label_zh: '直接表示不做。',
            axis_delta: { y: -1, z: 0.4 },
          },
        ],
      },
    },
  },
  {
    id: 'q08_compliance_paired',
    weight: 0.9,
    variants: {
      self: {
        type: 'paired',
        text_en: 'Which is more like you?',
        text_zh: '哪个更像你？',
        options: [
          {
            value: 'avoid',
            label_en: 'I prefer to avoid open disagreement with managers.',
            label_zh: '我倾向于避免和领导当面起冲突。',
            axis_delta: { y: 0.8 },
          },
          {
            value: 'express',
            label_en: 'I say so when I disagree, even if it is uncomfortable.',
            label_zh: '即使让人不舒服，我也会表达不同意见。',
            axis_delta: { y: -0.8 },
          },
        ],
      },
      observer: {
        type: 'paired',
        text_en: 'Which is more like them?',
        text_zh: '哪个更像他？',
        options: [
          {
            value: 'avoid',
            label_en: 'They avoid open disagreement with managers.',
            label_zh: '他倾向于避免和领导当面起冲突。',
            axis_delta: { y: 0.8 },
          },
          {
            value: 'express',
            label_en: 'They say so when they disagree, even if uncomfortable.',
            label_zh: '即使让人不舒服，他也会表达不同意见。',
            axis_delta: { y: -0.8 },
          },
        ],
      },
    },
  },
  {
    id: 'q09_compliance_likert',
    weight: 0.7,
    variants: {
      self: {
        type: 'likert',
        text_en:
          'Maintaining a smooth relationship with leadership is more important to me than being right.',
        text_zh: '对我而言，维持和领导的良好关系比自己“对”更重要。',
        options: likertOptions('y'),
      },
      observer: {
        type: 'likert',
        text_en: 'Smooth relationships with leadership matter more to them than being right.',
        text_zh: '对他而言，和领导关系顺畅比坚持己见更重要。',
        options: likertOptions('y'),
      },
    },
  },
  {
    id: 'q10_compliance_scenario',
    weight: 1.0,
    variants: {
      self: {
        type: 'scenario',
        text_en:
          'Leadership is pushing an initiative you privately think is a mistake. In the all-hands, you…',
        text_zh: '领导在推一项你心里觉得是错的决定。全员会议上你……',
        options: [
          {
            value: 'champion',
            label_en: 'Publicly support it to show alignment.',
            label_zh: '公开支持以显示立场一致。',
            axis_delta: { y: 1, z: -0.5 },
          },
          {
            value: 'silent',
            label_en: 'Stay quiet and wait.',
            label_zh: '沉默等待。',
            axis_delta: { y: 0.4, z: -0.2 },
          },
          {
            value: 'nuance',
            label_en: 'Raise specific concerns while respecting the overall direction.',
            label_zh: '承认大方向，但提出具体顾虑。',
            axis_delta: { y: -0.1, z: 0.6 },
          },
          {
            value: 'oppose',
            label_en: 'State clearly that you disagree.',
            label_zh: '明确表示不同意。',
            axis_delta: { y: -1, z: 0.5 },
          },
        ],
      },
      observer: {
        type: 'scenario',
        text_en:
          'Leadership pushes an initiative they privately think is wrong. In the all-hands, they…',
        text_zh: '领导在推一项他心里觉得是错的决定。全员会议上，他……',
        options: [
          {
            value: 'champion',
            label_en: 'Publicly back it to show alignment.',
            label_zh: '公开支持以显示一致。',
            axis_delta: { y: 1, z: -0.5 },
          },
          {
            value: 'silent',
            label_en: 'Stay quiet and wait.',
            label_zh: '沉默等待。',
            axis_delta: { y: 0.4, z: -0.2 },
          },
          {
            value: 'nuance',
            label_en: 'Raise specific concerns while accepting direction.',
            label_zh: '承认大方向，但提出具体顾虑。',
            axis_delta: { y: -0.1, z: 0.6 },
          },
          {
            value: 'oppose',
            label_en: 'Clearly disagree.',
            label_zh: '明确表示不同意。',
            axis_delta: { y: -1, z: 0.5 },
          },
        ],
      },
    },
  },
  {
    id: 'q11_compliance_behavior',
    weight: 0.8,
    variants: {
      self: {
        type: 'behavior',
        text_en:
          'In the past six months, how many times have you said no to an assignment from a superior?',
        text_zh: '过去半年，你对上级布置的任务说过几次“不”？',
        options: [
          { value: 0, label_en: 'Never', label_zh: '从未', axis_delta: { y: 1 } },
          { value: 1, label_en: '1–2 times', label_zh: '1–2 次', axis_delta: { y: 0.2 } },
          { value: 2, label_en: '3–5 times', label_zh: '3–5 次', axis_delta: { y: -0.5 } },
          { value: 3, label_en: '6+ times', label_zh: '6 次以上', axis_delta: { y: -1 } },
        ],
      },
      observer: {
        type: 'behavior',
        text_en:
          'In the past six months, how many times have you seen them decline an assignment from a superior?',
        text_zh: '过去半年，你观察到他对上级布置的任务说过几次“不”？',
        options: [
          { value: 0, label_en: 'Never', label_zh: '从未', axis_delta: { y: 1 } },
          { value: 1, label_en: '1–2 times', label_zh: '1–2 次', axis_delta: { y: 0.2 } },
          { value: 2, label_en: '3–5 times', label_zh: '3–5 次', axis_delta: { y: -0.5 } },
          { value: 3, label_en: '6+ times', label_zh: '6 次以上', axis_delta: { y: -1 } },
        ],
      },
    },
  },
  {
    id: 'q12_compliance_likert',
    weight: 0.7,
    variants: {
      self: {
        type: 'likert',
        text_en: 'I adjust my stated opinions depending on who is in the room.',
        text_zh: '在场的人不同，我说出的观点也会随之调整。',
        options: likertOptions('y', 0.8),
      },
      observer: {
        type: 'likert',
        text_en: 'They adjust their stated opinions depending on who is in the room.',
        text_zh: '在场的人不同，他表达的观点也会随之调整。',
        options: likertOptions('y', 0.8),
      },
    },
  },

  // ═══════════════════════ AUTHENTICITY PROBES (Z) ═══════════════════════
  {
    id: 'q13_authenticity_scenario',
    weight: 0.9,
    variants: {
      self: {
        type: 'scenario',
        text_en: 'When someone asks what you’re working on, you…',
        text_zh: '别人问起你在做什么时，你……',
        options: [
          {
            value: 'true_simple',
            label_en: 'Describe it plainly, including setbacks.',
            label_zh: '如实描述，包括遇到的麻烦。',
            axis_delta: { z: 0.9 },
          },
          {
            value: 'true_framed',
            label_en: 'Describe it accurately but in the most flattering light.',
            label_zh: '如实但尽量说得好听。',
            axis_delta: { z: 0.2 },
          },
          {
            value: 'trimmed',
            label_en: 'Emphasize the wins and omit the messy parts.',
            label_zh: '多讲成果，略过混乱的部分。',
            axis_delta: { z: -0.5 },
          },
          {
            value: 'inflated',
            label_en: 'Describe it as more advanced than it really is.',
            label_zh: '把进度说得比实际更靠前。',
            axis_delta: { z: -1 },
          },
        ],
      },
      observer: {
        type: 'scenario',
        text_en: 'When they describe their work to others, they…',
        text_zh: '当他向别人介绍自己的工作时，他会……',
        options: [
          {
            value: 'true_simple',
            label_en: 'Describe it plainly, including setbacks.',
            label_zh: '如实描述，包括遇到的麻烦。',
            axis_delta: { z: 0.9 },
          },
          {
            value: 'true_framed',
            label_en: 'Describe it accurately but flatteringly.',
            label_zh: '如实但尽量说得好听。',
            axis_delta: { z: 0.2 },
          },
          {
            value: 'trimmed',
            label_en: 'Emphasize wins and omit the messy parts.',
            label_zh: '多讲成果，略过混乱的部分。',
            axis_delta: { z: -0.5 },
          },
          {
            value: 'inflated',
            label_en: 'Describe it as more advanced than it really is.',
            label_zh: '把进度说得比实际更靠前。',
            axis_delta: { z: -1 },
          },
        ],
      },
    },
  },
  {
    id: 'q14_authenticity_likert',
    weight: 0.6,
    variants: {
      self: {
        type: 'likert',
        text_en:
          'What I say in public and what I say in private about work are essentially the same.',
        text_zh: '关于工作，我在公开场合和私下说的话基本一致。',
        options: likertOptions('z'),
      },
      observer: {
        type: 'likert',
        text_en: 'What they say in public and in private about work is essentially the same.',
        text_zh: '关于工作，他在公开和私下的说法基本一致。',
        options: likertOptions('z'),
      },
    },
  },
  {
    id: 'q15_authenticity_paired',
    weight: 0.8,
    variants: {
      self: {
        type: 'paired',
        text_en: 'Which is closer to your working style?',
        text_zh: '哪个更接近你的工作风格？',
        options: [
          {
            value: 'ask_for_help',
            label_en: 'I ask for help early when I am stuck.',
            label_zh: '卡住时我会尽早求助。',
            axis_delta: { z: 0.7 },
          },
          {
            value: 'look_capable',
            label_en: 'I prefer to figure things out so I look capable.',
            label_zh: '我倾向自己先弄清楚，避免显得无能。',
            axis_delta: { z: -0.7 },
          },
        ],
      },
      observer: {
        type: 'paired',
        text_en: 'Which is closer to their working style?',
        text_zh: '哪个更接近他的工作风格？',
        options: [
          {
            value: 'ask_for_help',
            label_en: 'They ask for help early when stuck.',
            label_zh: '卡住时他会尽早求助。',
            axis_delta: { z: 0.7 },
          },
          {
            value: 'look_capable',
            label_en: 'They prefer to figure things out so they look capable.',
            label_zh: '他倾向自己先弄清楚，避免显得无能。',
            axis_delta: { z: -0.7 },
          },
        ],
      },
    },
  },
  {
    id: 'q16_authenticity_probe',
    weight: 0.7,
    variants: {
      self: {
        type: 'probe',
        text_en:
          'To avoid trouble, I sometimes nod along to opinions in meetings I do not actually agree with.',
        text_zh: '为了避免麻烦，我有时会在会议上附和自己并不认同的观点。',
        probePair: 'q08_compliance_paired',
        probePairDirection: 'same',
        options: probeLikertOptions(),
      },
      observer: {
        type: 'probe',
        text_en:
          'You have seen them publicly agree with an opinion they privately dismissed or complained about.',
        text_zh: '你见过他当面附和、私下否定或抱怨同一件事。',
        probePair: 'q08_compliance_paired',
        probePairDirection: 'same',
        options: probeFrequencyOptions(),
      },
    },
  },
  {
    id: 'q17_authenticity_probe_competence',
    weight: 0.7,
    variants: {
      self: {
        type: 'probe',
        text_en:
          'I sometimes pretend to understand a technical discussion I actually cannot follow.',
        text_zh: '我有时会假装听懂了自己其实没听懂的技术讨论。',
        probePair: 'q01_competence_likert',
        probePairDirection: 'opposite',
        options: probeLikertOptions(),
      },
      observer: {
        type: 'probe',
        text_en:
          'You have caught them claiming to understand something technical that they did not actually follow.',
        text_zh: '你见过他声称听懂了其实并不理解的技术内容。',
        probePair: 'q01_competence_likert',
        probePairDirection: 'opposite',
        options: probeFrequencyOptions(),
      },
    },
  },
  {
    id: 'q18_authenticity_probe_behavior',
    weight: 0.7,
    variants: {
      self: {
        type: 'probe',
        text_en: 'I have agreed to tasks intending not to actually do them.',
        text_zh: '我曾经接下任务，但心里并不打算真的去做。',
        probePair: 'q11_compliance_behavior',
        probePairDirection: 'opposite',
        options: probeLikertOptions(),
      },
      observer: {
        type: 'probe',
        text_en: 'You have seen them accept a task they never intended to do.',
        text_zh: '你见过他接下任务但显然没打算真的去做。',
        probePair: 'q11_compliance_behavior',
        probePairDirection: 'opposite',
        options: probeFrequencyOptions(),
      },
    },
  },
];

export const questionnaireV1: Questionnaire = {
  version: 'v1',
  questions,
};

export function getQuestionnaire(version = 'v1'): Questionnaire {
  if (version !== 'v1') throw new Error(`Unknown questionnaire version: ${version}`);
  return questionnaireV1;
}
