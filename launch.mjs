import { spawn } from 'node:child_process'
import server from './server.mjs'

const url = 'http://127.0.0.1:4173/'
function openPage() {
  console.log('忘忧十二夜    ' + url)
  if (process.platform === 'win32') {
    const child = spawn('explorer.exe', [url], { stdio: 'ignore', windowsHide: true })
    child.on('error', () => console.log('请从浏览器访问上面的地址。'))
    child.unref()
  }
}
server.on('error', async (err) => {
  if (err.code === 'EADDRINUSE') {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) })
      if ((await response.text()).includes('<title>忘忧十二夜 · 团体观察室</title>')) {
        openPage()
        return
      }
    } catch {}
  }
  console.error('端口 4173 无法启动，请检查端口占用。', err.message)
  process.exitCode = 1
})
server.listen(4173, '127.0.0.1', () => {
  console.log('本机服务正在运行。关闭这个窗口或按 Ctrl+C 即可停止服务。')
  openPage()
})
