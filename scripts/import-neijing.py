#!/usr/bin/env python3
"""Extract the selected releases of the two Zhongyi Jicheng transcriptions."""

import argparse
import base64
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin


BOOK = Path(__file__).resolve().parents[1] / 'content/books/huangdi-neijing'
SNAPSHOTS = {
    'suwen': 'b54319facd82bd1d94ca69b7637342dc02d02eec1b0773999139952d6f853d10',
    'lingshu': '1b27c5cf20e02429d246c6f912197cb94ec080be795c1ca788a6ba367fd99806',
}
LINGSHU_URL = 'https://jicheng.tw/tcm/book/靈樞/index.html'
SUPPLEMENT_SOURCE = {
    'citation': '中醫笈成《重廣補注黃帝內經素問》卷末所收《黃帝內經素問遺編》。',
    'transcription': {
        'label': '中醫笈成 · 卷末《素問遺編》',
        'url': 'https://jicheng.tw/tcm/book/重廣補注黃帝內經素問/',
    },
    'note': '顾从德覆宋刊本的卷二十一目录列此篇为「亡」。此处采用后世通行遗篇的卷末转录，可与《正统道藏》涵芬楼版同篇对读。',
}
LINGSHU_VOLUME_ENDS = (4, 9, 12, 19, 28, 40, 47, 56, 64, 72, 77, 81)
NUMERALS = '一二三四五六七八九十'
CHAPTER_NUMBER = re.compile(rf'第([{NUMERALS}]+)$')
VOLUME_NUMBER = re.compile(rf'素問卷第([{NUMERALS}]+)$')
VOID_TAGS = {'br', 'hr', 'img', 'input', 'link', 'meta', 'wbr'}
HIDDEN_REVISIONS = {'注', '疏', '校'}


def chinese_to_int(text):
    if '十' in text:
        tens, ones = text.split('十')
        return 10 * (chinese_to_int(tens) if tens else 1) + (chinese_to_int(ones) if ones else 0)
    return NUMERALS.index(text) + 1


def chinese_volume(number):
    tens, ones = divmod(number, 10)
    prefix = '十' if tens == 1 else (f'{NUMERALS[tens - 1]}十' if tens else '')
    return prefix + (NUMERALS[ones - 1] if ones else '')


def chapter_record(part, number, title, volume, is_supplement):
    record = {
        'id': f'{part}-{number:02d}',
        'title': title,
        'order': number + (0 if part == 'suwen' else 81),
        'partId': part,
        'locator': '卷末遺編' if is_supplement else f'卷{chinese_volume(volume)}',
    }
    if is_supplement:
        record['supplement'] = True
        record['source'] = SUPPLEMENT_SOURCE
        witness = 1 if number == 72 else 4
        record['reference'] = {
            'label': f'《正统道藏》本对照 · 自卷{chinese_volume(witness)}',
            'url': f'https://www.kanripo.org/text/KR5d0043/{witness:03d}',
        }
    else:
        text_id = 'KR3e0001' if part == 'suwen' else 'KR3e0002'
        record['reference'] = {
            'label': f'《四部丛刊》本对照 · 卷{chinese_volume(volume)}',
            'url': f'https://www.kanripo.org/text/{text_id}/{volume:03d}',
        }
    record['paragraphs'] = []
    return record


