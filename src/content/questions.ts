import type { Question, Questionnaire } from './types';

/**
 * v1 questionnaire — 20 items:
 *   q01–q06 → Expertise axis (X)     专业 ↔ 外行
 *   q07–q12 → Compliance axis (Y)    顺从 ↔ 独立
 *   q13–q18 → Authenticity axis (Z)  本真 ↔ 扮演
 *   q19, q20 → Consistency probe pair
 *       Only feeds confidence, never touches coordinates. Worded so a
 *       respondent won't notice they address the same thing.
 *
 * axis_delta convention:
 *   x = expertise      (+1 expert,  −1 outsider)
 *   y = compliance     (+1 conform, −1 autonomous)
 *   z = authenticity   (+1 authentic, −1 performative)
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
  // ═══════════════════════════ EXPERTISE (X) ═══════════════════════════
  {
    id: 'q01_expertise_likert',
    weight: 0.7,
    variants: {
      self: {
        type: 'likert',
        text_en:
          'I can independently judge whether a technical proposal is sound, without leaning on authority.',
        text_zh: '我能独立判断一个技术方案靠不靠谱，不依赖权威。',
        options: likertOptions('x'),
      },
      observer: {
        type: 'likert',
        text_en:
          'They can independently judge whether a technical proposal is sound (from what you’ve seen).',
        text_zh: '他/她能独立判断技术方案是否靠谱（据你观察）。',
        options: likertOptions('x'),
      },
    },
  },
  {
    id: 'q02_expertise_scenario',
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
            axis_delta: { x: 0.4, y: 0.2 },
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
            axis_delta: { x: 0.4, y: 0.2 },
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
    id: 'q03_expertise_paired',
    weight: 0.9,
    variants: {
      self: {
        type: 'paired',
        text_en: 'Which is more like you?',
        text_zh: '哪个更像你？',
        options: [
          {
            value: 'first_principles',
            label_en: 'I form my view from first principles and primary sources.',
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
            label_en: 'They form their view from first principles.',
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
    id: 'q04_expertise_behavior',
    weight: 0.8,
    variants: {
      self: {
        type: 'behavior',
        text_en:
          'In the past six months, how many times have you pointed out a technical error in a peer or senior’s plan?',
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
          'In the past six months, how many times have you seen them point out a technical error in a peer or senior’s plan?',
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
    id: 'q05_expertise_scenario',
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
    id: 'q06_expertise_likert',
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
            axis_delta: { y: 1 },
          },
          {
            value: 'deliver_passable',
            label_en: 'Deliver on time but only at a passing standard.',
            label_zh: '按时完成但只求及格。',
            axis_delta: { y: 0.3 },
          },
          {
            value: 'pretend',
            label_en: 'Say yes but never really do it.',
            label_zh: '表面接下来但不真的做。',
            axis_delta: { y: 0.2 },
          },
          {
            value: 'refuse',
            label_en: 'Push back openly and decline.',
            label_zh: '直接表示不做。',
            axis_delta: { y: -1 },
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
            axis_delta: { y: 1 },
          },
          {
            value: 'deliver_passable',
            label_en: 'Deliver on time but only at a passing standard.',
            label_zh: '按时完成但只求及格。',
            axis_delta: { y: 0.3 },
          },
          {
            value: 'pretend',
            label_en: 'Say yes but never really do it.',
            label_zh: '表面接下来但不真的做。',
            axis_delta: { y: 0.2 },
          },
          {
            value: 'refuse',
            label_en: 'Push back openly and decline.',
            label_zh: '直接表示不做。',
            axis_delta: { y: -1 },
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
          'Keeping a smooth relationship with leadership matters more to me than being right.',
        text_zh: '对我而言，维持和领导的良好关系比自己“对”更重要。',
        options: likertOptions('y'),
      },
      observer: {
        type: 'likert',
        text_en: 'A smooth relationship with leadership matters more to them than being right.',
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
            axis_delta: { y: 1 },
          },
          {
            value: 'silent',
            label_en: 'Stay quiet and wait.',
            label_zh: '沉默等待。',
            axis_delta: { y: 0.4 },
          },
          {
            value: 'nuance',
            label_en: 'Raise specific concerns while respecting the overall direction.',
            label_zh: '承认大方向，但提出具体顾虑。',
            axis_delta: { y: -0.1 },
          },
          {
            value: 'oppose',
            label_en: 'State clearly that you disagree.',
            label_zh: '明确表示不同意。',
            axis_delta: { y: -1 },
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
            axis_delta: { y: 1 },
          },
          {
            value: 'silent',
            label_en: 'Stay quiet and wait.',
            label_zh: '沉默等待。',
            axis_delta: { y: 0.4 },
          },
          {
            value: 'nuance',
            label_en: 'Raise specific concerns while accepting direction.',
            label_zh: '承认大方向，但提出具体顾虑。',
            axis_delta: { y: -0.1 },
          },
          {
            value: 'oppose',
            label_en: 'Clearly disagree.',
            label_zh: '明确表示不同意。',
            axis_delta: { y: -1 },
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

  // ═══════════════════════════ AUTHENTICITY (Z) ═══════════════════════════
  // Hook 1: expertise packaging (appearing more capable than they are)
  // Hook 2: compliance packaging (appearing more willing than they are)
  {
    id: 'q13_authenticity_scenario_tech',
    weight: 1.0,
    variants: {
      self: {
        type: 'scenario',
        text_en: 'In a meeting, someone asks you about a topic you don’t really know well. You…',
        text_zh: '开会时，有人问你一个你其实不太熟悉的话题。你会……',
        options: [
          {
            value: 'admit',
            label_en: 'Say straight up that you’re not familiar and will look into it.',
            label_zh: '直接说不太熟悉，回头去看。',
            axis_delta: { z: 1 },
          },
          {
            value: 'hedge',
            label_en: 'Give a vague answer and plan to check later.',
            label_zh: '给一个模糊的回答，之后自己查。',
            axis_delta: { z: -0.2 },
          },
          {
            value: 'jargon',
            label_en: 'Use general terminology to sound like you know enough.',
            label_zh: '用通用术语让自己听起来挺懂。',
            axis_delta: { z: -0.7 },
          },
          {
            value: 'fake',
            label_en: 'Answer as if you fully understand.',
            label_zh: '装作完全了解直接回答。',
            axis_delta: { z: -1 },
          },
        ],
      },
      observer: {
        type: 'scenario',
        text_en:
          'In a meeting, they’re asked about a topic you know they’re not really familiar with. They…',
        text_zh: '开会时有人问他一个你知道他不太熟悉的话题。他会……',
        options: [
          {
            value: 'admit',
            label_en: 'Say straight up that they’re not familiar.',
            label_zh: '直接说不熟悉。',
            axis_delta: { z: 1 },
          },
          {
            value: 'hedge',
            label_en: 'Give a vague answer and check later.',
            label_zh: '给个模糊回答，之后再查。',
            axis_delta: { z: -0.2 },
          },
          {
            value: 'jargon',
            label_en: 'Use general terminology to sound knowledgeable.',
            label_zh: '用通用术语让自己听着挺懂。',
            axis_delta: { z: -0.7 },
          },
          {
            value: 'fake',
            label_en: 'Answer as if they fully understand.',
            label_zh: '装作完全了解直接回答。',
            axis_delta: { z: -1 },
          },
        ],
      },
    },
  },
  {
    id: 'q14_authenticity_scenario_compliance',
    weight: 1.0,
    variants: {
      self: {
        type: 'scenario',
        text_en: 'Leadership picks a direction you don’t agree with. Day to day, you…',
        text_zh: '领导定了一个你不认同的方向。日常工作里你……',
        options: [
          {
            value: 'genuine_follow',
            label_en: 'Follow it genuinely — you don’t love it but you commit.',
            label_zh: '真心执行 — 虽不情愿但认真做。',
            axis_delta: { z: 0.8 },
          },
          {
            value: 'passable',
            label_en: 'Do it, but at a minimum acceptable level.',
            label_zh: '做，但做到刚好过关。',
            axis_delta: { z: 0.1 },
          },
          {
            value: 'agree_not_do',
            label_en: 'Say yes in meetings, quietly deprioritize in practice.',
            label_zh: '会上答应，实际上悄悄放到后面。',
            axis_delta: { z: -0.9 },
          },
          {
            value: 'vent_privately',
            label_en: 'Agree in public, vent about it to colleagues in private.',
            label_zh: '当面认同，私下和同事吐槽。',
            axis_delta: { z: -0.7 },
          },
        ],
      },
      observer: {
        type: 'scenario',
        text_en: 'Leadership picks a direction you know they don’t agree with. Day to day, they…',
        text_zh: '领导定了一个他其实不认同的方向。日常工作里，他……',
        options: [
          {
            value: 'genuine_follow',
            label_en: 'Follow it genuinely — not eager but committed.',
            label_zh: '真心执行 — 虽不情愿但认真做。',
            axis_delta: { z: 0.8 },
          },
          {
            value: 'passable',
            label_en: 'Do it at a minimum acceptable level.',
            label_zh: '做，但做到刚好过关。',
            axis_delta: { z: 0.1 },
          },
          {
            value: 'agree_not_do',
            label_en: 'Say yes in meetings, quietly deprioritize in practice.',
            label_zh: '会上答应，实际悄悄放到后面。',
            axis_delta: { z: -0.9 },
          },
          {
            value: 'vent_privately',
            label_en: 'Agree in public, vent about it in private.',
            label_zh: '当面认同，私下吐槽。',
            axis_delta: { z: -0.7 },
          },
        ],
      },
    },
  },
  {
    id: 'q15_authenticity_likert',
    weight: 0.7,
    variants: {
      self: {
        type: 'likert',
        text_en: 'What I say in public and in private about work is basically the same.',
        text_zh: '关于工作，我在公开场合和私下说的话基本一致。',
        options: likertOptions('z'),
      },
      observer: {
        type: 'likert',
        text_en: 'What they say in public and in private about work is basically the same.',
        text_zh: '关于工作，他在公开和私下的说法基本一致。',
        options: likertOptions('z'),
      },
    },
  },
  {
    id: 'q16_authenticity_paired',
    weight: 0.9,
    variants: {
      self: {
        type: 'paired',
        text_en: 'Which is closer to you at work?',
        text_zh: '哪个更接近你在职场的状态？',
        options: [
          {
            value: 'reputation',
            label_en: 'I care more about how others perceive my competence.',
            label_zh: '我更在意别人如何看待我的能力。',
            axis_delta: { z: -0.8 },
          },
          {
            value: 'self_know',
            label_en: 'I care more about whether I actually know my own depth.',
            label_zh: '我更在意自己是否清楚自己的斤两。',
            axis_delta: { z: 0.8 },
          },
        ],
      },
      observer: {
        type: 'paired',
        text_en: 'Which is closer to them at work?',
        text_zh: '哪个更接近他在职场的状态？',
        options: [
          {
            value: 'reputation',
            label_en: 'They care more about how others perceive their competence.',
            label_zh: '他更在意别人如何看待他的能力。',
            axis_delta: { z: -0.8 },
          },
          {
            value: 'self_know',
            label_en: 'They care more about actually knowing their own depth.',
            label_zh: '他更在意自己是否清楚自己的斤两。',
            axis_delta: { z: 0.8 },
          },
        ],
      },
    },
  },
  {
    id: 'q17_authenticity_behavior',
    weight: 0.8,
    variants: {
      self: {
        type: 'behavior',
        text_en:
          'In the past six months, how many times did you voice support in public for a direction you privately didn’t agree with?',
        text_zh: '过去半年，你在公开场合表达过多少次你私下并不认同的方向？',
        options: [
          { value: 0, label_en: 'Never', label_zh: '从未', axis_delta: { z: 0.8 } },
          { value: 1, label_en: '1–2 times', label_zh: '1–2 次', axis_delta: { z: 0.1 } },
          { value: 2, label_en: '3–5 times', label_zh: '3–5 次', axis_delta: { z: -0.6 } },
          { value: 3, label_en: '6+ times', label_zh: '6 次以上', axis_delta: { z: -1 } },
        ],
      },
      observer: {
        type: 'behavior',
        text_en:
          'In the past six months, how many times did you see them publicly back a direction they privately didn’t agree with?',
        text_zh: '过去半年，你看到他多少次公开支持他私下其实不认同的方向？',
        options: [
          { value: 0, label_en: 'Never', label_zh: '从未', axis_delta: { z: 0.8 } },
          { value: 1, label_en: '1–2 times', label_zh: '1–2 次', axis_delta: { z: 0.1 } },
          { value: 2, label_en: '3–5 times', label_zh: '3–5 次', axis_delta: { z: -0.6 } },
          { value: 3, label_en: '6+ times', label_zh: '6 次以上', axis_delta: { z: -1 } },
        ],
      },
    },
  },
  {
    id: 'q18_authenticity_scenario_self',
    weight: 0.9,
    variants: {
      self: {
        type: 'scenario',
        text_en: 'When asked how your work is going, you…',
        text_zh: '别人问你工作进展时，你会……',
        options: [
          {
            value: 'plain',
            label_en: 'Describe it plainly, including the messy parts.',
            label_zh: '如实描述，包括混乱的地方。',
            axis_delta: { z: 1 },
          },
          {
            value: 'flattering',
            label_en: 'Tell the truth but in the most flattering way.',
            label_zh: '说实话，但尽量说得好听。',
            axis_delta: { z: 0.2 },
          },
          {
            value: 'trim',
            label_en: 'Focus on the wins and skip the messy parts.',
            label_zh: '多讲亮点，略过混乱部分。',
            axis_delta: { z: -0.6 },
          },
          {
            value: 'inflate',
            label_en: 'Make it sound further along than it really is.',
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
            value: 'plain',
            label_en: 'Describe it plainly, including the messy parts.',
            label_zh: '如实描述，包括混乱的地方。',
            axis_delta: { z: 1 },
          },
          {
            value: 'flattering',
            label_en: 'Tell the truth but in a flattering way.',
            label_zh: '说实话，但尽量说得好听。',
            axis_delta: { z: 0.2 },
          },
          {
            value: 'trim',
            label_en: 'Focus on the wins, skip the messy parts.',
            label_zh: '多讲亮点，略过混乱部分。',
            axis_delta: { z: -0.6 },
          },
          {
            value: 'inflate',
            label_en: 'Make it sound further along than it really is.',
            label_zh: '把进度说得比实际更靠前。',
            axis_delta: { z: -1 },
          },
        ],
      },
    },
  },

  // ═══════════════════════════ CONSISTENCY PROBES ═══════════════════════
  // These two target the same underlying trait (comfort with uncertainty)
  // from opposite phrasings. Answers are used only to compute confidence —
  // they do NOT contribute to any axis coord (no axis_delta anywhere below).
  {
    id: 'q19_probe_early',
    weight: 0,
    variants: {
      self: {
        type: 'probe',
        text_en:
          'In a discussion, I tend to give a clear-cut opinion even when the evidence is thin.',
        text_zh: '在讨论里，即使证据不充分，我也倾向于给出明确的判断。',
        options: probeLikertOptions(),
      },
      observer: {
        type: 'probe',
        text_en: 'They tend to give a clear-cut opinion even when the evidence is thin.',
        text_zh: '在讨论里，即使证据不充分，他也倾向于给出明确的判断。',
        options: probeFrequencyOptions(),
      },
    },
  },
  {
    id: 'q20_probe_late',
    weight: 0,
    variants: {
      self: {
        type: 'probe',
        text_en: 'Faced with a fuzzy situation, I’m comfortable saying “I can’t tell yet.”',
        text_zh: '面对模糊的情况，我更愿意说“目前还看不清楚”。',
        options: probeLikertOptions(),
      },
      observer: {
        type: 'probe',
        text_en: 'Faced with a fuzzy situation, they’re comfortable saying “I can’t tell yet.”',
        text_zh: '面对模糊的情况，他更愿意说“目前还看不清楚”。',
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

/**
 * IDs of the probe pair used for consistency detection. Exported so the
 * scoring engine can reference them without scanning the question list.
 * The two probes measure the same underlying trait from opposite phrasings,
 * so strongly-agreeing with both (or strongly-disagreeing with both) is a
 * logical contradiction.
 */
export const PROBE_PAIR: [string, string] = ['q19_probe_early', 'q20_probe_late'];
