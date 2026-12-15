"""Soan nhac danh boss va hieu ung am thanh cho Mystic Arsenal (tong hop hoan toan bang code).

Chay:  python3 tools/gen_music.py      (can: pip install numpy soundfile)
Ket qua: src/main/resources/assets/mysticarsenal/sounds/*.ogg
"""
import os

import numpy as np
import soundfile as sf


def write_ogg(path, data):
    """Ghi OGG Vorbis theo tung khuc nho (libsndfile bi loi khi ghi mot lan qua lon)."""
    data = np.ascontiguousarray(data, dtype=np.float32)
    with sf.SoundFile(path, 'w', samplerate=SR, channels=1, format='OGG', subtype='VORBIS') as f:
        for i in range(0, len(data), 4096):
            f.write(data[i:i + 4096])

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'main', 'resources', 'assets', 'mysticarsenal', 'sounds')
os.makedirs(os.path.join(OUT, 'music'), exist_ok=True)
rng = np.random.default_rng(7)


def hz(note):
    """note: so MIDI."""
    return 440.0 * 2 ** ((note - 69) / 12)


def env(n, a=0.005, d=0.1, s=0.6, r=0.05):
    t = np.arange(n) / SR
    e = np.ones(n) * s
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = max(1, min(na, n))
    e[:na] = np.linspace(0, 1, na)
    if na + nd < n:
        e[na:na + nd] = np.linspace(1, s, nd)
    if nr > 0 and nr < n:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def lowpass_fast(x, cutoff):
    # bo loc 1 cuc bang tich chap (nhanh hon vong lap)
    a = np.exp(-2 * np.pi * cutoff / SR)
    k = int(SR * 5 / cutoff) + 8
    h = (1 - a) * a ** np.arange(k)
    return np.convolve(x, h)[:len(x)]


def osc(kind, f, n, detune=0.0):
    t = np.arange(n) / SR
    ph = (f * (1 + detune)) * t
    if kind == 'sine':
        return np.sin(2 * np.pi * ph)
    if kind == 'saw':
        return 2 * (ph % 1) - 1
    if kind == 'square':
        return np.sign(np.sin(2 * np.pi * ph))
    if kind == 'tri':
        return 2 * np.abs(2 * (ph % 1) - 1) - 1
    raise ValueError(kind)


def kick(n=0.35):
    N = int(n * SR)
    t = np.arange(N) / SR
    f = 50 + 120 * np.exp(-t * 35)
    ph = np.cumsum(f) / SR
    return np.sin(2 * np.pi * ph) * np.exp(-t * 9) * 1.1


def snare(n=0.22):
    N = int(n * SR)
    t = np.arange(N) / SR
    noise = rng.uniform(-1, 1, N)
    body = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
    return (noise * np.exp(-t * 18) * 0.7 + body * 0.5)


def hat(n=0.06, amp=0.25):
    N = int(n * SR)
    t = np.arange(N) / SR
    noise = rng.uniform(-1, 1, N)
    noise = noise - lowpass_fast(noise, 6000)
    return noise * np.exp(-t * 60) * amp


def tom(f, n=0.3):
    N = int(n * SR)
    t = np.arange(N) / SR
    ph = np.cumsum(f * (1 + 0.6 * np.exp(-t * 20))) / SR
    return np.sin(2 * np.pi * ph) * np.exp(-t * 10)


def bell(f, n=1.2, amp=0.3):
    N = int(n * SR)
    t = np.arange(N) / SR
    x = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 3) + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 6)
    return x * np.exp(-t * 2.5) * amp


