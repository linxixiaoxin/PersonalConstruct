import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'

const themes = ['一个人如何改观', '多人如何决策', '把观察变成模型']
const materials: [number, string, string, string, string, string, string][] = [
  [
    0,
    '红楼梦 · 第四十五回',
    '黛玉眼里的宝钗',
    '把黛玉对宝钗的旧判断、旁人的称赞、亲自受到劝解这三件事分开。为什么这一次她愿意说出自己的难处？',
    '先写“黛玉看宝钗”，再单独找“宝钗看黛玉”的证据。一次交心不意味着两人同时改观。',
    '读本回',
    'https://zh.wikisource.org/zh-hans/%E7%B4%85%E6%A8%93%E5%A4%A2/%E7%AC%AC045%E5%9B%9E',
  ],
  [
    0,
    '傲慢与偏见 · 第 35–36 章',
    '同一封信，重读之后',
    '在伊丽莎白读信前停一下，分别写她对达西和威克姆的判断。再按她核对记忆的顺序，圈出每一次修正。',
    '把信里的主张和她自己能核实的经历分列。一个人改变看法，不等于新解释已全部得到证实。',
    '读英文原作',
    'https://www.gutenberg.org/files/1342/1342-h/1342-h.htm',
  ],
  [
    0,
    '奥赛罗 · 第三幕第三场',
    '暗示怎样变成确信',
    '从卡西奥离开开始，逐句分开奥赛罗亲眼见到的、伊阿古说的、奥赛罗自己补上的部分。',
    '标出每条消息经过谁、谁还没有听到。如果当事人此时进场，哪条误解最容易核对？',
    '读剧本',
    'https://www.folger.edu/explore/shakespeares-works/othello/read/3/3/',
  ],
  [
    0,
    '玩偶之家 · 第三幕',
    '信箱打开前后',
    '把海尔茂读两封信前后的说法并排放。事情的代价改变时，他怎样谈妻子、名誉和责任？',
    '为娜拉分开记下她原本期待的反应、实际听见的反应、之后作出的选择。',
    '读剧本',
    'https://www.gutenberg.org/files/2542/2542-h/2542-h.htm',
  ],
  [
    0,
    '长日将尽 · 石黑一雄',
    '当叙述者也有盲点',
    '挑一段史蒂文斯回忆肯顿小姐的场景，把他对职业责任的说明和他记得的细节分开。',
    '重写成只含动作的记录，再列两种解释。给回忆的时间和事件发生的时间各留一个位置。',
    '出版社介绍',
    'https://www.penguin.co.uk/books/416314/the-remains-of-the-day-by-kazuo-ishiguro/9781841593494',
  ],
  [
    1,
    '红楼梦 · 第五十六回',
    '大观园里的一场经营会议',
    '跟着探春、宝钗、平儿讨论园务。谁提出办法，谁懂日常运作，谁留意没有分到差事的人？',
    '画一张分配表。逐人记决定权、实际劳动、分到的收益和可能的不满。再试着去掉一项补偿，看看谁最可能反对。',
    '读本回',
    'https://zh.wikisource.org/zh-hans/%E7%B4%85%E6%A8%93%E5%A4%A2/%E7%AC%AC056%E5%9B%9E',
  ],
  [
    1,
    '十二怒汉 · 1957 年电影',
    '一次反对如何让讨论继续',
    '先记第一次表决。每次有人改变立场，回看此前是谁提出了什么问题。不要替沉默的陪审员投票。',
    '同时写下公开票向和可能的私人判断。用新证据、怕孤立、想早点结束三种解释去找反例。',
    '影片介绍',
    'https://www.criterion.com/films/27871-12-angry-men',
  ],
  [
    1,
    '组织文化与领导力 · 沙因父子',
    '谁有权定义“好决定”',
    '找一场大家都赞成创新、却没有人愿意承担延期风险的会议。对照公开价值、可见做法和默认的前提。',
    '记录上一次项目延期的后果。换一个主持人后还会发生同样的沉默吗？',
    '第 5 版目录',
    'https://www.wiley.com/en-sg/Organizational%2BCulture%2Band%2BLeadership%2C%2B5th%2BEdition-p-9781119212058',
  ],
  [
    1,
    '团队中的心理安全 · 艾米·埃德蒙森',
    '谁敢第一个说有问题',
    '记录一次承认错误之后，主管和同事各自的第一句回应。下一次谁更早报告风险？',
    '分开标记提出异议的机会和实际发言。一次沉默也可能源于缺少信息或时间。',
    '哈佛商学院论文',
    'https://www.hbs.edu/ris/Publication%20Files/02-062_0b5726a8-443d-4629-9e75-736679b870fc.pdf',
  ],
  [
    2,
    '日常生活中的自我呈现 · 戈夫曼',
    '同一个人，换了听众',
    '选择一个人分别面对同级、上司和客户的三个片段。哪些话保留了，哪些话换了说法？',
    '把当时的听众写进场景。改口可以是角色要求、礼貌或担心代价，先别判定谁在装。',
    '出版社介绍',
    'https://www.penguinrandomhouse.com/books/61106/the-presentation-of-self-in-everyday-life-by-erving-goffman/9780385094023/',
  ],
  [
    2,
    '困难对话 · Difficult Conversations',
    '把意图和影响拆开',
    '用斯通、帕顿、希恩的框架重读一次争执。双方各自认为发生了什么，有什么感受，又有哪些自我评价受到威胁？',
    '先让双方各写影响，再标明哪些意图经过本人确认。试写一句能让对方纠正你的问题。',
    '出版社介绍',
    'https://www.penguinrandomhouse.com/books/722989/difficult-conversations-by-douglas-stone-bruce-patton-and-sheila-heen-foreword-by-roger-fisher/',
  ],
  [
    2,
    'Generative Agents · Park 等，2023',
    '让角色只记得自己经历过的事',
    '追踪一次邀请怎样在模拟人物之间传递，分开记录经历、回想、反思和计划。',
    '换一个未听过消息的人加入。如果他也无缘无故知道了消息，就要检查信息来源。行为看似可信，仍需另行验证。',
    '研究论文',
    'https://arxiv.org/abs/2304.03442',
  ],
]
export function ReadingRoom() {
  const [theme, choose] = useState(0)
  return (
    <div className="pm-library">
      <div className="pm-bookintro">
        <div>
          <div className="pm-label">从文学走向真实会议</div>
          <h2>读到一个转折，先停在上一句</h2>
          <p>
            经典文学尤其适合练习换位。作者会让读者提前知道一封信、一个秘密或一段回忆。试着遮住这些信息，看看当时在场的每个人究竟能知道多少。
          </p>
        </div>
        <div className="pm-check">
          <b>和伙伴各选一个人</b>
          <p>
            各自写下“我看到了什么、我以为你想要什么、我准备怎样回应”。交换记录，再读下一页。保留猜错的地方，问哪条新证据改变了判断。
          </p>
        </div>
      </div>
      <nav aria-label="选材方向">
        {themes.map((t, i) => (
          <button key={t} aria-pressed={i === theme} onClick={() => choose(i)}>
            {t}
          </button>
        ))}
      </nav>
      <div className="pm-books">
        {materials
          .filter((x) => x[0] === theme)
          .map(([, name, title, scene, task, source, url], i) => (
            <article key={name}>
              <div className="pm-label">
                0{i + 1}　{name}
              </div>
              <h3>{title}</h3>
              <p>{scene}</p>
              <p>
                <b>动手记　</b>
                {task}
              </p>
              <a href={url} target="_blank" rel="noopener noreferrer">
                {source} <ArrowUpRight size={14} />
              </a>
            </article>
          ))}
      </div>
      <div className="pm-field">
        <h3>下次带到线下团体或高管会</h3>
        <p>
          先征得同意，遵守团体的保密约定。可以只记录自己的体验，用化名、删掉可识别细节。文学人物的心理描写可以由叙述者给出，真人内心需要向本人核对。
        </p>
        <div className="pm-map">
          <div>
            <b>现场记录</b>
            <p>财务负责人问“谁承担超支”，产品负责人停了几秒，主持人替他回答。</p>
          </div>
          <div>
            <b>两种解释</b>
            <p>他可能不敢反对主持人，也可能正在想缺少哪项成本数据。停顿本身无法区分。</p>
          </div>
          <div>
            <b>下一句</b>
            <p>“刚才我接过了话，你还想补充什么？”给他继续说或暂时不说的选择。</p>
          </div>
          <div>
            <b>再试一个场景</b>
            <p>
              保留相同的超支数字，只把主持人换成没有考核权的同级。两位玩家先写预测，再比较差异。
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
