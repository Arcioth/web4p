import { describe, it, expect } from 'vitest';
import { Queue, Mode } from '../src/core/queue-controller.js';

const vids = (names) => names.map((n) => ({ id: n, name: n }));

describe('Queue', () => {
  it('ORDER advances sequentially and wraps', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c']));
    expect(q.current().name).toBe('a'); // sorted order
    expect(q.next().name).toBe('b');
    expect(q.next().name).toBe('c');
    expect(q.next().name).toBe('a'); // wraps
  });

  it('peek looks ahead without advancing', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b']));
    expect(q.peek().name).toBe('b');
    expect(q.current().name).toBe('a'); // unchanged
  });

  it('RANDOM never repeats a video before the group is exhausted', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c', 'd', 'e']));
    q.setMode(Mode.RANDOM);
    const cycle = new Set();
    for (let i = 0; i < 5; i++) cycle.add(q.next().name);
    expect(cycle.size).toBe(5); // all 5 distinct in one full cycle
  });

  it('RANDOM does not repeat the last video as the first of the next cycle', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c']));
    q.setMode(Mode.RANDOM);
    q.next().name; // first
    let last = q.next().name;
    last = q.next().name; // finish cycle of 3
    // last of cycle N should not equal first of cycle N+1
    const nextFirst = q.next().name;
    expect(nextFirst).not.toBe(last);
  });

  it('prev steps back in ORDER mode', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c']));
    q.next(); // b
    expect(q.current().name).toBe('b');
    expect(q.prev().name).toBe('a');
  });
});

describe('Queue end + jump helpers', () => {
  it('isLast/isFirst in ORDER', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c']));
    expect(q.isFirst()).toBe(true);
    expect(q.isLast()).toBe(false);
    q.next(); q.next(); // c
    expect(q.isLast()).toBe(true);
  });
  it('isLast in RANDOM true once the bag is drained', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c', 'd']));
    q.setMode(Mode.RANDOM);
    expect(q.isLast()).toBe(false);
    q.next(); q.next(); q.next(); q.next();
    expect(q.isLast()).toBe(true);
  });
  it('jumpTo sets the cursor', () => {
    const q = new Queue();
    q.setVideos(vids(['a', 'b', 'c']));
    q.jumpTo('c');
    expect(q.current().id).toBe('c');
  });
});
