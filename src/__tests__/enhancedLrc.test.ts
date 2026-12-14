import { describe, expect, it } from 'vitest';
import { TapAuthorRecorder, formatEnhancedLRC } from '../enhancedLrc';
import { parseEnhancedLRC } from '../lyricsProvider';
import { attachWordTimings } from '../wordTiming';

describe('enhancedLrc & TapAuthorRecorder', () => {
  it('records per-word tap timestamps and serializes valid Enhanced LRC', () => {
    const lines = attachWordTimings(
      [
        { time: 1000, text: 'Hello bright world' },
        { time: 4000, text: 'Second line' },
      ],
      8000
    );

    const recorder = new TapAuthorRecorder(lines);
    expect(recorder.tap(1150).wordText).toBe('Hello');
    expect(recorder.tap(1620).wordText).toBe('bright');
    expect(recorder.tap(2100).wordText).toBe('world');
    expect(recorder.tap(4100).wordText).toBe('Second');
    expect(recorder.tap(4550).done).toBe(true);

    const updated = recorder.buildTimedLines();
    expect(updated[0].time).toBe(1150);
    expect(updated[0].words[1].startTimeMs).toBe(1620);
    expect(updated[0].words[2].endTimeMs).toBe(4100);

    const serialized = formatEnhancedLRC(updated);
    expect(serialized).toContain('[00:01.15]<00:01.15>Hello <00:01.62>bright <00:02.10>world');
    expect(serialized).toContain('[00:04.10]<00:04.10>Second <00:04.55>line');

    const reparsed = parseEnhancedLRC(serialized, 8000);
    expect(reparsed[0].words[1].startTimeMs).toBe(1620);
    expect(reparsed[1].words[1].startTimeMs).toBe(4550);
  });
});
