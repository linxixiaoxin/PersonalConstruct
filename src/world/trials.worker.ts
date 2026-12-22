import { experiment } from './trials'
self.onmessage = async ({ data: { start, config } }) => {
  try {
    const report = await experiment(
      start,
      config,
      (progress) => self.postMessage({ progress }),
      (sample, task, model) =>
        new Promise((resolve, reject) => {
          self.onmessage = ({ data }) => (data.error ? reject(data.error) : resolve(data.result))
          self.postMessage({ sample, task, model })
        }),
    )
    self.postMessage({ report })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
