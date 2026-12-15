import { defense,partNames } from './combat.js'

// A held key, an active guard and a resolved impact are three distinct states.
const shield =
  '<svg viewBox="0 0 24 26"><path d="m12 2 9 3v7q0 7-9 12-9-5-9-12V5z"/><path d="m7.8 12.3 2.9 2.9 5.8-6"/></svg>'
const names=partNames
const labels = { stagger:'Off balance',guarding: 'Guarding', evading: 'Evading', recovering: 'Recovering', broken: 'Guard break' }
const icon =
  '<svg viewBox="0 0 24 26"><path d="m9 3-6 2v7q0 6 7 10l3-8-5-1 4-6zm6 0 6 2v7q0 6-7 10l3-10-5-1z"/></svg>'
function set(el, value) {
  if (el.textContent !== value) el.textContent = value
}
function punchIn(el) {
  if (!el.animate) return
  el.getAnimations().forEach((a) => a.cancel())
  el.animate(
    [
      { transform: 'scale(1.21) translateY(-.08em)', filter: 'brightness(1.7)' },
      { transform: 'scale(.975)', offset: 0.65 },
      { transform: 'none' },
    ],
    { duration: 235, easing: 'ease-out' },
  )
}
export function makeFeedback(team) {
  const feed = document.createElement('div')
  feed.className = 'feed'
  feed.innerHTML = `
 <div class="guardState" hidden>${shield}<strong></strong><i></i></div>
 <div class="outcome" hidden><b></b><small></small></div>
 <div class="burstNotice" hidden><strong>Armor burst</strong><small>Core exposed</small></div>
 <div class="breakNotice" hidden>${icon}<div><strong></strong><small></small></div></div>
 <div class="chain" hidden><strong></strong><div><b>HIT COMBO</b><small></small></div></div>
 <div class="call"></div>`
  team.append(feed)
  const status = feed.querySelector('.guardState'),
    impact = feed.querySelector('.outcome'),
    burst = feed.querySelector('.burstNotice'),
    crack = feed.querySelector('.breakNotice'),
    chain = feed.querySelector('.chain')
  let last,
    lastCrack,
    count = 0
  function update(f, active) {
    const d=active?(f.stagger>0?'stagger':defense(f)):'open'
    status.hidden = d === 'open'
    if (status.dataset.state !== d) {
      status.dataset.state = d
      set(status.querySelector('strong'), labels[d] || '')
    }
    if (d === 'broken') status.querySelector('i').style.transform = 'scaleX(' + f.stun / 0.786 + ')'
    const hit = active ? f.outcome : null
    impact.hidden = !hit
    if (hit && last !== hit) {
      impact.dataset.kind = hit.kind
      const tag =
        hit.kind === 'break'
          ? 'Block depleted'
          : hit.kind === 'block'
            ? 'Blocked'
            : hit.kind === 'dodge'
              ? 'Dodged'
              : (hit.part ? names[hit.part]+' hit':'Hit')
      set(impact.querySelector('b'), tag)
      const amount = (hit.damage ? '−' + hit.damage : '0') + (hit.layer === 'shell' ? ' Armor' : ' Core')
      set(
        impact.querySelector('small'),
        hit.kind === 'dodge'
          ? 'No damage'
          : hit.kind === 'hit'
            ? amount
            : hit.prevented + ' absorbed  /  ' + amount,
      )
      punchIn(impact)
    }
    last = hit
    const blast = active && f.shattered > 0
    if (blast && burst.hidden) punchIn(burst)
    burst.hidden = !blast
    const breach = active ? f.breach : null
    crack.hidden = !breach
    if (breach && lastCrack !== breach) {
      set(crack.querySelector('strong'), names[breach.part]+(breach.part==='head'||breach.part==='body'?' breach':' failure'))
      set(
        crack.querySelector('small'),
        { head:'More head damage', body:'Slower stamina recovery' }[breach.part] || (breach.part.endsWith('Arm')?'Weak punch & block':'Slower steps & kicks'),
      )
      punchIn(crack)
    }
    lastCrack = breach
    const n = active && f.lastHit > 0 && f.combo > 1 ? f.combo : 0
    chain.hidden = !n
    if (count !== n && n) {
      set(chain.querySelector('strong'), String(n))
      set(chain.querySelector('small'), f.chainDamage + ' damage')
      chain.classList.toggle('hot', n >= 4)
      punchIn(chain)
    }
    count = n
  }
  return update
}
