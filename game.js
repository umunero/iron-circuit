import {
  choreography,
  signatures,
  instincts,
  canFinish,
  standDown,
  waitPose,
  WINDOW,
  LENGTH,
  CONTACT,
} from './finisher.js'
import { makeFeedback } from './feedback.js'
import { roster } from './roster.js'
let furry = location.hash === '#furry'
try {
  furry ||= localStorage.getItem('cast') === 'furry'
} catch {}
const picks = [0, 1],
  cameras = ['Ringside', 'Chase', 'Visor'],
  tapTimes = new Map()
let mode = 0
import { display } from './display.js'
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s))
const id = (s) => document.getElementById(s)
const slots = partKeys
const abbreviations=['Head','Chest','L Arm','R Arm','L Leg','R Leg']
const hud = $$('.team').map((el, i) => {
  el.innerHTML = `<div class="id"><span class="tag">${i ? 'P2' : 'P1'}</span><span class="name">${i ? 'Havoc' : 'Vector'}</span><span class="exposed" hidden>Core exposed</span><div class="wins"><i></i><i></i></div></div>
 <div class="meter shell"><label><svg viewBox="0 0 20 20"><path d="M10 1.5 18 4v5q0 6-8 9.5Q2 15 2 9V4Z"/><path d="M10 5v9"/></svg>Armor</label><div class="track" role="meter" aria-label="Armor"><b></b><i></i></div><span class="ap">100</span></div>
 <div class="meter core"><label><svg viewBox="0 0 20 20"><path d="m10 1 8 4.5v9L10 19l-8-4.5v-9z"/><circle fill="currentColor" cx="10" cy="10" r="3"/></svg>Core</label><div class="track" role="meter" aria-label="Core"><b></b><i></i></div><span class="pct"><span>100</span></span></div>
 <div class="under"><div class="power" title="Stamina"><svg viewBox="0 0 16 20"><path d="M8 0h7L9 8h6L2 20l4-9H0z"/></svg><div class="cell"><i></i></div></div>
 <div class="armor">${slots.map((k,j)=>`<span data-part="${k}" title="${partNames[k]}" role="meter" aria-label="${partNames[k]} health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><b>${abbreviations[j]}</b><em>100</em><i></i></span>`).join('')}</div></div>`
  return {
    feedback: makeFeedback(el),
    el,
    pct: el.querySelector('.pct span'),
    ap: el.querySelector('.ap'),
    exposed: el.querySelector('.exposed'),
    shell: el.querySelector('.shell .track'),
    core: el.querySelector('.core .track'),
    stamina: el.querySelector('.cell i'),
    armor: el.querySelectorAll('.armor em'),
    wins: el.querySelectorAll('.wins i'),
    call: el.querySelector('.call'),
  }
})
let duel = true,
  view = null,
  state = 'ready',
  fighters = [],
  clock = 60,
  round = 1
const labels = ['forward', 'left', 'back', 'right', 'guard', 'jab', 'cross', 'upper','lowKick','powerKick']
let aims = []
function controls() {
  $('footer').innerHTML = ['W A S D SPACE F G H T Y', '↑ ← ↓ → SHIFT J K L U O']
    .slice(0, duel ? 2 : 1)
    .map((str, i) => {
      const keys = str.split(' ')
      function key(n, name = '') {
        return `<button data-id="${i}" data-key="${labels[n]}" aria-label="Player ${i + 1} ${labels[n]}"><kbd>${keys[n]}</kbd>${name ? '<span>' + name + '</span>' : ''}</button>`
      }
      return `<div class="pad"><div class="idTag">P${i + 1}</div><div class="keys"><div class="moves">${key(0) + key(1) + key(2) + key(3)}<span class="movement">Move<small>2× Dash</small></span></div>${key(4, 'Hold Guard')}</div><hr><div class="keys">${key(5,'Jab')+key(6,'Cross')+key(7,'Upper')+key(8,'Low kick')+key(9,'Push kick')}</div></div>`
    })
    .join('')
    aims=$$('.pad').map(pad=>{
      const cross=pad.querySelector('[data-key="cross"]'),low=pad.querySelector('[data-key="lowKick"]')
      cross.title='Hold left or right to target that arm'
      low.title='Hold left or right to target that leg'
      return {cross,low}
    })
}
function aimLabels(i){
 const pad=aims[i]
 if (!pad) return
 const dir=+inputs[i].has('right')-inputs[i].has('left')
 const prefix=dir>0?'R ':'L '
 pad.cross.classList.toggle('aimed',!!dir)
 pad.low.classList.toggle('aimed',!!dir)
 setText(pad.cross.querySelector('span'),dir?prefix+'arm':'Cross')
 setText(pad.low.querySelector('span'),dir?prefix+'leg':'Low kick')
}
import { fighter, strikes, step, roundWinner, partKeys,partNames } from './combat.js'
import { herd, sound, toggle, unlock,updateAmbience } from './sound.js'
import { clamp, mix } from './metal.js'
let inputs = [new Set(), new Set()],
  sources = new Map(),
  elapsed = 0,
  stageTime = 0,
  freeze = 0,
  last = 0,
  paused = false,
  winner = -1,
  cinema = null
