// Bootstrap is wired in Task 12. For now, surface browser support.
const supported = 'showDirectoryPicker' in window;
const banner = document.getElementById('unsupported-banner');
if (!supported && banner) {
  banner.hidden = false;
  banner.textContent = 'This browser does not support folder access. Use Chromium desktop (Chrome/Edge/Opera).';
}
console.log('web4p loaded. FS Access API supported:', supported);
