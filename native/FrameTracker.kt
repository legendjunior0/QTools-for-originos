package com.qtools.originos

import kotlin.math.ceil
import java.util.ArrayDeque
import java.util.TreeMap

/** One tracker per session; accessed only by the sampler thread. */
internal class FrameTracker {
    private var previous: Long? = null
    private var watermark = 0L
    private val recent = ArrayDeque<Long>()
    private val counts = TreeMap<Long, Int>()
    private val recentLow = ArrayDeque<Pair<Long, Long>>()
    private val lowCounts = TreeMap<Long, Int>()
    private var vsyncPeriodNs = 0L
    var idleSamples = 0L
        private set
    var frames = 0L
        private set
    var intervals = 0L
        private set
    var stutters = 0L
        private set
    private var totalNs = 0.0
    var fps: Double? = null
        private set
    var minimum: Double? = null
        private set
    var maximum: Double? = null
        private set
    var gaps = 0
        private set
    var overlapLosses = 0
        private set
    var layerChanges = 0
        private set
    val observedMs: Double get() = totalNs / 1e6
    val average: Double? get() = if (intervals == 0L) null else intervals * 1e9 / totalNs
    private var cachedAt = -1L
    private var cachedLow: Double? = null
    val low: Double? get() {
        if (cachedAt == intervals) return cachedLow
        cachedAt = intervals
        cachedLow = computeLow()
        return cachedLow
    }
    private var low5At = -1L
    private var cachedLow5: Double? = null
    val low5: Double? get() {
        if (low5At != intervals) {
            low5At = intervals
            cachedLow5 = computeLow(.05)
        }
        return cachedLow5
    }

    private fun computeLow(fraction: Double = .01): Double? {
        if (recentLow.size < 100) return null
        val n = ceil(recentLow.size * fraction).toInt()
        var remaining = n
        var sum = 0.0
        for ((delta, count) in lowCounts.descendingMap()) {
            val used = minOf(remaining, count)
            sum += delta.toDouble() * used
            remaining -= used
            if (remaining == 0) break
        }
        return if (sum > 0.0) n * 1e9 / sum else null
    }

    private var graphAt = -1L
    private var cachedGraph: List<Double> = emptyList()
    val graph: List<Double> get() {
        if (graphAt == intervals) return cachedGraph
        graphAt = intervals
        cachedGraph = computeGraph()
        return cachedGraph
    }

    private fun computeGraph(): List<Double> {
        val result = ArrayList<Double>(minOf(recent.size, 120))
        val iterator = recent.descendingIterator()
        while (iterator.hasNext() && result.size < 120) result.add(iterator.next() / 1e6)
        result.reverse()
        return result
    }

    fun resetLayer() {
        if (previous != null) {
            gaps++
            layerChanges++
        }
        previous = null
        fps = null
        vsyncPeriodNs = 0L
    }

    fun accept(raw: List<Long>, onInterval: ((Long, Long) -> Unit)? = null) {
        if (raw is PresentationFrameList && raw.vsyncPeriodNs > 0L) {
            vsyncPeriodNs = raw.vsyncPeriodNs
        }

        // Defensively normalize untrusted or test-injected timestamp sequences.
        val invalidFloor = Long.MAX_VALUE - 1_000L
        var canonical = true
        var lastRaw = 0L
        for (time in raw) {
            if (time <= lastRaw || time >= invalidFloor) {
                canonical = false
                break
            }
            lastRaw = time
        }
        val times = if (canonical) raw else raw.asSequence()
            .filter { it > 0L && it < invalidFloor }
            .distinct()
            .sorted()
            .toList()

        if (times.isEmpty()) {
            fps = null
            return
        }
        val old = previous
        if (old == null) {
            if (times.last() >= watermark) {
                previous = times.last()
                watermark = times.last()
            }
            fps = null
            return
        }

        val match = times.binarySearch(old)
        val first = if (match >= 0) match + 1 else -match - 1
        if (first >= times.size) {
            // The overlapping buffer contains no new presentations. This is a
            // stale/unchanged sample, not evidence of an idle gap.
            fps = 0.0
            return
        }

        val lostOverlap = match < 0
        if (lostOverlap) {
            // Recover only intervals wholly inside the new buffer; never bridge the unknown gap.
            gaps++
            overlapLosses++
        }
        var last = if (lostOverlap) times[first] else old
        val begin = if (lostOverlap) first + 1 else first
        var validCount = 0L
        var durationNs = 0.0
        val idleThresholdNs = maxOf(250_000_000L, if (vsyncPeriodNs > 0L) vsyncPeriodNs * 10L else 250_000_000L)

        for (index in begin until times.size) {
            val time = times[index]
            val delta = time - last
            if (delta <= 0L) {
                last = time
                continue
            }

            // No buffer was presented during a long static/idle interval. Do not report it
            // as a single enormous frame time or feed it into low-FPS/stutter statistics.
            if (delta > idleThresholdNs) {
                idleSamples++
                last = time // Clean resume baseline.
                continue
            }

            if (vsyncPeriodNs > 0L && delta.toDouble() > vsyncPeriodNs * 1.5) {
                stutters++
            }
            onInterval?.invoke(last, time)
            durationNs += delta
            validCount++
            if (recent.size == 6000) {
                val removed = recent.removeFirst()
                val oldCount = counts.getValue(removed)
                if (oldCount == 1) counts.remove(removed) else counts[removed] = oldCount - 1
            }
            recent.addLast(delta)
            counts[delta] = (counts[delta] ?: 0) + 1
            recentLow.addLast(time to delta)
            lowCounts[delta] = (lowCounts[delta] ?: 0) + 1
            while (recentLow.isNotEmpty() && time - recentLow.peekFirst().first > 3_000_000_000L) {
                val removedDelta = recentLow.removeFirst().second
                val removedCount = lowCounts.getValue(removedDelta)
                if (removedCount == 1) lowCounts.remove(removedDelta) else lowCounts[removedDelta] = removedCount - 1
            }
            last = time
        }

        previous = times.last()
        watermark = times.last()
        if (validCount == 0L || durationNs <= 0.0) {
            fps = null
            return
        }
        frames += validCount
        intervals += validCount
        totalNs += durationNs
        record(validCount * 1e9 / durationNs)
    }

    private fun record(value: Double) {
        fps = value
        minimum = minimum?.let { minOf(it, value) } ?: value
        maximum = maximum?.let { maxOf(it, value) } ?: value
    }
}
