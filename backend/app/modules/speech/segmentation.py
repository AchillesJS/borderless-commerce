"""Bounded RMS VAD with pre-roll, silence hangover and maximum-duration splitting."""

import array
import math
import sys
from collections import deque


class Segmenter:
    def __init__(self, threshold=0.012, silence_ms=600, maximum_ms=6000, minimum_ms=400):
        self.threshold, self.silence_ms = threshold, silence_ms
        self.maximum_ms, self.minimum_ms = maximum_ms, minimum_ms
        self.reset()

    def reset(self, onset=True):
        self.await_silence = onset
        self.pre = deque(maxlen=1)  # one 200 ms packet pre-roll
        self.frames = []
        self.start = self.end = self.speech_end = None
        self.voiced_ms = 0

    def push(self, pcm, start, end):
        values = array.array("h", pcm)
        if sys.byteorder != "little":
            values.byteswap()
        energy = math.sqrt(sum(value * value for value in values) / len(values)) / 32768
        voiced = energy >= self.threshold
        if self.await_silence:
            if voiced:
                return None
            self.await_silence = False
        if self.end is not None and start - self.end > 250:
            self.reset()  # explicit transport gap: never glue unrelated partial speech
            return self.push(pcm, start, end)
        if not self.frames:
            if not voiced:
                self.pre.append((pcm, start, end))
                return None
            self.frames = list(self.pre)
            self.start = self.frames[0][1] if self.frames else start
        self.frames.append((pcm, start, end))
        self.end = end
        if voiced:
            self.speech_end = end
            self.voiced_ms += end - start
        forced = end - self.start >= self.maximum_ms
        quiet = self.speech_end is not None and end - self.speech_end >= self.silence_ms
        if forced or quiet:
            result = None
            if self.voiced_ms >= self.minimum_ms:
                result = (b"".join(frame[0] for frame in self.frames), self.start, self.speech_end)
            # Keep 200 ms context only on forced splits to reduce cut-word loss.
            tail = self.frames[-1] if forced and voiced else None
            self.reset(onset=False)
            if tail:
                self.pre.append(tail)
            return result
        return None
