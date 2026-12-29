/* Two Macs, one movie. The second window is painted from the first one's video,
   so they always show the same picture. */
{
  const demo = document.getElementById('demo'), note = document.getElementById('note')
  const video = demo.querySelector('video'), canvas = demo.querySelector('canvas'), pen = canvas.getContext('2d')
  const macs = [...demo.querySelectorAll('.mac')]
  const LENGTH = 464.1
  const CHAPTERS = [0, 26, 84, 165, 224, 356, 417].map((start, i) => [start, TEXT.js_chapters[i]])
  const names = macs.map(m => m.closest('figure').querySelector('figcaption').textContent)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const sound = macs.map(() => ({ level: .6, muted: true })) // each Mac keeps its own volume
  let at = 387.5, next = null, mine = false, wanted = false, shown = true, showLeft = false

  const clock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0')
  const each = (selector, change) => demo.querySelectorAll(selector).forEach(change)
  const show = () => {
    demo.style.setProperty('--at', at / LENGTH * 100 + '%')
    each('.time', t => { t.textContent = clock(at) })
    each('.length', t => { t.textContent = showLeft ? '−' + clock(LENGTH - at) : clock(LENGTH) })
    each('.seek', s => { s.value = at; s.setAttribute('aria-valuetext', TEXT.js_time_of.replace('[time]', clock(at)).replace('[length]', clock(LENGTH))) })
  }
  const paint = () => {
    if (video.readyState > 1) { pen.drawImage(video, 0, 0, canvas.width, canvas.height); demo.classList.add('is-loaded') }
    if (video.readyState && !video.seeking && next === null) at = video.currentTime
    show()
  }
  const loop = () => { paint(); if (!video.paused) requestAnimationFrame(loop) }
  const floating = () => document.pictureInPictureElement === video
  const apply = () => { if (wanted && (shown || floating())) video.play().catch(() => {}); else video.pause() }
  const set = on => {
    wanted = on
    demo.classList.toggle('is-playing', on)
    macs.forEach((m, i) => m.querySelector('.play').setAttribute('aria-label', (on ? TEXT.js_pause : TEXT.js_play) + ' (' + names[i] + ')'))
    apply()
  }
  // While one seek is loading, only the newest request waits behind it.
  const seek = to => {
    at = Math.min(Math.max(to, 0), LENGTH - .1)
    if (!video.readyState || video.seeking) next = at; else video.currentTime = at
    show()
  }
  const settle = () => {
    if (next !== null) { const to = next; next = null; video.currentTime = to }
    paint()
  }
  video.addEventListener('loadedmetadata', settle)
  video.addEventListener('seeked', settle)
  video.addEventListener('loadeddata', paint)
  video.addEventListener('play', loop)
  video.addEventListener('ended', () => set(false))
  // The floating window has its own play button, so follow whatever it did.
  const follow = () => {
    if (video.ended || video.paused !== wanted || !(shown || floating())) return
    set(!video.paused)
    say(wanted ? TEXT.js_you_play : TEXT.js_you_pause)
  }
  video.addEventListener('play', follow)
  video.addEventListener('pause', follow)
  video.addEventListener('leavepictureinpicture', apply)
  if (video.readyState) settle()

  const hear = () => {
    const level = Math.max(...sound.map(s => s.muted ? 0 : s.level))
    video.muted = !level; video.volume = level
    macs.forEach((mac, i) => {
      const s = sound[i], off = s.muted || !s.level
      mac.classList.toggle('is-muted', off)
      mac.querySelector('.volume').value = s.level
      mac.querySelector('.level').style.setProperty('--at', s.level * 100 + '%')
      mac.querySelector('.mute').setAttribute('aria-label', (off ? TEXT.js_unmute : TEXT.js_mute) + ' (' + names[i] + ')')
    })
  }
  hear()

  // The opening: you press play, Sam pauses, Sam plays. Any click takes over.
  const wait = ms => new Promise(r => setTimeout(r, ms))
  const press = async (mac, on) => {
    mac.classList.add('is-pointing'); await wait(1100)
    if (mine) return
    mac.classList.add('is-pressing'); set(on); await wait(180); mac.classList.remove('is-pressing')
  }
  const act = async () => {
    const [you, sam] = macs
    await wait(700); if (mine) return
    await press(you, true); await wait(1200); you.classList.remove('is-pointing')
    await wait(3200); if (mine) return
    await press(sam, false); await wait(2200); if (mine) return
    await press(sam, true); await wait(1200); sam.classList.remove('is-pointing')
  }

  const say = text => {
    mine = true
    macs.forEach(m => m.classList.remove('is-pointing'))
    note.setAttribute('role', 'status')
    note.textContent = text
  }

  macs.forEach((mac, i) => {
    const did = what => TEXT[(i ? 'js_sam_' : 'js_you_') + what], on = (selector, event, run) => mac.querySelector(selector).addEventListener(event, run)
    const toggle = () => { set(!wanted); say(did(wanted ? 'play' : 'pause')) }
    const skip = by => { seek(at + by); say(did(by < 0 ? 'back' : 'ahead')) }
    on('.film', 'click', toggle)
    on('.play', 'click', toggle)
    on('.back', 'click', () => skip(-10))
    on('.ahead', 'click', () => skip(10))
    on('.seek', 'input', e => { seek(+e.target.value); say(did('move')) })
    on('.seek', 'keydown', e => {
      const by = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10 }[e.key]
      if (by) { e.preventDefault(); skip(by) }
    })
    on('.length', 'click', () => { showLeft = !showLeft; show() })

    const volume = change => { Object.assign(sound[i], change); hear(); say(did('volume')) }
    on('.mute', 'click', () => volume(sound[i].muted || !sound[i].level ? { muted: false, level: sound[i].level || .6 } : { muted: true }))
    on('.volume', 'input', e => volume({ level: +e.target.value, muted: false }))

    on('.pip', 'click', async () => {
      try {
        if (floating()) { await document.exitPictureInPicture(); say(TEXT.js_pip_off) }
        else { await video.requestPictureInPicture(); say(TEXT.js_pip_on) }
      } catch { say(TEXT.js_pip_no) }
    })

    on('.full', 'click', () => {
      mine = true
      const figure = mac.closest('figure')
      if (document.fullscreenElement) document.exitFullscreen()
      else if (figure.requestFullscreen) figure.requestFullscreen().catch(() => {})
      else video.webkitEnterFullscreen?.() // iPhone can only fill the screen with a video
    })

    const more = mac.querySelector('details'), menu = mac.querySelector('.menu')
    CHAPTERS.forEach(([start, name]) => {
      const item = document.createElement('button'), time = document.createElement('span')
      item.type = 'button'; item.textContent = name; time.textContent = clock(start); item.append(time)
      item.addEventListener('click', () => { more.open = false; seek(start); say(did('chapter').replace('[chapter]', name)) })
      menu.append(item)
    })
    more.addEventListener('toggle', () => {
      const now = CHAPTERS.findLastIndex(([start]) => start <= at + .05);
      [...menu.children].forEach((item, n) => { if (n === now) item.setAttribute('aria-current', 'true'); else item.removeAttribute('aria-current') })
    })
    document.addEventListener('click', e => { if (!more.contains(e.target)) more.open = false })
    more.addEventListener('keydown', e => { if (e.key === 'Escape') { more.open = false; more.querySelector('summary').focus() } })
  })
  document.addEventListener('fullscreenchange', () => each('.full', b => {
    b.title = document.fullscreenElement ? TEXT.js_full_exit : TEXT.js_full
    b.setAttribute('aria-label', b.title)
  }))

  let started = still
  new IntersectionObserver(([e]) => {
    shown = e.isIntersecting; apply()
    if (shown && !started) { started = true; if (!mine) act() }
  }, { threshold: .25 }).observe(demo)
}
