#!/usr/bin/env python3
"""Render the anniversary film and its two short previews from its story art."""

import argparse
import math
import os
from pathlib import Path
import random
import shutil
import subprocess
import tempfile
import wave
from functools import lru_cache

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'public' / 'media'
SIZE = (864, 486)
FPS = 24
DURATION = 35
PLUM, CREAM, PINK, RED = '#431f36', '#fff7df', '#ffd5df', '#bd3b60'
OCHRE, LILAC, BLUE = '#ffe593', '#ead6ff', '#d9effd'
FFMPEG_FALLBACK = Path(r'C:\Program Files\FormatFactory\ffmpeg.exe')
FONT_DIRECTORY = Path(os.environ.get('WINDIR', r'C:\Windows')) / 'Fonts'


def clamp(value, low=0.0, high=1.0):
    return max(low, min(high, value))


def smooth(value):
    value = clamp(value)
    return value * value * (3 - 2 * value)


def bounce(value):
    value = clamp(value) - 1
    return 1 + 2.7 * value ** 3 + 1.7 * value ** 2


@lru_cache(maxsize=None)
def font(kind, size):
    files = {
        'serif': ('georgiab.ttf', 'DejaVuSerif-Bold.ttf'),
        'italic': ('georgiai.ttf', 'DejaVuSerif-Italic.ttf'),
        'sans': ('FRADMCN.TTF', 'DejaVuSans-Bold.ttf'),
        'small': ('framd.ttf', 'DejaVuSans.ttf'),
        'cartoon': ('FRAHV.TTF', 'DejaVuSans-Bold.ttf'),
    }
    windows_font, portable_font = files[kind]
    if (FONT_DIRECTORY / windows_font).exists():
        return ImageFont.truetype(str(FONT_DIRECTORY / windows_font), size)
    return ImageFont.truetype(portable_font, size)


def title(draw, center, line, face, fill=PLUM, edge=None, stroke=0):
    draw.text(center, line, font=face, anchor='mm', fill=fill, stroke_width=stroke, stroke_fill=edge)


def heart(draw, x, y, radius, fill):
    points = []
    for i in range(32):
        angle = i * math.tau / 32
        dx = math.sin(angle) ** 3
        dy = (13 * math.cos(angle) - 5 * math.cos(2 * angle) - 2 * math.cos(3 * angle) - math.cos(4 * angle)) / 16
        points.append((x + dx * radius, y - dy * radius))
    draw.polygon(points, fill=fill)


def sparkle(draw, x, y, radius, fill):
    draw.polygon(((x, y-radius), (x+radius*.25, y-radius*.22), (x+radius*.72, y),
                  (x+radius*.25, y+radius*.22), (x, y+radius), (x-radius*.25, y+radius*.22),
                  (x-radius*.72, y), (x-radius*.25, y-radius*.22)), fill=fill)


def flower(draw, x, y, radius, fill):
    for i in range(5):
        theta = i * math.tau / 5
        px, py = x + math.cos(theta)*radius*.65, y + math.sin(theta)*radius*.65
        r = radius*.49
        draw.ellipse((px-r, py-r, px+r, py+r), fill=fill)
    r = radius*.34
    draw.ellipse((x-r, y-r, x+r, y+r), fill=OCHRE)


def place(frame, layer, center, angle=0, scale=1.0, opacity=1.0):
    if opacity <= 0 or scale <= 0:
        return
    if abs(scale - 1) > .003:
        layer = layer.resize((max(1, round(layer.width * scale)), max(1, round(layer.height * scale))), Image.Resampling.BICUBIC)
    if abs(angle) > .03:
        layer = layer.rotate(angle, expand=True, resample=Image.Resampling.BICUBIC)
    if opacity < .995:
        layer = layer.copy()
        layer.putalpha(layer.getchannel('A').point([round(i * opacity) for i in range(256)]))
    frame.alpha_composite(layer, (round(center[0] - layer.width/2), round(center[1] - layer.height/2)))


