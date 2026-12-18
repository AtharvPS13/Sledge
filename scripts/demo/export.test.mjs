import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cuts } from './shots.mjs'

for (const [name, shots] of Object.entries(cuts)) {
  test(name + ' encoded picture and caption track', () => {
    const path = 'dist/demo/' + name
    const cues = readFileSync(path + '.srt', 'utf8').trim().split('\n\n')
    assert.equal(cues.length, shots.length * 2)
    // Compare a decoded sample from every cue with the matching source, including the burned-in text.
    const samples = execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', path + '.mp4',
      '-vf', 'scale=640:360,fps=1,scale=128:72', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: 2000000 })
    let end = 0
    const stamp = seconds => new Date(seconds * 1000).toISOString().slice(11, 19) + ',000'
    for (const [i, cue] of cues.entries()) {
      const [number, time, ...lines] = cue.split('\n')
      assert.equal(Number(number), i + 1)
      const [seconds, id,, caption] = shots[Math.floor(i / 2)]
      const length = i % 2 ? Math.ceil(seconds / 2) : Math.floor(seconds / 2)
      assert.equal(time, stamp(end) + ' --> ' + stamp(end + length))
      assert.ok(lines.length <= 2 && lines.every(line => line.length <= 42))
      assert.equal(lines.join(' '), caption.split('|')[i % 2])
      assert.ok(lines.join(' ').length <= length * 17)
      const source = execFileSync('ffmpeg', ['-v', 'error', '-i', path + '-' + id + '-' + (i % 2) + '.png',
        '-vf', 'scale=128:72', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'])
      const offset = (end + 1) * source.length
      const error = source.reduce((sum, pixel, j) => sum + Math.abs(pixel - samples[offset + j]), 0)
      assert.ok(error / source.length < 3, 'Unexpected picture in cue ' + number)
      end += length
    }
    assert.ok(end < 180)
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', path + '.mp4']))
    assert.equal(info.streams.length, 1)
    const { width, height, duration, codec_name, pix_fmt, nb_frames } = info.streams[0]
    assert.deepEqual([width, height, +duration, codec_name, pix_fmt, +nb_frames],
      [1920, 1080, end, 'h264', 'yuv420p', end * 24])
    assert.equal(samples.length, end * 128 * 72)
  })
}

// Sample the encoded film, including compression and downscaling. The panel ends at
// row 132 and the progress rule occupies rows 139–140 at 320 × 180.
function luminance(rgb, offset) {
  const linear = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  return 0.2126 * linear(rgb[offset] / 255) + 0.7152 * linear(rgb[offset + 1] / 255) +
    0.0722 * linear(rgb[offset + 2] / 255)
}

for (const name of Object.keys(cuts)) {
  test(name + ' phone captions stay legible and clear of the scene at 320 × 180', () => {
    const path = 'dist/demo/' + name
    const frames = execFileSync('ffmpeg', ['-v', 'error', '-i', path + '.mp4',
      '-vf', 'fps=1,scale=320:180,crop=320:38:0:142', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'],
      { maxBuffer: 7000000 })
    const bytes = 320 * 38 * 3
    const cues = readFileSync(path + '.srt', 'utf8').trim().split('\n\n')
    for (const cue of cues) {
      const [number, time, ...lines] = cue.split('\n')
      const [h, m, s] = time.slice(0, 8).split(':').map(Number)
      const start = (h * 3600 + m * 60 + s + 1) * bytes
      const frame = frames.subarray(start, start + bytes)
      assert.equal(frame.length, bytes)
      const background = luminance(frame, 0)
      // Count rows in each expected line box. Dots and descenders can be disjoint.
      const rows = lines.map(() => 0)
      for (let y = 0; y < 38; y++) {
        let ink = 0
        for (let x = 0; x < 320; x++) {
          const contrast = (luminance(frame, (y * 320 + x) * 3) + 0.05) / (background + 0.05)
          if (contrast < 4.5) continue
          assert.ok(x >= 5 && x < 315 && y >= 3 && y < 35, 'Caption edge in cue ' + number)
          ink++
        }
        if (ink >= 3) {
          if (lines.length === 1) assert.ok(y >= 10 && y < 27, 'Misplaced caption in cue ' + number)
          rows[lines.length === 2 && y >= 18 ? 1 : 0]++
        }
      }
      assert.ok(rows.every(count => count >= 6), 'Missing, small or faint line in cue ' + number)
    }
  })
}
