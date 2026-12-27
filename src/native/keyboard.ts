import { Keyboard, KeyboardResize } from '@capacitor/keyboard'

// Makes room for the keyboard. The plugin's own way (shrinking the web view)
// doesn't last here, because the app's window sizes that view itself. So the
// page is told how tall the keyboard is and shortens itself (see index.css).

function makeRoom(height: number) {
  const page = document.documentElement
  page.style.setProperty('--keyboard', `${height}px`)
  page.classList.toggle('typing', height > 0)
  if (height) requestAnimationFrame(showField)
}

// Brings the field being typed in to the middle of whatever it scrolls in.
// (scrollIntoView would move the whole page too, up under the clock.)
function showField() {
  const field = document.activeElement
  let box = field?.parentElement
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
  if (!field || !box) return
  const [f, b] = [field.getBoundingClientRect(), box.getBoundingClientRect()]
  box.scrollBy({ top: f.top + f.height / 2 - (b.top + b.height / 2), behavior: 'smooth' })
}

export function watchKeyboard() {
  void Keyboard.setResizeMode({ mode: KeyboardResize.None })
  // Number pads have no return key, so give the keyboard a Done button.
  void Keyboard.setAccessoryBarVisible({ isVisible: true })
  void Keyboard.addListener('keyboardWillShow', ({ keyboardHeight }) => makeRoom(keyboardHeight))
  void Keyboard.addListener('keyboardWillHide', () => makeRoom(0))
}
