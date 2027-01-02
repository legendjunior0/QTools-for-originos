package com.qtools.originos

/** List-compatible presentation batch carrying SurfaceFlinger's active VSYNC period. */
internal class PresentationFrameList(
    val vsyncPeriodNs: Long,
    private val timestamps: List<Long>
) : AbstractList<Long>() {
    override val size: Int get() = timestamps.size
    override fun get(index: Int): Long = timestamps[index]
}

/** SurfaceFlinger latency rows: desired, actual-present, frame-ready. */
internal object PresentationParser {
    private const val INVALID_TIMESTAMP_FLOOR = Long.MAX_VALUE - 1_000L

    fun parse(raw: String): List<Long> {
        val lines = raw.lineSequence().iterator()
        val period = if (lines.hasNext()) {
            lines.next().trim().toLongOrNull()?.takeIf { it in 1_000_000L..100_000_000L } ?: 0L
        } else 0L

        val result = ArrayList<Long>(128)
        val seen = HashSet<Long>(256)
        for (line in raw.lineSequence().drop(1)) {
            val tokens = java.util.StringTokenizer(line.trim(), " \\t\\n\\r\\u000B\\u000C")
            if (tokens.countTokens() != 3) continue
            tokens.nextToken() // DesiredPresentTime is not the actual presentation timestamp.
            val actualNs = tokens.nextToken().toLongOrNull() ?: continue
            tokens.nextToken() // FrameReadyTime
            if (actualNs <= 0L || actualNs >= INVALID_TIMESTAMP_FLOOR) continue
            if (seen.add(actualNs)) result.add(actualNs)
        }
        result.sort()
        return PresentationFrameList(period, result)
    }
}