class Transcription(HTMLParser):
    def __init__(self, part):
        super().__init__(convert_charrefs=True)
        self.part = part
        self.stack = []
        self.block = None
        self.volume = None
        self.supplement = False
        self.chapter = None
        self.heading = None
        self.figure = None
        self.chapters = []

    @property
    def hidden(self):
        return bool(self.stack and self.stack[-1][1])

    def handle_starttag(self, tag, input_attrs):
        attrs = dict(input_attrs)
        if tag in VOID_TAGS:
            if not self.hidden and tag == 'img' and self.figure is not None:
                path = attrs['src']
                if not re.fullmatch(r'_files/\d+\.png', path):
                    raise ValueError(f'Unexpected figure source: {path}')
                self.figure['links'].append({
                    'label': f'图 {len(self.figure["links"]) + 1}',
                    'url': urljoin(LINGSHU_URL, path),
                })
            elif not self.hidden and tag == 'br' and self.block:
                self.block[2].append('\n')
            return

        hidden = self.hidden or tag in {'header', 'del'} or attrs.get('data-rev') in HIDDEN_REVISIONS
        self.stack.append((tag, hidden))
        if hidden:
            return
        if tag == 'figure':
            self.figure = {'caption': '', 'links': []}
        if tag in {'h1', 'h2', 'h3', 'p', 'figcaption'}:
            if self.block is not None:
                raise ValueError(f'Unexpected nested block: {tag}')
            self.block = (tag, attrs, [])

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID_TAGS:
            self.handle_endtag(tag)

    def handle_data(self, data):
        if self.block and not self.hidden:
            self.block[2].append(data)

    def handle_endtag(self, tag):
        start_tag, hidden = self.stack.pop()
        if start_tag != tag:
            raise ValueError(f'Unexpected </{tag}> closing <{start_tag}>')
        if hidden:
            return
        if self.block and self.block[0] == tag:
            _, attrs, fragments = self.block
            self.block = None
            self.finish_block(tag, attrs, ''.join(fragments).strip())
        if tag == 'figure':
            if self.chapter is None or not self.figure['caption'] or not self.figure['links']:
                raise ValueError('Figure is outside a chapter or lacks its caption or links')
            self.chapter.setdefault('figures', []).append(self.figure)
            self.figure = None

    def finish_block(self, tag, attrs, text):
        if tag == 'h1':
            volume = VOLUME_NUMBER.search(text)
            self.volume = chinese_to_int(volume[1]) if volume else None
            self.supplement = text == '黃帝内經素問遺編'
            self.chapter = None
            return
        if tag == 'h2':
            self.heading = None
            match = CHAPTER_NUMBER.search(text)
            if not match:
                raise ValueError(f'Chapter has no number: {text}')
            number = chinese_to_int(match[1])
            volume = self.volume
            if self.part == 'lingshu':
                volume = next(i for i, end in enumerate(LINGSHU_VOLUME_ENDS, 1) if number <= end)
            if (volume is None and not self.supplement) or self.supplement != (
                self.part == 'suwen' and number in {72, 73}
            ):
                raise ValueError(f'Unexpected volume or supplement: {text}')
            self.chapter = chapter_record(self.part, number, text, volume, self.supplement)
            self.chapters.append(self.chapter)
            return
        if tag == 'figcaption':
            self.figure['caption'] = text
            return
        if self.chapter is None or self.figure is not None:
            return
        if tag == 'h3':
            self.heading = text
        elif tag == 'p' and text:
            # The Suwen source also has one shared, unmarked body paragraph in chapter 65.
            if self.part == 'suwen' and attrs.get('data-rev') not in {None, '今版-元素'}:
                raise ValueError(f'Unexpected unmarked Suwen paragraph in {self.chapter["id"]}')
            paragraphs = self.chapter['paragraphs']
            paragraph = {'id': f'p{len(paragraphs) + 1:03d}'}
            if self.heading:
                paragraph['heading'] = self.heading
                self.heading = None
            paragraph.update(original=text, translation=None)
            paragraphs.append(paragraph)


def read_transcription(part, path):
    raw = path.read_bytes()
    if raw.lstrip().startswith(b'{'):
        encoded = ''.join(json.loads(raw)['content'].split())
        raw = base64.b64decode(encoded, validate=True)
    if hashlib.sha256(raw).hexdigest() != SNAPSHOTS[part]:
        raise ValueError(f'{path}: SHA-256 does not match the recorded {part} snapshot')
    parser = Transcription(part)
    parser.feed(raw.decode('utf-8'))
    parser.close()
    if parser.stack or parser.block:
        raise ValueError(f'{path}: incomplete markup')
    chapters = sorted(parser.chapters, key=lambda chapter: chapter['order'])
    if [chapter['id'] for chapter in chapters] != [f'{part}-{n:02d}' for n in range(1, 82)]:
        raise ValueError(f'{path}: expected each chapter number 1 through 81 exactly once')
    if any(not chapter['paragraphs'] for chapter in chapters):
        raise ValueError(f'{path}: one or more chapters have no original text')
    return chapters


def original_digest(chapters):
    data = [
        [chapter['id'], chapter['title'], [
            [paragraph['id'], paragraph.get('heading'), paragraph['original']]
            for paragraph in chapter['paragraphs']
        ]]
        for chapter in chapters
    ]
    compact = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    return hashlib.sha256(compact.encode('utf-8')).hexdigest()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('suwen', type=Path, help='Pinned Suwen HTML or GitLab file API response')
    cli.add_argument('lingshu', type=Path, help='Pinned Lingshu HTML or GitLab file API response')
    cli.add_argument('--check', action='store_true', help='Compare with committed JSON without writing')
    args = cli.parse_args()
    destination = BOOK / 'chapters'
    chapters = []
    for part, path in [('suwen', args.suwen), ('lingshu', args.lingshu)]:
        items = read_transcription(part, path)
        count = sum(len(chapter['paragraphs']) for chapter in items)
        print(f'{part}: {len(items)} chapters, {count} paragraphs, SHA-256 {original_digest(items)}')
        chapters.extend(items)

    if args.check:
        expected_files = {f'{chapter["id"]}.json' for chapter in chapters}
        if {path.name for path in destination.glob('*.json')} != expected_files:
            cli.error('Chapter files differ from the source chapter list')
        for chapter in chapters:
            path = destination / f'{chapter["id"]}.json'
            loaded = json.loads(path.read_text(encoding='utf-8'))
            for paragraph in loaded['paragraphs']:
                paragraph['translation'] = None
            if loaded != chapter:
                cli.error(f'{path} differs from the recorded transcription')
        return

    if any(destination.glob('*.json')):
        cli.error('Chapter JSON already exists; use --check to verify without overwriting it')
    destination.mkdir(parents=True, exist_ok=True)
    for chapter in chapters:
        path = destination / f'{chapter["id"]}.json'
        with path.open('x', encoding='utf-8') as output:
            output.write(json.dumps(chapter, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