const $level = id('difficulty'),
  $pause = id('pause'),
  $start = id('start'),
  $actions = id('actions'),
  $announcement = id('announcement')
const primaryHTML = $start.innerHTML
function announce(main = '', small = '') {
  $announcement.hidden = !main
  $announcement.firstElementChild.textContent = main
  $announcement.lastElementChild.textContent = small
}
function accents(el, model) {
  const spec = roster[model]
  el.style.setProperty('--team', spec.color)
  el.style.setProperty('--start', spec.tone)
  el.style.setProperty('--edge', spec.accent)
}
function updateSelect() {
  const ready = state === 'ready'
  id('picker').hidden = !ready
  id('hud').hidden = ready
  document.body.classList.toggle('picking', ready)
  id('split').hidden = !duel || !mode || ready || fighters.some((f) => f.destroyed)
  id('reselect').hidden = state !== 'end'
  id('cameraName').textContent = cameras[mode]
  id('camera').title = 'Camera • ' + cameras[mode] + ' (V)'
  for (const [i, model] of picks.entries()) {
    const spec = roster[model]
    const card = id('pick' + i)
    const owner = i ? (duel ? 'P2' : 'CPU') : 'P1'
    const hatch = i && picks[0] === model ? ' • Silver' : ''
    card.querySelector('.choice').innerHTML =
      `<div class="unit-name"><b>${owner}</b><strong>${spec.name}</strong><i>${furry ? spec.animal + ' • ' : ''}${spec.role}${hatch}</i></div>
   <div class="stats">${['speed', 'power', 'armor'].map((k) => '<div><span>' + k + '</span><div class="scale">' + Array.from({ length: 5 }, (_, n) => '<i class="' + (n < spec[k] ? 'lit' : '') + '"></i>').join('') + '</div></div>').join('')}</div>`
    hud[i].el.querySelector('.name').textContent = spec.name
    for (const el of [card, hud[i].el, $$('.pad')[i]]) if (el) accents(el, model)
  }
}
function recast(on, quiet = false) {
  if (state !== 'ready') return
  furry = on
  view.cast(on)
  herd(on ? picks : null)
  // A #furry link opens that cast without replacing the player's saved choice.
  if (!quiet) {
    sound('tap')
    try {
      localStorage.setItem('cast', on ? 'furry' : 'robots')
    } catch {}
  }
  for (const b of $$('[data-cast]')) {
    const active = furry === (b.dataset.cast === 'furry')
    b.classList.toggle('on', active)
    b.setAttribute('aria-pressed', active)
  }
  id('arena').setAttribute('aria-label', on ? 'Furry combat ring' : 'Robot combat ring')
  updateSelect()
}
function choose(i, dir) {
  if (state !== 'ready') return
  picks[i] = (picks[i] + dir + roster.length) % roster.length
  fighters[i] = fighter(i, null, picks[i])
  updateSelect()
  const text = id('pick' + i).querySelector('.choice')
  text.animate?.(
    [
      { opacity: 0.3, transform: 'translateX(' + dir * 12 + 'px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 156 },
  )
  sound('tap')
}
function draw(dt) {
  const preview =
    state === 'ready' ? 1 : state === 'intro' && mode === 0 ? Math.max(0, 1 - stageTime / 0.72) : 0
  updateAmbience(fighters,dt,!paused&&!document.hidden&&['intro','fight','window','cinematic'].includes(state))
  view.render(fighters, elapsed, dt, mode, preview, cinema?.shot)
}
function switchCamera() {
  if (cinema) return
  mode = (mode + 1) % cameras.length
  updateSelect()
  if (paused) draw(0)
  sound('tap')
}
function modes() {
  const locked = state !== 'ready' && state !== 'end'
  for (const b of $$('[data-mode]')) {
    b.disabled = locked
    const on = duel === (b.dataset.mode === 'duel')
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', on)
  }
  id('sep').hidden = $('.level').hidden = duel
  $level.disabled = locked
  $('.level').classList.toggle('locked', locked)
  $('body').className = duel ? 'duel' : 'solo'
  $('#cpu .tag').textContent = duel ? 'P2' : 'CPU'
  $pause.disabled = !locked
  updateSelect()
}
function setText(e, v) {
  if (e.textContent !== String(v)) e.textContent = v
}
function meter(el, value) {
  if (el.getAttribute('aria-valuenow') === String(value)) return
  el.setAttribute('aria-valuenow', value)
  for (const layer of el.children) layer.style.transform = 'scaleX(' + value / 100 + ')'
}
function update() {
  if (state === 'window') {
    const remain = Math.max(0, WINDOW - stageTime)
    setText(id('remaining'), remain.toFixed(1) + 's')
    id('fuse').style.transform = 'scaleX(' + remain / WINDOW + ')'
  }
  if (cinema) {
    const impact = stageTime >= CONTACT
    id('special').classList.toggle('struck', impact)
    setText(id('beat'), impact ? (furry ? 'Down for the count' : 'Core offline') : fighters[winner].spec.name + '  /  Finisher')
  }
  setText(id('time'), Math.ceil(clock))
  id('time').classList.toggle('urgent', clock <= 10)
  setText(id('round'), 'ROUND ' + round)
  fighters.forEach((f, i) => {
    const h = hud[i]
    h.feedback(f, state === 'fight')
    setText(h.pct, f.hp)
    setText(h.ap, f.shell)
    meter(h.shell, f.shell)
    meter(h.core, f.hp)
    h.exposed.hidden = !!f.shell
    setText(h.exposed, f.hp ? 'Core exposed' : furry ? 'Down' : 'Offline')
    h.el.classList.toggle('open', !f.shell)
    h.el.classList.toggle('critical', f.hp <= 25)
    h.stamina.style.transform = 'scaleX(' + f.stamina / 100 + ')'
    h.stamina.style.background = f.stamina < 18 ? '#ff7f49' : ''
    h.wins.forEach((el, j) => el.classList.toggle('won', f.wins > j))
    h.armor.forEach((el, j) => {
      const val = Math.ceil(f.armor[slots[j]])
      const gauge=el.parentNode
      if(gauge.getAttribute('aria-valuenow')===String(val))return
      gauge.setAttribute('aria-valuenow',val)
      gauge.style.setProperty('--integrity',val/100)
      gauge.classList.toggle('failed',!val)
      if (val < Number(el.textContent) && state === 'fight' && el.animate)
        el.animate(
          [
            { color: '#ff543c', transform: 'scale(1.12)' },
            { color: '#fff4d0', transform: 'scale(1)' },
          ],
          { duration: 246 },
        )
      setText(el, val)
      el.parentNode.style.color = val <= 27 ? '#ff6048' : val <= 58 ? '#ffcc3c' : ''
    })
    setText(h.call, state === 'fight' && f.msgTime > 0 ? f.msg : '')
  })
}
function clear() {
  sources.clear()
  tapTimes.clear()
  inputs.forEach((x) => x.clear())
  aims.forEach((_,i)=>aimLabels(i))
  $$('.keys .down').forEach((el) => el.classList.remove('down'))
  fighters.forEach((f) => {
    f.pending = ''
    f.guardHeld = false
  })
}
function pause(on) {
  if (!['fight', 'intro', 'result', 'window', 'cinematic'].includes(state)) return
  clear()
  paused = on
  if(on)updateAmbience(fighters,0,false)
  id('overlay').hidden = !on
  $pause.title = on ? 'Resume (P)' : 'Pause (P)'
  $pause.setAttribute('aria-label', on ? 'Resume' : 'Pause')
  id('pausePath').setAttribute('d', on ? 'M7 5v14l11-7z' : 'M7 5v14m10-14v14')
  sound('tap')
}
function reset() {
  updateAmbience(fighters,0,false)
  if (paused) pause(false)
  closeFinish()
  state = 'ready'
  stageTime = 0
  freeze = 0
  clock = 60
  round = 1
  winner = -1
  fighters = picks.map((m, i) => fighter(i, null, m))
  clear()
  announce()
  view?.clear()
  $actions.hidden = false
  $start.innerHTML = primaryHTML
  $start.title = 'Start fight (Enter)'
  id('vs').hidden = false
  controls()
  modes()
  update()
  view?.resize(duel)
}
function start(next = false) {
  if (!view || paused || (!next && state !== 'ready' && state !== 'end')) return
  unlock()
  if (!next) {
    round = 1
    clear()
  } else round++
  closeFinish()
  fighters = fighters.map((f, i) => fighter(i, next ? f : null, picks[i]))
  view.clear()
  stageTime = 0
  freeze = 0
  clock = 60
  state = 'intro'
  winner = -1
  $actions.hidden = true
  id('vs').hidden = true
  announce('ROUND ' + round, round === 1 ? 'FIRST TO TWO' : 'NEW ARMOR  /  PARTS +25')
  modes()
  update()
  sound('tap')
}
const finishers = () => (furry ? instincts : signatures)
const specialEvents = { sound, impact: (...args) => view.impact(...args) }
function closeFinish() {
  cinema = null
  id('finisher').hidden = id('special').hidden = true
  document.body.classList.remove('cinematic', 'opportunity')
  id('camera').disabled = false
}
function knockout() {
  winner = canFinish(fighters)
  if (winner < 0) return finish()
  const a = fighters[winner],
    token = a.attack
  state = 'window'
  stageTime = 0
  freeze = Math.max(freeze, 0.105)
  clear()
  standDown(fighters)
  a.attack = token
  waitPose(fighters, winner, 0)
  announce()
  const cpu = !duel && winner === 1
  const card = id('finisher')
  card.hidden = false
  card.disabled = cpu
  card.blur()
  card.setAttribute(
    'aria-label',
    cpu
      ? 'CPU finisher'
      : 'Player ' + (winner + 1) + ' finisher. Press ' + (winner ? 'I' : 'R') + ' or tap here.',
  )
  accents(card, a.model)
  card.classList.toggle('automatic', cpu)
  document.body.classList.add('opportunity')
  setText(id('finishKey'), winner ? 'I' : 'R')
  setText(id('pilot'), (cpu ? 'CPU' : 'P' + (winner + 1)) + '  /  ' + a.spec.name)
  setText(id('finishName'), finishers()[a.model].name)
  sound('ready', winner)
}
function activate(who) {
  if (paused || state !== 'window' || winner !== who) return
  clear()
  freeze = 0
  stageTime = 0
  state = 'cinematic'
  cinema = choreography(fighters, winner, specialEvents, finishers())
  document.body.classList.remove('opportunity')
  document.body.classList.add('cinematic')
  id('finisher').hidden = true
  id('special').hidden = false
  id('camera').disabled = true
  accents(id('special'), fighters[winner].model)
  setText(id('moveName'), cinema.shot.spec.name)
  sound('charge', winner)
}
function finish() {
  const special = !!cinema
  closeFinish()
  standDown(fighters)
  state = 'result'
  if (special) id('split').hidden = true
  stageTime = 0
  const [a, b] = fighters
  winner = roundWinner(fighters)
  if (winner !== -1) fighters[winner].wins++
  const name = winner >= 0 ? fighters[winner].spec.name.toUpperCase() : ''
  announce(
    winner < 0 ? 'DRAW' : special && !furry ? 'SHUTDOWN' : a.hp * b.hp === 0 ? 'K.O.' : 'TIME',
    winner < 0 ? 'EVEN ROUND' : name + ' WINS THE ROUND',
  )
  sound(special ? 'victory' : 'bell', winner)
  sound('cheer')
  clear()
}
function result(dt) {
  for (const f of fighters) {
    f.win = winner === f.i ? clamp((stageTime - 0.31) * 1.42) : 0
    f.fall = f.destroyed ? 1 : f.hp === 0 ? clamp((stageTime - 0.096) * 1.76) ** 2 : 0
    for (const k of ['guard', 'recoil', 'shake', 'walk']) f[k] = Math.max(0, f[k] - dt * 3.3)
  }
  if (stageTime > 2.825) {
    if (winner < 0 || fighters[winner].wins < 2) {
      start(true)
      return
    }
    state = 'end'
    modes()
    $actions.hidden = false
    $start.innerHTML = primaryHTML.replace(/Start fight/i, 'Rematch')
    $start.title = 'Rematch (Enter)'
    const message = duel ? 'PLAYER ' + (winner + 1) + ' WINS' : winner === 0 ? 'VICTORY' : 'DEFEAT'
    announce(
      message,
      fighters[0].spec.name.toUpperCase() +
        '  ' +
        fighters[0].wins +
        '  —  ' +
        fighters[1].wins +
        '  ' +
        fighters[1].spec.name.toUpperCase(),
    )
  }
}
function sim(dt) {
  if (paused) return
  if (freeze > 0) {
    freeze = Math.max(0, freeze - dt)
    return
  }
  elapsed += dt
  stageTime += dt
  if (state === 'intro') {
    const t = clamp((stageTime - 0.31) / 0.84)
    for (const f of fighters) {
      f.x = (f.i ? 1 : -1) * mix(2.414, 1.712, t * t * (3 - 2 * t))
      f.walk = Math.sin(t * Math.PI) * 0.78
      f.stride = t * 6.29
    }
    if (stageTime > 1.2) {
      stageTime = 0
      state = 'fight'
      announce('FIGHT')
      sound('bell')
    }
  } else if (state === 'fight') {
    if (stageTime > 0.538 && !$announcement.hidden) announce()
    clock = Math.max(0, clock - dt)
    step(fighters, inputs, duel ? -1 : $level.selectedIndex, dt, {
      sound,
      impact: view.impact,
      armorBreak: view.armorBreak,
      freeze: (t) => (freeze = Math.max(freeze, t)),
    })
    if (fighters.some((f) => !f.hp)) knockout()
    else if (!clock) finish()
  } else if (state === 'window') {
    waitPose(fighters, winner, stageTime)
    if (!duel && winner === 1 && stageTime >= 1.05) activate(1)
    else if (stageTime >= WINDOW) finish()
  } else if (state === 'cinematic') {
    cinema.play(stageTime)
    if (stageTime >= LENGTH) finish()
  } else if (state === 'result') result(dt)
}
function frame(time) {
  if ((state === 'ready' || state === 'end') && time - last < 31) {
    requestAnimationFrame(frame)
    return
  }
  let dt = clamp((time - last) / 1000, 0, 0.075)
  last = time
  if (!paused && !document.hidden) {
    for (let left = dt; left > 0; left -= 1 / 100) sim(Math.min(0.01, left))
    if (state !== 'ready' && state !== 'end') update()
    draw(freeze > 0 ? 0 : dt)
  }
  requestAnimationFrame(frame)
}
function down(source, i, k) {
  if (state === 'ready' && (k === 'left' || k === 'right')) {
    choose(i, k === 'right' ? 1 : -1)
    return
  }
  if (paused || !['intro', 'fight'].includes(state) || sources.has(source)) return
  const f = fighters[i]
  if (['forward', 'back', 'left', 'right'].includes(k)) {
    const code = i + k,
      now = performance.now()
    if (now - (tapTimes.get(code) ?? -1000) < 258) {
      f.dashRequest = k
      tapTimes.delete(code)
    } else tapTimes.set(code, now)
  }
  inputs[i].add(k)
  aimLabels(i)
  sources.set(source, { i, k })
  if (strikes[k]) {
    f.pending = k
    f.buffer = 0.195
  }
  $(`button[data-id="${i}"][data-key="${k}"]`)?.classList.add('down')
}
function up(source) {
  const ref = sources.get(source)
  if (!ref) return
  sources.delete(source)
  const { i, k } = ref
  if (Array.from(sources.values()).some((r) => r.i === i && r.k === k)) return
  inputs[i].delete(k)
  aimLabels(i)
  $(`button[data-id="${i}"][data-key="${k}"]`)?.classList.remove('down')
}
function mute() {
  const off = toggle()
  sound('tap')
  const button = id('sound')
  id('soundPath').setAttribute('d', off ? 'M16 9l6 6m0-6-6 6' : 'M16 9q3 3 0 6M19 6q6 6 0 12')
  button.title = off ? 'Unmute sound (M)' : 'Mute sound (M)'
  button.setAttribute('aria-label', off ? 'Unmute sound' : 'Mute sound')
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    id('expand').hidden = true
  }
}
function bind() {
  const moves = [
    'KeyW KeyA KeyS KeyD Space KeyF KeyG KeyH KeyT KeyY',
    'ArrowUp ArrowLeft ArrowDown ArrowRight ShiftRight KeyJ KeyK KeyL KeyU KeyO',
  ].map((s) => s.split(' '))
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const k = e.code
    if (
      e.target.tagName === 'SELECT' &&
      !$level.disabled &&
      ['Enter', 'Space', 'ArrowDown', 'ArrowUp'].includes(k)
    )
      return
    if (k === 'KeyR' || k === 'KeyI') {
      e.preventDefault()
      if (!e.repeat) activate(duel && k === 'KeyI' ? 1 : 0)
      return
    }
    if (k === 'KeyC') {
      e.preventDefault()
      if (!e.repeat) recast(!furry)
      return
    }
    if (k === 'KeyV') {
      e.preventDefault()
      if (!e.repeat) switchCamera()
      return
    }
    if (state === 'ready' && ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(k)) {
      e.preventDefault()
      if (!e.repeat) choose(k.startsWith('Arrow') ? 1 : 0, k === 'KeyA' || k === 'ArrowLeft' ? -1 : 1)
      return
    }
    if (k === 'Enter' && e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible')) return
    if (['Enter', 'KeyM', 'KeyP', 'Escape'].includes(k)) {
      e.preventDefault()
      if (e.repeat) return
      if (k === 'KeyM') mute()
      else if (k === 'Enter') {
        if (paused) pause(false)
        else start()
      } else pause(!paused)
      return
    }
    for (let list = 0; list < 2; list++) {
      const at = moves[list].indexOf(k === 'ShiftLeft' ? 'ShiftRight' : k)
      if (at < 0) continue
      e.preventDefault()
      if (!e.repeat) down(k, duel ? list : 0, labels[at])
      break
    }
  })
  addEventListener('keyup', (e) => up(e.code))
  $('footer').addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('[data-key]')
    if (!btn || e.button !== 0) return
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    down(e.pointerId, +btn.dataset.id, btn.dataset.key)
  })
  for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'])
    addEventListener(evt, (e) => up(e.pointerId))
  for (const b of $$('[data-mode]'))
    b.onclick = () => {
      if (state === 'ready' || state === 'end') {
        duel = b.dataset.mode === 'duel'
        reset()
        b.blur()
        unlock()
        sound('tap')
      }
    }
  $level.onchange = () => {
    id('levelName').textContent = $level.value
    $('.level').dataset.level = $level.selectedIndex
    $level.blur()
  }
  for (const b of $$('[data-cast]'))
    b.onclick = () => {
      recast(b.dataset.cast === 'furry')
      b.blur()
    }
  id('expand').hidden = !document.fullscreenEnabled
  id('expand').onclick = fullscreen
  id('expand').title = 'Fullscreen'
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement
    id('expandPath').setAttribute(
      'd',
      on ? 'M9 4v5H4m11-5v5h5m-5 11v-5h5M9 20v-5H4' : 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    )
    id('expand').title = on ? 'Exit fullscreen' : 'Fullscreen'
  })
  id('camera').onclick = () => {
    switchCamera()
    id('camera').blur()
  }
  for (const b of $$('[data-cycle]'))
    b.onclick = () => {
      unlock()
      choose(+b.parentElement.dataset.player, Number(b.dataset.cycle))
      b.blur()
    }
  id('finisher').onclick = () => activate(winner)
  id('reselect').onclick = reset
  id('sound').onclick = mute
  $pause.onclick = () => pause(!paused)
  id('resume').onclick = () => pause(false)
  id('restart').onclick = reset
  $start.onclick = () => start()
  addEventListener('blur', () => {
    clear()
    if (!paused) pause(true)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !paused) pause(true)
  })
  addEventListener('contextmenu', (e) => {
    if (e.target.closest('footer,canvas')) e.preventDefault()
  })
}
async function init() {
  await Promise.all([id('backdrop').decode(), document.fonts.load('24px Title')])
  try {
    view = display(id('arena'), id('backdrop'))
  } catch (err) {
    id('noGL').hidden = false
    console.error(err)
    return
  }
  reset()
  recast(furry, true)
  bind()
  new ResizeObserver(() => {
    view.resize(duel)
    if (paused) draw(0)
  }).observe(id('arena'))
  requestAnimationFrame(frame)
}
init()
