import type { Road } from './types'
export function noise() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.connect(ctx.destination)
  master.gain.value = 0
  const motor = ctx.createOscillator(),
    second = ctx.createOscillator()
  const rumble = ctx.createGain()
  rumble.gain.value = 0
  rumble.connect(master)
  for (const voice of [motor, second]) {
    voice.type = 'triangle'
    voice.connect(rumble)
    voice.start()
  }
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const ch = buffer.getChannelData(0)
  for (let n = 0; n < ch.length; n++) ch[n] = Math.random() * 2 - 1
  const wind = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    air = ctx.createGain()
  wind.buffer = buffer
  wind.loop = true
  wind.connect(filter)
  filter.connect(air)
  air.connect(master)
  filter.frequency.value = 440
  air.gain.value = 0
  wind.start()
  // Short envelopes avoid clicks. Shots use the same reusable noise buffer as the wind.
  function burst(frequency:number, level:number, seconds:number){
    const t=ctx.currentTime
    const shot=ctx.createBufferSource(),gain=ctx.createGain(),band=ctx.createBiquadFilter()
    shot.buffer=buffer
    band.type='lowpass'
    band.frequency.setValueAtTime(frequency,t)
    band.frequency.exponentialRampToValueAtTime(240,t+seconds)
    shot.connect(band).connect(gain).connect(master)
    gain.gain.setValueAtTime(level,t)
    gain.gain.exponentialRampToValueAtTime(.001,t+seconds)
    shot.start(t,.1,seconds+.02)
  }
  function tone(from:number,to:number,level:number,duration:number,delay=0){
    const t=ctx.currentTime+delay,voice=ctx.createOscillator(),gain=ctx.createGain()
    voice.type='triangle'
    voice.frequency.setValueAtTime(from,t)
    voice.frequency.exponentialRampToValueAtTime(to,t+duration)
    gain.gain.setValueAtTime(.001,t)
    gain.gain.linearRampToValueAtTime(level,t+.005)
    gain.gain.exponentialRampToValueAtTime(.001,t+duration)
    voice.connect(gain).connect(master)
    voice.start(t)
    voice.stop(t+duration+.02)
  }
  let previous:Road|undefined
  let heard=-1
  let enabled=false
  return {
    enable(on: boolean) {
      enabled = on
      if (on) { previous=undefined; void ctx.resume() }
      master.gain.setTargetAtTime(on ? 0.42 : 0, ctx.currentTime, 0.05)
    },
    update(paused: boolean, s: Road) {
      if (!enabled) return
      const v = Math.abs(s.car.velocity),
        time = ctx.currentTime
      motor.frequency.setTargetAtTime(42 + v * 3.4, time, 0.12)
      second.frequency.setTargetAtTime(63 + v * 5.2, time, 0.14)
      rumble.gain.setTargetAtTime(!paused && s.driving ? 0.08 + v * 0.003 : 0, time, 0.06)
      air.gain.setTargetAtTime(paused ? 0 : 0.1 + v * 0.012 + 0.65 * s.storm, time, 0.1)
      // Each timestamp is emitted once. Saves, character changes and pause do not replay sounds.
      if(previous!==s || s.time<heard) {
        previous=s
        heard=s.time
      }
      if(!paused){
        const recent=(key:string)=>{
          const at=s.local[key]
          return typeof at==='number'&&at>heard&&at<=s.time&&s.time-at<.9
        }
        if(recent('attackAt')&&Number(s.local.windup)>0){
          tone(480,600,.16,.11)
          tone(720,780,.13,.1,.09)
        }
        if(recent('firedAt')){
          burst(4200,.45,.17)
          tone(185,50,.38,.18)
        }
        if(recent('foeFiredAt')){
          burst(1300,.34,.24)
          tone(230,58,.2,.24)
        }
        if(recent('allyFiredAt'))burst(2400,.22,.14)
        if(recent('hitAt')){
          tone(1220,760,.22,.09,.045)
          if(s.local.hitFinal){
            tone(624,624,.19,.23,.12)
            tone(936,936,.16,.34,.21)
          }
        }
        if(recent('hurtAt'))tone(134,40,.5,.31,.04)
        if(recent('dodgeAt'))burst(1850,.2,.27)
        if(recent('deflectAt'))tone(460,800,.16,.14)
        if(recent('warningAt'))tone(230,195,.1,.11)
        heard=s.time
      }
    },
    close() {
      void ctx.close()
    },
  }
}
