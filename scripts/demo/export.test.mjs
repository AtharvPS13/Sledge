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
