package com.qtools.originos

import org.junit.Test
import org.junit.Assert.*

class FrameTrackerTest {
    private val step = 16_666_667L
    private fun frames(from: Int, to: Int) = (from..to).map { 1_000_000_000L + it * step }
    @Test fun overlappingAndStale() {
        val t = FrameTracker()
        t.accept(frames(0, 30))
        assertNull(t.fps)
        t.accept(frames(0, 60) + listOf(0L, Long.MAX_VALUE, frames(60,60).first()))
        assertEquals(30L, t.frames)
        assertEquals(60.0, t.fps!!, 0.001)
        t.accept(frames(0,60))
        assertEquals(0.0, t.fps!!, 0.0)
        assertEquals(30L, t.frames)
        t.accept(frames(0, 61).mapIndexed { i, v -> if (i == 61) v + 500_000_000 else v })
        assertNull(t.fps)
        assertEquals(30L, t.intervals)
        // One unchanged-buffer poll and one long presentation gap.
        assertEquals(2L, t.idleSamples)
    }
    @Test fun missingOverlapAndLayerChange() {
        val t = FrameTracker()
        t.accept(frames(0,10))
        t.accept(frames(20,30))
        assertEquals(1, t.gaps)
        assertEquals(60.0, t.fps!!, 0.001)
        assertEquals(10L, t.frames)
        assertEquals(1,t.overlapLosses)
        t.accept(frames(20,40))
        assertEquals(20L,t.frames)
        t.resetLayer()
        t.accept(frames(0,5))
        assertNull(t.fps)
        assertEquals(2,t.gaps)
        assertEquals(1,t.layerChanges)
        assertEquals(20L,t.frames)
    }
    @Test fun olderLayerHistoryCannotBeCountedTwice() {
        val t = FrameTracker()
        t.accept(frames(0,10))
        t.accept(frames(0,40))
        t.resetLayer()
        t.accept(frames(0,15))
        t.accept(frames(0,35))
        assertEquals(30L,t.frames)
        assertNull(t.fps)
        t.accept(frames(30,45))
        assertNull(t.fps)
        t.accept(frames(30,55))
        assertEquals(40L,t.frames)
        assertEquals(40 * step / 1e6,t.observedMs,0.001)
    }
    @Test fun highRefreshRolloverRetainsKnownIntervals() {
        val t = FrameTracker()
        val step120 = 8_333_333L
        fun batch(first: Int, last: Int) = (first..last).map { 1_000_000_000L + it * step120 }
        t.accept(batch(0,62))
        t.accept(batch(70,132))
        assertEquals(62L,t.frames)
        assertEquals(1,t.overlapLosses)
        assertEquals(120.0,t.fps!!,0.001)
        t.accept(batch(100,162))
        assertEquals(92L,t.frames)
        assertEquals(120.0,t.average!!,0.001)
        t.accept(batch(200,200))
        assertNull(t.fps)
        assertEquals(92L,t.frames)
        assertEquals(2,t.overlapLosses)
    }
    @Test fun sustainedHighRefreshOverlappingBuffers() {
        val t = FrameTracker()
        val step144 = 6_944_444L
        fun batch(end: Int) = (maxOf(0,end-62)..end).map { 1_000_000_000L + it * step144 }
        t.accept(batch(62))
        for (end in 92..6062 step 30) t.accept(batch(end))
        assertEquals(6000L,t.frames)
        assertEquals(0,t.gaps)
        assertEquals(144.0,t.average!!,0.001)
        assertEquals(144.0,t.low!!,0.001)
        assertEquals(120,t.graph.size)
    }
    @Test fun idleGapIsExcludedAndVsyncMissesAreCounted() {
        val t = FrameTracker()
        val period = 8_333_333L
        val base = 1_000_000_000L
        val first = PresentationFrameList(period, listOf(base, base + period))
        t.accept(first)
        val next = PresentationFrameList(period, listOf(base, base + period, base + period * 5))
        t.accept(next)
        assertEquals(1L, t.stutters)
        // First presentation batch establishes the session baseline.
        // Only the newly observed interval in the overlapping batch is counted.
        assertEquals(1L, t.frames)
        val resumed = PresentationFrameList(period, listOf(base + period * 5, base + period * 6,
            base + 600_000_000L, base + 600_000_000L + period * 4))
        t.accept(resumed)
        assertEquals(1L, t.idleSamples)
        assertEquals(3L, t.frames)
        assertEquals(2L, t.stutters)
        assertTrue(t.fps!! > 0.0)
    }
    @Test fun lowAndAverage() {
        val t = FrameTracker()
        val times = mutableListOf(1_000_000_000L)
        repeat(100) { times.add(times.last() + if (it == 99) 50_000_000L else 10_000_000L) }
        t.accept(times.take(1))
        t.accept(times)
        assertEquals(20.0,t.low!!,0.001)
        assertEquals(100e9 / 1_040_000_000,t.average!!,0.001)
        assertEquals(100,t.graph.size)
    }
    @Test fun emptyInvalidAndHighRefresh() {
        val t = FrameTracker()
        t.accept(listOf(0L,Long.MAX_VALUE,-1L))
        assertNull(t.fps)
        val times = (0..72).map { 1_000_000_000L + it * 6_944_444L }
        t.accept(times.take(1))
        t.accept(times.reversed())
        assertEquals(144.0,t.fps!!,0.001)
        assertNull(t.low)
    }
}
