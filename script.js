/* "Send to my Mac": the share sheet where there is one, otherwise copy the link. */
document.querySelectorAll('[data-send]').forEach(function (button) {
  var url = document.body.dataset.page === 'join' ? location.href : new URL(document.querySelector('.brand').href).href
  var label = navigator.share ? button.textContent : TEXT.js_copy_link
  button.textContent = label
  button.addEventListener('click', function () {
    if (navigator.share) { navigator.share({ title: 'MovieNight', url: url }).catch(function () {}); return }
    navigator.clipboard.writeText(url).then(function () {
      button.textContent = TEXT.js_link_copied
      setTimeout(function () { button.textContent = label }, 1800)
    }, function () { button.textContent = url })
  })
})

/* The language menu: remember the choice and open the same page in it. */
document.querySelectorAll('[data-language]').forEach(function (menu) {
  menu.addEventListener('change', function () {
    try { localStorage.setItem('language', menu.value) } catch (e) {}
    var here = document.documentElement.lang, path = location.pathname.slice(BASE.length)
    if (here !== 'en') path = path.slice(here.length + 1)
    location.href = BASE + (menu.value === 'en' ? '' : '/' + menu.value.toLowerCase()) + path + location.search + location.hash
  })
})
