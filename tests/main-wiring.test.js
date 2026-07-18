import { describe, it, expect } from 'vitest';

// Integration smoke test: importing main.js exercises the ENTIRE module graph
// (a typo'd import name would throw here). jsdom has no showDirectoryPicker,
// so main.js must take the unsupported-browser path without error.
describe('main wiring', () => {
  it('imports the whole graph and gates on unsupported browsers', async () => {
    document.body.innerHTML = `
      <div id="library"></div>
      <div id="stage"><div id="video-stage"></div><div id="controls"></div></div>
      <div id="music-panel"></div>
      <div id="preset-bar"></div>
      <button id="open-folder-btn"></button>
      <div id="unsupported-banner" hidden></div>`;

    await import('../src/main.js');

    expect(document.getElementById('unsupported-banner').hidden).toBe(false);
    expect(document.getElementById('open-folder-btn').disabled).toBe(true);
  });
});