class Track:
    def __init__(self, bpm, bars):
        self.beat = 60 / bpm
        self.len = int(bars * 4 * self.beat * SR)
        self.buf = np.zeros(self.len + SR * 3)

    def at(self, beat):
        return int(beat * self.beat * SR)

    def add(self, sound, beat, gain=1.0):
        i = self.at(beat)
        n = min(len(sound), len(self.buf) - i)
        if n > 0:
            self.buf[i:i + n] += sound[:n] * gain

    def note(self, kind, midi, beat, dur, gain, a=0.005, d=0.08, s=0.6, r=0.05, cutoff=None, detune=0.0):
        n = int(dur * self.beat * SR)
        x = osc(kind, hz(midi), n)
        if detune:
            x = (x + osc(kind, hz(midi), n, detune) + osc(kind, hz(midi), n, -detune)) / 3
        if cutoff:
            x = lowpass_fast(x, cutoff)
        self.add(x * env(n, a, d, s, r), beat, gain)

    def finish(self, path, gain=0.9):
        # noi doan duoi vao dau de lap lien mach
        out = self.buf[:self.len].copy()
        tail = self.buf[self.len:]
        out[:len(tail)] += tail
        out = np.tanh(out / (np.max(np.abs(out)) + 1e-9) * 1.4) * gain
        write_ogg(path, out)
        print(path, round(len(out) / SR, 1), 's')


