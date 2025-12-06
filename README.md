# BAR 听力练习

一个基于网页的单词听写应用，用于语言学习。通过观看音视频配合同步字幕进行听力理解练习。

## 功能特性

- 上传音频/视频文件及 SRT 字幕文件
- 分屏界面：左侧媒体播放器，右侧文本显示
- 点击句子跳转到对应时间戳
- 单句循环播放或连续播放模式
- 播放时实时高亮当前字幕
- 可拖动进度条控制播放
- 支持多种音视频格式

## 快速开始

### 使用 Docker

```bash
docker pull <你的dockerhub用户名>/bar-listening-prac
docker run -p 11501:11501 <你的dockerhub用户名>/bar-listening-prac
```

在浏览器中访问 `http://localhost:11501`

### 本地开发

1. 安装依赖：
```bash
pip install -r requirements.txt
```

2. 运行应用：
```bash
python app.py
```

3. 访问 `http://localhost:11501`

## 使用说明

1. 进入上传页面
2. 上传音频/视频文件和对应的 SRT 字幕文件
3. 主界面将显示：
   - 左侧面板：带控制按钮的媒体播放器
   - 右侧面板：完整字幕文本
4. 点击任意句子即可跳转到该时间戳
5. 使用播放控制按钮进行单句循环或连续播放

## 构建 Docker 镜像

```bash
docker build -t <你的dockerhub用户名>/bar-listening-prac .
docker push <你的dockerhub用户名>/bar-listening-prac
```

## 开源协议

MIT License - 详见 LICENSE 文件
