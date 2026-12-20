export async function clickNav(p, name) {
  const b = (n) => p.getByRole('button', { name: n, exact: true }).first()
  if (!(await b(name).isVisible())) {
    if (['人物模型', '彼此眼中', '人物关系', '变化解读', '关系全网'].includes(name))
      await b('人物与关系').click()
    if (['团体动力', '双人试演', '共读投票', '观察训练', '选材与读法'].includes(name))
      await b('研读与练习').click()
  }
  await b(name).click()
}
