import re


def parse_time(time_str):
    pattern = r'(\d{2}):(\d{2}):(\d{2}),(\d{3})'
    match = re.match(pattern, time_str)
    if match:
        hours, minutes, seconds, milliseconds = map(int, match.groups())
        return hours * 3600 + minutes * 60 + seconds + milliseconds / 1000
    return 0


def parse_srt(file_path):
    subtitles = []

    with open(file_path, 'r', encoding='utf-8-sig') as f:
        content = f.read()

    blocks = re.split(r'\n\s*\n', content.strip())

    for block in blocks:
        lines = block.strip().split('\n')
        if len(lines) < 3:
            continue

        time_line = lines[1]
        time_match = re.match(r'([\d:,]+)\s*-->\s*([\d:,]+)', time_line)

        if time_match:
            start_time = parse_time(time_match.group(1))
            end_time = parse_time(time_match.group(2))
            text = '\n'.join(lines[2:])

            subtitles.append({
                'start': start_time,
                'end': end_time,
                'text': text
            })

    return subtitles
