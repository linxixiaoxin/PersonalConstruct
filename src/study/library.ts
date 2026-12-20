/** Edition details identify the original text. Chinese titles are reading aids. */
export const books = {
  groups: {
    night: 2,
    name: '团体动力学', original: 'Group Dynamics',
    author: 'Donelson R. Forsyth', edition: '第 7 版 · Cengage',
    note: '从第 5 至 8 章读起，依次看凝聚与发展、结构、影响、权力。把一场投票记两遍，先数票，再看谁有权决定投票算不算数。',
    url: 'https://www.cengage.com/c/group-dynamics-7e-forsyth/9781337408851',
  },
  therapy: {
    night: 5,
    name: '团体心理治疗的理论与实践', original: 'The Theory and Practice of Group Psychotherapy',
    author: 'Irvin D. Yalom、Molyn Leszcz', edition: '第 6 版 · 2020',
    note: '先读人际学习和团体凝聚力，再读如何在此时此地工作。找一段成员互相评价的对话，标出评价、接收者的反应，以及双方有没有再核对。',
    url: 'https://books.google.com/books?id=82fbDwAAQBAJ',
  },
  lewin: {
    night: 1,
    name: '社会科学中的场论', original: 'Field Theory in Social Science: Selected Theoretical Papers',
    author: 'Kurt Lewin 著，Dorwin Cartwright 编', edition: '1951',
    note: '选读有关团体动力的论文，留意勒温如何界定相互依赖。找同一个人在不同场合的两次发言，列出当时在场的人、共同任务和可选的行动。',
    url: 'https://ci.nii.ac.jp/ncid/BA22256260?l=en',
  },
  bion: {
    night: 7,
    name: '团体中的体验及其他论文', original: 'Experiences in Groups and Other Papers',
    author: 'W. R. Bion', edition: '1961',
    note: '先读团体记录，再回看比昂对团体动力的讨论。记下团体把希望寄托给谁，以及什么时候又有人愿意自己提出办法。',
    url: 'https://books.google.com/books/about/Experiences_in_Groups.html?id=G1lemAEACAAJ',
  },
  foulkes: {
    night: 3,
    name: '团体分析心理治疗：方法与原理', original: 'Group-Analytic Psychotherapy: Method and Principles',
    author: 'S. H. Foulkes', edition: '1975',
    note: '从自由浮动的讨论读起，跟踪一个词如何被几个人接住、改写、传回。再看说话人是否从他人的反应中认出自己的某个侧面。',
    url: 'https://books.google.com/books/about/Group_analytic_Psychotherapy_Method_and.html?id=DC9sAAAAMAAJ',
  },
  existential: {
    night: 12,
    name: '存在主义心理治疗', original: 'Existential Psychotherapy',
    author: 'Irvin D. Yalom', edition: '1980',
    note: '可先读自由与孤独两部分，再带着死亡和无意义感的问题重读结束场景。分别记下哪些事能由他人陪伴，哪些选择仍需自己承担。',
    url: 'https://www.hachettebookgroup.com/titles/irvin-d-yalom/existential-psychotherapy/9780465021475/',
  },
}
export const papers = {
  formation: {
    name: '小团体发展序列', author: 'B. W. Tuckman · 1965',
    note: '原始综述提出四个阶段，分别考察人际关系和任务活动。',
    url: 'https://pubmed.ncbi.nlm.nih.gov/14314073/',
  },
  ending: {
    name: '再论小团体发展阶段', author: 'B. W. Tuckman、M. A. C. Jensen · 1977',
    note: '补入结束阶段，并指出直接检验整个序列的研究有限。',
    url: 'https://journals.sagepub.com/doi/abs/10.1177/105960117700200404',
  },
  matrix: {
    name: '团体分析中的矩阵', author: 'Group Analytic Society International',
    note: '从成员共有的沟通网络理解团体矩阵及其变化。',
    url: 'https://groupanalyticsociety.co.uk/contexts/issue-84/ga-concepts-and-methods/the-group-analytic-group-matrix-concept/',
  },
  mirror: {
    name: '镜映与镜像反应', author: 'Group Analytic Society International',
    note: '回顾福克斯及后续团体分析者如何理解人在他人身上看见自己。',
    url: 'https://groupanalyticsociety.co.uk/contexts/issue-93/ga-concepts-and-methods/introduction/',
  },
  cohesion: {
    name: '团体治疗中的凝聚力', author: 'G. M. Burlingame 等 · 2018',
    note: '汇总 55 项研究，凝聚力与治疗结果呈正相关（r = 0.26），各研究的结果差异较大。相关性不能证明因果。',
    url: 'https://pubmed.ncbi.nlm.nih.gov/30335452/',
  },
  practice: {
    name: '团体心理治疗实践指南', author: '美国团体心理治疗协会（AGPA）',
    note: '参阅团体过程、边界、关系破裂与修复、结束等部分。临床工作的适用条件和训练要求也见指南。',
    url: 'https://agpa.org/guidelines-ethics/practice-guidelines-for-group-psychotherapy-2/',
  },
  repair: {
    name: '团体心理治疗中的破裂与修复', author: 'Cheri L. Marmarosh · 2021',
    note: '讨论带领者、成员和整体氛围在关系受损及重新合作中的作用。',
    url: 'https://pubmed.ncbi.nlm.nih.gov/38449189/',
  },
}
export const sources = {...books, ...papers}
export type Reference = keyof typeof sources
