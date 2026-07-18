import { describe, it, expect } from 'vitest';
import { PlaybackQueue } from '../src/core/playback-queue.js';
import { Mode } from '../src/core/queue-controller.js';

const G = (name, poses) => ({
  id: name, name, relPath: name, dirHandle: {}, logo: null,
  videos: poses.map((p) => ({ id: `${name}/${p}`, name: `${p}.mp4` })),
});

describe('PlaybackQueue', () => {
  it('plays the first pose of the first character', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a1', 'a2']), G('B', ['b1'])], Mode.ORDER, Mode.ORDER);
    expect(q.current().group.name).toBe('A');
    expect(q.current().video.name).toBe('a1.mp4');
  });

  it('Pose Order advances through poses then crosses to next character', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a1', 'a2']), G('B', ['b1', 'b2'])], Mode.ORDER, Mode.ORDER);
    expect(q.next().video.name).toBe('a2.mp4');
    expect(q.next().video.name).toBe('b1.mp4');
    expect(q.current().group.name).toBe('B');
  });

  it('Pose Loop repeats the same pose and never advances', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a1', 'a2'])], Mode.ORDER, Mode.LOOP);
    expect(q.next().video.name).toBe('a1.mp4');
    expect(q.next().video.name).toBe('a1.mp4');
    expect(q.current().video.name).toBe('a1.mp4');
  });

  it('Character Loop stays on the same character when poses exhaust', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a1', 'a2']), G('B', ['b1'])], Mode.LOOP, Mode.ORDER);
    q.next(); // a2
    q.next(); // poses exhausted -> Character Loop restarts A
    expect(q.current().group.name).toBe('A');
    expect(q.current().video.name).toBe('a1.mp4');
  });

  it('Character Random picks a different character across cycles (no immediate repeat)', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a1']), G('B', ['b1']), G('C', ['c1']), G('D', ['d1'])], Mode.RANDOM, Mode.ORDER);
    q.next(); q.next(); q.next(); // drain 3 character cycles
    const last = q.current().group.name;
    q.next();
    expect(q.current().group.name).not.toBe(last);
  });

  it('Pose Random never repeats a pose before the character is exhausted', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a', 'b', 'c', 'd', 'e'])], Mode.LOOP, Mode.RANDOM);
    const seen = new Set();
    for (let i = 0; i < 5; i++) seen.add(q.next().video.name);
    expect(seen.size).toBe(5);
  });

  it('peek is non-consuming', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a1', 'a2'])], Mode.ORDER, Mode.ORDER);
    expect(q.peek().video.name).toBe('a2.mp4');
    expect(q.current().video.name).toBe('a1.mp4');
  });

  it('jumpToPose switches within the active character', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a1', 'a2', 'a3'])], Mode.ORDER, Mode.ORDER);
    q.jumpToPose('A/a3');
    expect(q.current().video.name).toBe('a3.mp4');
  });

  it('jumpToCharacter switches the active character', () => {
    const q = new PlaybackQueue();
    q.setLibrary([G('A', ['a1']), G('B', ['b1'])], Mode.ORDER, Mode.ORDER);
    q.jumpToCharacter('B');
    expect(q.current().group.name).toBe('B');
  });
});
