/**
 * Fill `buffer` with the newest samples. An analyser asked for fewer samples than its `fftSize` gives the oldest of them, which
 * here would be a third of a second late. So read them all into `all`, which must be that long, and keep the end.
 */
export function readNewest(analyser: Pick<AnalyserNode, 'getFloatTimeDomainData'>, all: Float32Array<ArrayBuffer>, buffer: Float32Array) {
  analyser.getFloatTimeDomainData(all)
  buffer.set(all.subarray(all.length - buffer.length))
}