@lru_cache(maxsize=28)
def label(line, kind='sans', size=28, bg=CREAM, icon='heart'):
    face = font(kind, size)
    icon_padding = 25 if icon else 0
    width = math.ceil(face.getlength(line)) + 54 + icon_padding
    w, h = width + 10, size + 34
    img = Image.new('RGBA', (w, h))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((5, 9, w-1, h-1), radius=20, fill=PLUM)
    draw.rounded_rectangle((1, 1, w-6, h-7), radius=20, fill=bg, outline=PLUM, width=2)
    if icon == 'heart':
        heart(draw, 25, (h-6)/2, 7, RED)
    elif icon == 'sparkle':
        sparkle(draw, 25, (h-7)/2, 10, RED)
    title(draw, ((w-5+icon_padding)/2, (h-6)/2-1), line, face)
    return img


@lru_cache(maxsize=12)
def note(line, line_two, bg, icon='heart'):
    face = font('serif', 29)
    second_face = font('italic', 22)
    w = round(max(face.getlength(line), second_face.getlength(line_two))) + 59
    h = 114
    img = Image.new('RGBA', (w+10, h+15))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((10, 10, w+9, h+14), radius=19, fill=PLUM)
    draw.rounded_rectangle((1, 1, w, h), radius=19, fill=bg, outline=PLUM, width=3)
    if icon == 'heart':
        heart(draw, w//2, 23, 8, RED)
    else:
        flower(draw, w//2, 23, 8, RED)
    title(draw, (w/2, 55), line, face)
    title(draw, (w/2, 87), line_two, second_face)
    return img


@lru_cache(maxsize=1)
def cover():
    img = Image.new('RGBA', (480, 140))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((8, 9, 478, 139), radius=26, fill=PLUM)
    draw.rounded_rectangle((2, 2, 471, 130), radius=26, fill=CREAM, outline=PLUM, width=3)
    for x, y in ((38, 53), (434, 43), (58, 106), (413, 100)):
        sparkle(draw, x, y, 9, RED)
    title(draw, (235, 49), 'El día 13', font('serif', 53))
    title(draw, (235, 97), 'Un mes de nosotros', font('italic', 28), RED)
    return img


@lru_cache(maxsize=1)
def capum():
    img = Image.new('RGBA', (437, 200))
    draw = ImageDraw.Draw(img)
    w, h = 423, 182
    points = []
    for i in range(32):
        theta = i * math.tau / 32
        radius = 1 if i % 2 == 0 else .78
        points.append((w/2 + math.cos(theta)*w/2*radius, h/2 + math.sin(theta)*h/2*radius))
    draw.polygon([(x+8, y+10) for x, y in points], fill=PLUM)
    draw.polygon(points, fill=OCHRE, outline=PLUM, width=3)
    title(draw, (w/2, h/2-2), '¡CAPUM!', font('cartoon', 77), RED, PLUM, 3)
    return img


@lru_cache(maxsize=1)
def error_note():
    img = Image.new('RGBA', (440, 150))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((7, 9, 438, 148), radius=21, fill=PLUM)
    draw.rounded_rectangle((2, 2, 429, 139), radius=21, fill=PINK, outline=PLUM, width=3)
    heart(draw, 32, 33, 11, RED)
    title(draw, (229, 33), 'Ups… mi cerebro hizo capum', font('sans', 31))
    draw.line((24, 62, 403, 62), fill=RED, width=2)
    title(draw, (215, 85), 'Error del cuycito', font('small', 19), RED)
    title(draw, (215, 112), 'Solo puedo pensar en ti.', font('italic', 26))
    return img


@lru_cache(maxsize=1)
def finale():
    img = Image.new('RGBA', (552, 169))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((8, 9, 550, 167), radius=24, fill=PLUM)
    draw.rounded_rectangle((2, 2, 543, 158), radius=24, fill=CREAM, outline=PLUM, width=3)
    heart(draw, 56, 102, 14, RED)
    heart(draw, 495, 102, 14, RED)
    title(draw, (274, 39), 'Feliz aniversario, mi amor', font('serif', 32))
    title(draw, (274, 99), 'Dayana', font('italic', 74), RED)
    title(draw, (274, 141), 'NUESTRO DÍA 13', font('sans', 16))
    return img


class Film:
    def __init__(self, art, sprite=None):
        if len(art) == 1:
            sheet = Image.open(art[0]).convert('RGB')
            w, h = sheet.size
            bounds = ((0, 0, w//2, h//2), (w//2, 0, w, h//2), (0, h//2, w//2, h), (w//2, h//2, w, h))
            self.art = [sheet.crop(box) for box in bounds]
        elif len(art) == 4:
            self.art = [Image.open(path).convert('RGB') for path in art]
        else:
            raise ValueError('Supply a 2×2 contact sheet or four story frames.')
        self.sprite = None
        if sprite:
            cutout = Image.open(sprite).convert('RGBA')
            solid = cutout.getchannel('A').point(lambda value: 255 if value > 30 else 0)
            cutout = cutout.crop(solid.getbbox())
            cutout.thumbnail((330, 370), Image.Resampling.LANCZOS)
            self.sprite = cutout

        self.backgrounds = [self.comic_background(i) for i in range(4)]
        generator = random.Random(713)
        colors = (PINK, OCHRE, '#fff4f9', '#ff829e', '#f5e2fa')
        self.motes = [(generator.uniform(.04, .96), generator.random(), generator.uniform(3.2, 10.4),
                       generator.uniform(.6, 1.4), generator.choice(colors), generator.choice((heart, flower, sparkle)))
                      for _ in range(26)]
        edge = Image.new('RGBA', SIZE)
        draw = ImageDraw.Draw(edge)
        draw.rounded_rectangle((14, 14, SIZE[0]-15, SIZE[1]-15), radius=27, outline='#fff7df9c', width=2)
        self.edge = edge

    @staticmethod
    def comic_background(scene):
        width, height = SIZE
        palettes = (((152, 65, 100), (216, 113, 98)), ((229, 120, 162), (252, 187, 148)),
                    ((125, 67, 145), (212, 112, 151)), ((83, 54, 117), (183, 99, 127)))
        top_color, bottom_color = map(np.array, palettes[scene])
        gradient = np.linspace(0, 1, height)[:, None]
        rows = (1-gradient)*top_color + gradient*bottom_color
        colors = np.repeat(rows[:, None], width, axis=1).astype(np.uint8)
        background = Image.fromarray(colors, 'RGB').convert('RGBA')
        pattern = Image.new('RGBA', SIZE)
        draw = ImageDraw.Draw(pattern)
        for row in range(23):
            for col in range(47):
                x, y = col * 19 - row % 2 * 8, row * 23
                draw.ellipse((x-1, y-1, x+1, y+1), fill=(255, 234, 207, 56))
        for offset in range(0, 90, 18):
            draw.arc((534-offset, -124-offset, 1040+offset, 449+offset), 77, 280, fill=(255, 237, 208, 37), width=2)
        if scene == 1:
            for x, y, cloud_color in ((132, 385, '#f2a5bd'), (43, 338, '#e999ba'), (842, 370, '#f4aaaa'), (698, 457, '#eba4c1')):
                for dx, dy, r in ((-77, 13, 47), (-26, 0, 50), (29, -14, 61), (88, 1, 43)):
                    draw.ellipse((x+dx-r, y+dy-r*.64, x+dx+r, y+dy+r*.64), fill=cloud_color)
        background.alpha_composite(pattern)
        return background

    def illustration(self, scene, t):
        art = self.art[scene]
        local = t - (0, 8, 18.7, 24)[scene]
        frame = self.backgrounds[scene].copy()
        if scene == 1 and self.sprite:
            phase = (local+.06)%1.23 / 1.23
            air = math.sin(math.pi * phase) ** 1.45
            lean = -8 * math.sin(2*math.pi*phase) + 2 * math.sin(local*3.4)
            squash = 1 - .10 * max(0, 1 - min(phase, 1-phase) * 10)
            stretch = .99 + .075 * air
            sprite = self.sprite.resize((round(self.sprite.width*(2-squash)*stretch), round(self.sprite.height*squash*stretch)), Image.Resampling.BICUBIC)
            x = 309 + 42 * math.sin((local+.77)*1.27)
            y = 288 - 98*air
            shadow_width = 89 - 24*air
            shelf = ImageDraw.Draw(frame)
            shelf.ellipse((x-shadow_width, 430, x+shadow_width, 448), fill='#e296a2')
            place(frame, sprite, (x, y), angle=lean, scale=.91)
            if phase < .22:
                for fly in range(5):
                    origin = x + (fly-2)*19
                    flower(shelf, origin + (fly-2)*phase*85, 425 - phase*(80+fly*16), 7+5*phase, OCHRE if fly % 2 else CREAM)
            return frame

        center = (248.0, 243.0)
        angle = (2.0, -2.2, -1.7, -1.5)[scene] + 1.1 * math.sin(local*.53)
        if scene == 2 and 0 <= local < .55:
            strength = 1 - clamp(local / .55)
            center = (center[0] + 10*math.sin(local*65)*strength, center[1] + 6*math.cos(local*59)*strength)
            angle += 4 * math.sin(local*44)*strength
        size = 410 + round(9*smooth(local/7))
        shot = ImageOps.fit(art, (size, size), Image.Resampling.BICUBIC).convert('RGBA')
        panel = Image.new('RGBA', (size+30, size+32))
        border = ImageDraw.Draw(panel)
        border.rounded_rectangle((10, 10, size+29, size+31), radius=26, fill=PLUM)
        border.rounded_rectangle((2, 2, size+21, size+23), radius=25, fill=CREAM, outline=PLUM, width=3)
        mask = Image.new('L', (size, size))
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size-1, size-1), radius=16, fill=255)
        panel.paste(shot, (11, 12), mask)
        place(frame, panel, center, angle=angle)
        return frame

    def particles(self, frame, t, scene):
        draw = ImageDraw.Draw(frame)
        count = (8, 26, 17, 15)[scene]
        for index, (x, y, radius, drift, color, shape) in enumerate(self.motes[:count]):
            phase = (t * (.053 + drift*.065) + y) % 1
            px = x*SIZE[0] + math.sin(t*.8+index) * (14 + 10*drift)
            py = (1.07 - 1.16*phase)*SIZE[1]
            r = radius * (.66 + .34 * math.sin(math.pi*phase))
            if 16 < px < SIZE[0] - 16 and 18 < py < SIZE[1] - 18:
                shape(draw, px, py, r, color)

    def frame(self, t):
        scene = 0 if t < 8 else 1 if t < 18.7 else 2 if t < 24 else 3
        frame = self.illustration(scene, t)
        self.particles(frame, t, scene)
        frame.alpha_composite(self.edge)
        if t < 4:
            reveal = (t-.16)/.62
            place(frame, cover(), (653, 207 - (1-smooth(reveal))*25), -4, .59+.17*bounce(reveal), smooth(reveal)*smooth((4-t)/.3))
        elif t < 8:
            reveal = (t-4)/.44
            morning = note('Buenos días, mi amor', 'Me encanta empezar el día contigo.', CREAM)
            place(frame, morning, (652, 249+(1-smooth(reveal))*24), 3, .69+.21*bounce(reveal), smooth(reveal)*smooth((8-t)/.28))
        elif t < 12.3:
            reveal = (t-8)/.45
            place(frame, label('¡Mira lo que hice para ti!', size=29, bg=OCHRE, icon='sparkle'),
                  (632, 324+(1-smooth(reveal))*21), -5, .67+.28*bounce(reveal), smooth(reveal)*smooth((12.3-t)/.22))
        elif t < 18.7:
            cards = (
                (12.3, 620, 111, 8, 'Te amo, Dayana', 'Así, sin medida.', PINK),
                (13.2, 685, 231, -7, 'Gracias por estar', 'conmigo este primer mes.', LILAC),
                (14.2, 608, 350, 4, 'Qué bonito es', 'coincidir contigo.', OCHRE),
            )
            for start, x, y, tilt, top, bottom, color in cards:
                reveal = (t-start)/.48
                place(frame, note(top, bottom, color), (x, y+(1-smooth(reveal))*24), tilt,
                      .65+.35*bounce(reveal), smooth(reveal)*smooth((18.7-t)/.28))
        elif t < 20.6:
            reveal = (t-18.7)/.30
            # A comic exclamation lands over the burst while the background shakes.
            place(frame, capum(), (650, 214+(1-smooth(reveal))*50), 8,
                  .60+.24*bounce(reveal), smooth(reveal)*smooth((20.6-t)/.33))
        elif t < 24:
            reveal = (t-20.6)/.50
            place(frame, error_note(), (650, 255+(1-smooth(reveal))*25), -4, .65+.18*bounce(reveal), smooth(reveal)*smooth((24-t)/.28))
        elif t < 28.6:
            reveal = (t-24)/.5
            cat_card = note('Con gatitos y un cuy', 'que te quiere de aquí a la luna.', CREAM, 'flower')
            place(frame, cat_card, (649, 250+(1-smooth(reveal))*20), 4, .67+.23*bounce(reveal), smooth(reveal)*smooth((28.6-t)/.25))
            reveal_second = (t-25.3)/.45
            place(frame, label('Cero chocolate', size=24, bg=PINK), (675, 140), -8, .8+.20*bounce(reveal_second),
                  smooth(reveal_second)*smooth((28.6-t)/.25))
        else:
            reveal = (t-28.6)/.65
            place(frame, finale(), (648, 239+(1-smooth(reveal))*43), -3, .53+.16*bounce(reveal), smooth(reveal))

        if scene:
            boundary = (0, 8, 18.7, 24)[scene]
            flash = max(0, 1 - (t-boundary)/.24)
            if flash > 0:
                frame.alpha_composite(Image.new('RGBA', SIZE, (255, 230, 217, round(177 * flash ** 1.6))))
        return frame.convert('RGB')


def write_music(path):
    sample_rate = 44100
    track = np.zeros((DURATION*sample_rate, 2), dtype=np.float32)

    def play(when, midi, volume, duration, pan):
        first = round(when * sample_rate)
        samples = np.arange(min(round(duration * sample_rate), len(track)-first), dtype=np.float64) / sample_rate
        hz = 440 * 2 ** ((midi-69)/12)
        phase = math.tau * hz * samples
        envelope = (1 - np.exp(-220*samples)) * np.exp(-3.7*samples) * np.minimum(1, (duration-samples)*12)
        bell = envelope * (np.sin(phase) + .27*np.exp(-4*samples)*np.sin(2.01*phase) + .12*np.exp(-7*samples)*np.sin(3.96*phase))
        track[first:first+len(bell), 0] += bell*volume*(.92 - pan*.28)
        track[first:first+len(bell), 1] += bell*volume*(.92 + pan*.28)

    phrases = (
        (60, 64, 67, 71, 76, 79, 74, 72), (57, 60, 64, 67, 72, 76, 71, 72),
        (53, 57, 60, 64, 69, 72, 76, 74), (55, 59, 62, 67, 71, 74, 77, 76),
    )
    beat = .51
    for bar in range(16):
        chord = phrases[bar % len(phrases)]
        offset = bar*4*beat
        play(offset, chord[0]-12, .11, 1.8, -.26)
        play(offset+2*beat, chord[2]-12, .06, 1.1, -.27)
        for i, degree in enumerate((1, 2, 4, 5, 6, 7)):
            entry = (0, .5, 1, 1.75, 2.5, 3.3)[i]
            play(offset+entry*beat, chord[degree], (.048, .055, .099, .071, .065, .081)[i], .85, (.2, -.23, .35, -.18, .36, -.22)[i])

    for time, notes in ((8.05, (76, 81, 84)), (12.33, (78, 84)), (13.24, (81, 86)), (14.21, (79, 84)),
                        (18.76, (45, 57, 81)), (24.08, (77, 81, 84)), (28.72, (72, 76, 84)), (32.85, (60, 72, 76, 79))):
        for index, midi in enumerate(notes):
            play(time+index*.083, midi, .10, 1.5, -.45+index*.21)
    dry = track.copy()
    for delay, amount in ((.10, .16), (.21, .09), (.32, .06)):
        shift = round(sample_rate*delay)
        track[shift:] += dry[:-shift, ::-1]*amount
    track[:sample_rate//4] *= np.linspace(0, 1, sample_rate//4)[:, None]
    track[-sample_rate:] *= np.linspace(1, 0, sample_rate)[:, None]
    track *= .65/max(.65, float(np.max(np.abs(track))))
    with wave.open(str(path), 'wb') as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        wav.writeframes((track*32767).astype('<i2').tobytes())


def render_mp4(film, binary, output, length, start=0, w=SIZE[0], music=None):
    options = [str(binary), '-hide_banner', '-loglevel', 'warning', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
               '-s', f'{SIZE[0]}x{SIZE[1]}', '-framerate', str(FPS), '-i', 'pipe:0']
    if music:
        options += ['-i', str(music), '-c:a', 'aac', '-b:a', '96k', '-shortest']
    else:
        options += ['-an']
    if w != SIZE[0]:
        options += ['-vf', f'scale={w}:-2']
    options += ['-c:v', 'libx264', '-preset', 'fast', '-crf', '25' if music else '27', '-profile:v', 'high',
                '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(output)]
    with subprocess.Popen(options, stdin=subprocess.PIPE) as encoder:
        try:
            for i in range(round(length*FPS)):
                encoder.stdin.write(film.frame(start+i/FPS).tobytes())
        finally:
            encoder.stdin.close()
        if encoder.wait() != 0:
            raise RuntimeError(f'Encoding {output.name} failed.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('art', type=Path, nargs='*', help='a 2×2 contact sheet or four image files in story order')
    parser.add_argument('--sprite', type=Path, default=MEDIA/'cuy.webp', help='transparent cuycito image for the jump sequence')
    parser.add_argument('--output', type=Path, default=MEDIA)
    parser.add_argument('--ffmpeg', default=shutil.which('ffmpeg') or FFMPEG_FALLBACK)
    parser.add_argument('--preview', type=Path, help='write contact sheet for visual review without encoding')
    args = parser.parse_args()

    art = args.art or [MEDIA/f'{name}.webp' for name in ('programa', 'salto', 'capum', 'final')]
    film = Film(art, args.sprite)
    if args.preview:
        review = Image.new('RGB', (1296, 730))
        for index, t in enumerate((1.5, 6, 10, 15, 19.2, 22, 25.8, 29.8, 33.5)):
            review.paste(film.frame(t).resize((432, 243)), (index % 3 * 432, index // 3 * 243))
        review.save(args.preview)
        return

    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='dayana-audio-') as folder:
        music = Path(folder) / 'musica.wav'
        write_music(music)
        render_mp4(film, args.ffmpeg, args.output/'historia.mp4', DURATION, music=music)
    render_mp4(film, args.ffmpeg, args.output/'salto.mp4', 4.2, start=8.0, w=576)
    render_mp4(film, args.ffmpeg, args.output/'capum.mp4', 4.9, start=18.85, w=576)


if __name__ == '__main__':
    main()
