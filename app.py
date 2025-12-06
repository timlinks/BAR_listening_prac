import os
import json
import time
from flask import Flask, render_template, request, redirect, url_for, jsonify, send_from_directory
from werkzeug.utils import secure_filename
from srt_parser import parse_srt

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024
app.config['FILE_LIST_PATH'] = 'file_list.json'

ALLOWED_MEDIA_EXTENSIONS = {'mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm', 'mp3', 'wav', 'aac', 'ogg', 'flac', 'm4a'}
ALLOWED_SUBTITLE_EXTENSIONS = {'srt'}

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)


def load_file_list():
    if os.path.exists(app.config['FILE_LIST_PATH']):
        with open(app.config['FILE_LIST_PATH'], 'r', encoding='utf-8') as f:
            return json.load(f)
    return []


def save_file_list(file_list):
    with open(app.config['FILE_LIST_PATH'], 'w', encoding='utf-8') as f:
        json.dump(file_list, f, ensure_ascii=False, indent=2)


def allowed_file(filename, allowed_extensions):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_extensions


@app.route('/')
def index():
    return render_template('upload.html')


@app.route('/upload', methods=['POST'])
def upload_file():
    if 'media' not in request.files or 'subtitle' not in request.files:
        return jsonify({'error': '缺少文件'}), 400

    media_file = request.files['media']
    subtitle_file = request.files['subtitle']
    title = request.form.get('title', '')

    if media_file.filename == '' or subtitle_file.filename == '':
        return jsonify({'error': '未选择文件'}), 400

    if not allowed_file(media_file.filename, ALLOWED_MEDIA_EXTENSIONS):
        return jsonify({'error': '不支持的媒体文件格式'}), 400

    if not allowed_file(subtitle_file.filename, ALLOWED_SUBTITLE_EXTENSIONS):
        return jsonify({'error': '不支持的字幕文件格式'}), 400

    timestamp = str(int(time.time()))
    media_ext = media_file.filename.rsplit('.', 1)[1].lower()
    subtitle_ext = subtitle_file.filename.rsplit('.', 1)[1].lower()

    media_filename = f"{timestamp}_media.{media_ext}"
    subtitle_filename = f"{timestamp}_subtitle.{subtitle_ext}"

    media_path = os.path.join(app.config['UPLOAD_FOLDER'], media_filename)
    subtitle_path = os.path.join(app.config['UPLOAD_FOLDER'], subtitle_filename)

    media_file.save(media_path)
    subtitle_file.save(subtitle_path)

    file_list = load_file_list()
    file_list.append({
        'id': timestamp,
        'title': title if title else f"练习 {len(file_list) + 1}",
        'media': media_filename,
        'subtitle': subtitle_filename,
        'original_media': media_file.filename,
        'original_subtitle': subtitle_file.filename,
        'upload_time': timestamp
    })
    save_file_list(file_list)

    return jsonify({
        'success': True,
        'id': timestamp
    })


@app.route('/list')
def file_list():
    return render_template('list.html')


@app.route('/api/files')
def get_files():
    file_list = load_file_list()
    return jsonify(file_list)


@app.route('/api/files/<file_id>', methods=['DELETE'])
def delete_file(file_id):
    file_list = load_file_list()
    file_to_delete = None

    for i, file_item in enumerate(file_list):
        if file_item['id'] == file_id:
            file_to_delete = file_item
            file_list.pop(i)
            break

    if file_to_delete:
        media_path = os.path.join(app.config['UPLOAD_FOLDER'], file_to_delete['media'])
        subtitle_path = os.path.join(app.config['UPLOAD_FOLDER'], file_to_delete['subtitle'])

        if os.path.exists(media_path):
            os.remove(media_path)
        if os.path.exists(subtitle_path):
            os.remove(subtitle_path)

        save_file_list(file_list)
        return jsonify({'success': True})

    return jsonify({'error': '文件不存在'}), 404


@app.route('/player')
def player():
    file_id = request.args.get('id')

    if not file_id:
        return redirect(url_for('file_list'))

    file_list = load_file_list()
    selected_file = None

    for file_item in file_list:
        if file_item['id'] == file_id:
            selected_file = file_item
            break

    if not selected_file:
        return redirect(url_for('file_list'))

    return render_template('player.html',
                         file_id=file_id,
                         title=selected_file['title'],
                         media=selected_file['media'],
                         subtitle=selected_file['subtitle'])


@app.route('/api/subtitles/<filename>')
def get_subtitles(filename):
    subtitle_path = os.path.join(app.config['UPLOAD_FOLDER'], secure_filename(filename))

    if not os.path.exists(subtitle_path):
        return jsonify({'error': 'Subtitle file not found'}), 404

    try:
        subtitles = parse_srt(subtitle_path)
        return jsonify(subtitles)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=11501, debug=True)
