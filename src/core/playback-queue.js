import { Queue, Mode } from './queue-controller.js';

export class PlaybackQueue {
  constructor() {
    this._groups = [];
    this._charQueue = new Queue();
    this._poseQueue = new Queue();
    this._characterMode = Mode.ORDER;
    this._poseMode = Mode.ORDER;
    this._activeGroup = null;
  }

  setLibrary(groups, characterMode, poseMode) {
    this._groups = groups;
    this._characterMode = characterMode;
    this._poseMode = poseMode;
    this._charQueue.setVideos(groups);
    this._charQueue.setMode(characterMode);
    this._activate(this._charQueue.current());
  }

  _activate(group) {
    this._activeGroup = group;
    if (group) {
      this._poseQueue.setVideos(group.videos);
      this._poseQueue.setMode(this._poseMode);
    }
  }

  setCharacterMode(mode) { this._characterMode = mode; this._charQueue.setMode(mode); }
  setPoseMode(mode) { this._poseMode = mode; this._poseQueue.setMode(mode); }
  get characterMode() { return this._characterMode; }
  get poseMode() { return this._poseMode; }
  activeGroup() { return this._activeGroup; }

  current() {
    if (!this._activeGroup) return null;
    return { group: this._activeGroup, video: this._poseQueue.current() };
  }

  next() {
    if (!this._activeGroup) return null;
    if (this._poseMode === Mode.LOOP) return this.current();
    if (this._poseQueue.isLast()) this._advanceCharacter();
    else this._poseQueue.next();
    return this.current();
  }

  _advanceCharacter() {
    if (this._characterMode === Mode.LOOP) {
      this._activate(this._activeGroup); // restart same character's poses
      return;
    }
    this._activate(this._charQueue.next());
  }

  prev() {
    if (!this._activeGroup) return null;
    if (this._poseMode === Mode.ORDER && !this._poseQueue.isFirst()) {
      this._poseQueue.prev();
    } else {
      this._activate(this._charQueue.prev());
    }
    return this.current();
  }

  peek() {
    if (!this._activeGroup) return null;
    if (this._poseMode === Mode.LOOP) return this.current();
    if (this._poseQueue.isLast()) {
      const nextGroup = this._characterMode === Mode.LOOP ? this._activeGroup : this._charQueue.peek();
      return nextGroup ? { group: nextGroup, video: nextGroup.videos[0] } : null;
    }
    return { group: this._activeGroup, video: this._poseQueue.peek() };
  }

  jumpToCharacter(groupId) {
    const idx = this._groups.findIndex((g) => g.id === groupId);
    if (idx < 0) return;
    this._charQueue.jumpTo(groupId);
    this._activate(this._groups[idx]);
  }

  jumpToPose(videoId) {
    for (const g of this._groups) {
      if (g.videos.some((v) => v.id === videoId)) {
        if (this._activeGroup?.id !== g.id) this.jumpToCharacter(g.id);
        this._poseQueue.jumpTo(videoId);
        return;
      }
    }
  }
}