# ---------------------------------------------------------------- Hoa Vuong: nhanh, du doi (E Phrygian)
def fire():
    tr = Track(150, 32)
    roots = [40, 41, 43, 41]  # E F G F
    riff = [0, 0, 12, 0, 1, 0, 3, 1]
    for bar in range(32):
        b0 = bar * 4
        root = roots[(bar // 2) % 4]
        for i, off in enumerate(riff):
            tr.note('saw', root + off, b0 + i * 0.5, 0.45, 0.32, cutoff=900, s=0.7)
        # hop am "power chord" moi nhip 1
        for iv in (0, 7, 12):
            tr.note('saw', root + 24 + iv, b0, 3.9, 0.09, a=0.02, s=0.5, r=0.3, cutoff=2500, detune=0.004)
        # trong
        for k in range(4):
            tr.add(kick(), b0 + k, 0.9)
            if bar >= 16:
                tr.add(kick(), b0 + k + 0.5, 0.6)
        tr.add(snare(), b0 + 1, 0.55)
        tr.add(snare(), b0 + 3, 0.55)
        for h in range(8):
            tr.add(hat(), b0 + h * 0.5, 0.7)
        # giai dieu lead tu o nhip 8
        if bar >= 8:
            mel = [16, 17, 19, 17, 16, 14, 13, 12] if bar % 2 == 0 else [19, 20, 19, 17, 16, 17, 16, 13]
            for i, m in enumerate(mel):
                tr.note('square', root + 24 + m - 12, b0 + i * 0.5, 0.45, 0.08, s=0.5, cutoff=3500)
    tr.finish(os.path.join(OUT, 'music', 'boss_fire.ogg'))


# ---------------------------------------------------------------- Bang Hau: lanh, huyen ao (D minor)
def frost():
    tr = Track(120, 32)
    chords = [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]]  # Dm Bb F C
    for bar in range(32):
        b0 = bar * 4
        ch = chords[(bar // 2) % 4]
        for n in ch:
            tr.note('saw', n + 12, b0, 4.0, 0.06, a=0.4, s=0.7, r=0.6, cutoff=1400, detune=0.006)
        tr.note('tri', ch[0] - 12, b0, 1.9, 0.35, s=0.8, r=0.2)
        tr.note('tri', ch[0] - 12, b0 + 2, 1.9, 0.35, s=0.8, r=0.2)
        arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2] + 12, ch[1] + 12, ch[2], ch[1]]
        for i, n in enumerate(arp):
            tr.add(bell(hz(n + 12), 0.9, 0.18), b0 + i * 0.5)
        tr.add(kick(), b0, 0.8)
        tr.add(kick(), b0 + 2.5, 0.5)
        tr.add(snare(), b0 + 2, 0.45)
        if bar >= 8:
            for h in range(16):
                tr.add(hat(0.04, 0.15), b0 + h * 0.25, 0.8)
        if bar >= 16 and bar % 2 == 0:
            mel = [62, 65, 69, 67, 65, 64, 62, 60]
            for i, m in enumerate(mel):
                tr.note('sine', m + 12, b0 + i, 0.95, 0.12, a=0.05, s=0.7, r=0.2)
    tr.finish(os.path.join(OUT, 'music', 'boss_frost.ogg'))


# ---------------------------------------------------------------- Moc Than: trong tribal, sao (A dorian)
def nature():
    tr = Track(132, 32)
    roots = [45, 50, 45, 43]  # A D A G
    for bar in range(32):
        b0 = bar * 4
        root = roots[(bar // 2) % 4]
        # trong tribal
        pattern = [(0, 110), (0.75, 150), (1.5, 110), (2, 90), (2.5, 150), (3, 110), (3.5, 150), (3.75, 180)]
        for beat, f in pattern:
            tr.add(tom(f), b0 + beat, 0.55)
        tr.add(kick(), b0, 0.7)
        tr.add(kick(), b0 + 2, 0.6)
        for h in range(16):
            tr.add(hat(0.05, 0.12 + 0.08 * (h % 2)), b0 + h * 0.25, 0.8)
        # bass gay day
        for i, off in enumerate([0, 0, 7, 0, 10, 0, 7, 5]):
            tr.note('tri', root - 12 + off, b0 + i * 0.5, 0.35, 0.4, s=0.3, d=0.15)
        # sao go (sine + vibrato nhe)
        if bar >= 4:
            scale = [0, 2, 3, 5, 7, 9, 10, 12]
            mel = [7, 5, 3, 2, 3, 5, 7, 9] if bar % 4 < 2 else [12, 10, 9, 7, 5, 7, 5, 3]
            for i, m in enumerate(mel[:8:2]):
                n = int(1 * tr.beat * SR)
                t = np.arange(n) / SR
                f = hz(57 + m + 12)
                x = np.sin(2 * np.pi * f * t + 0.004 * f * np.sin(2 * np.pi * 5.5 * t))
                x += 0.15 * rng.uniform(-1, 1, n) * np.exp(-t * 40)
                tr.add(x * env(n, 0.04, 0.1, 0.7, 0.15), b0 + i, 0.14)
            del scale
    tr.finish(os.path.join(OUT, 'music', 'boss_nature.ogg'))


def sfx():
    # Thuc tinh: hop am ruc ro di len + lap lanh
    n = int(2.4 * SR)
    out = np.zeros(n + SR)
    for i, m in enumerate([60, 64, 67, 72, 76, 79, 84]):
        b = bell(hz(m), 1.6, 0.4)
        s = int(i * 0.12 * SR)
        out[s:s + len(b)] += b
    t = np.arange(len(out)) / SR
    shimmer = rng.uniform(-1, 1, len(out))
    shimmer = (shimmer - lowpass_fast(shimmer, 7000)) * np.exp(-t * 2) * 0.08
    out = np.tanh((out + shimmer) * 0.9)[:n]
    out *= np.minimum(1, np.linspace(30, 0, n))
    write_ogg(os.path.join(OUT, 'awaken.ogg'), out)
    # Mo cong phong an: tieng am am + chuong
    n = int(3.0 * SR)
    t = np.arange(n) / SR
    rumble = lowpass_fast(rng.uniform(-1, 1, n), 120) * 6 * np.exp(-t * 1.2)
    drone = np.sin(2 * np.pi * 55 * t) * np.exp(-t * 0.9) * 0.5
    out = rumble + drone
    for i, m in enumerate([57, 64, 69]):
        b = bell(hz(m), 2.0, 0.35)
        s = int((0.3 + i * 0.25) * SR)
        out[s:s + len(b)] += b[:max(0, n - s)]
    out = np.tanh(out * 0.8)
    out *= np.minimum(1, np.linspace(20, 0, n))
    write_ogg(os.path.join(OUT, 'seal_open.ogg'), out)
    print('sfx ok')


if __name__ == '__main__':
    fire()
    frost()
    nature()
    sfx()
