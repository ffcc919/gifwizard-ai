"""
GifWizard AI - 桌面版
使用 PyWebView 创建原生窗口
"""
import base64
import json
import os
import sys
from pathlib import Path

import webview


def _settings_path():
    """桌面版设置文件路径（用户可写目录）。

    桌面版以 html= 字符串加载（about:blank，无 origin），浏览器 localStorage
    会抛 SecurityError，因此设置改由 Python 侧持久化到此 JSON 文件。
    """
    base = os.environ.get('APPDATA') or os.path.expanduser('~')
    return os.path.join(base, 'GifWizardAI', 'settings.json')


class Api:
    """JavaScript 可调用的 Python API"""

    def save_settings(self, settings_json):
        """持久化前端设置到本地 JSON 文件（替代 localStorage）。"""
        try:
            data = json.loads(settings_json)  # 校验是合法 JSON
            path = _settings_path()
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'w', encoding='utf-8') as settings_file:
                json.dump(data, settings_file, ensure_ascii=False)
            return {'success': True}
        except (ValueError, IOError, OSError) as err:
            return {'success': False, 'error': str(err)}

    def open_video(self):
        """打开视频文件对话框"""
        file_types = ('视频文件 (*.mp4;*.webm;*.mov;*.avi;*.mkv)', '所有文件 (*.*)')
        try:
            result = webview.windows[0].create_file_dialog(
                webview.OPEN_DIALOG,
                allow_multiple=False,
                file_types=file_types
            )

            if result and len(result) > 0:
                file_path = result[0]
                # 验证文件存在
                if not os.path.isfile(file_path):
                    return {'success': False, 'error': '文件不存在'}

                try:
                    # 使用 pathlib 的 as_uri() 方法，它会正确处理特殊字符
                    file_url = Path(file_path).resolve().as_uri()
                    return {
                        'success': True,
                        'fileUrl': file_url,
                        'fileName': Path(file_path).name
                    }
                except (IOError, OSError) as err:
                    return {'success': False, 'error': str(err)}

            return {'success': False, 'canceled': True}
        except Exception as e:
            return {'success': False, 'error': f'打开对话框失败: {str(e)}'}

    def save_gif(self, base64_data, suggested_name):
        """保存 GIF 文件对话框"""
        file_types = ('GIF 图片 (*.gif)', '所有文件 (*.*)')

        # 清理建议的文件名（移除非法字符）
        if suggested_name:
            # 移除 Windows 不允许的字符
            invalid_chars = '<>:"/\\|?*'
            for char in invalid_chars:
                suggested_name = suggested_name.replace(char, '_')
            # 确保扩展名
            if not suggested_name.lower().endswith('.gif'):
                suggested_name += '.gif'
        else:
            suggested_name = 'converted.gif'

        try:
            result = webview.windows[0].create_file_dialog(
                webview.SAVE_DIALOG,
                save_filename=suggested_name,
                file_types=file_types
            )

            if result:
                file_path = result if isinstance(result, str) else result[0]
                try:
                    # 移除 data URL 前缀 - 使用更可靠的方法
                    if base64_data.startswith('data:'):
                        base64_data = base64_data.split(',', 1)[1] if ',' in base64_data else base64_data

                    data = base64.b64decode(base64_data)

                    # 确保文件扩展名
                    if not file_path.lower().endswith('.gif'):
                        file_path += '.gif'

                    # 确保目录存在
                    parent_dir = os.path.dirname(file_path)
                    if parent_dir and not os.path.exists(parent_dir):
                        os.makedirs(parent_dir, exist_ok=True)

                    with open(file_path, 'wb') as gif_file:
                        gif_file.write(data)

                    return {'success': True, 'path': file_path}
                except base64.binascii.Error:
                    return {'success': False, 'error': 'Base64 解码失败'}
                except (IOError, OSError) as err:
                    return {'success': False, 'error': str(err)}

            return {'success': False, 'canceled': True}
        except Exception as e:
            return {'success': False, 'error': f'保存对话框失败: {str(e)}'}


def get_html_path():
    """获取 HTML 文件路径"""
    if getattr(sys, 'frozen', False):
        base_path = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
    else:
        base_path = os.path.dirname(os.path.abspath(__file__))

    return os.path.join(base_path, 'dist', 'index.html')


def main():
    """主函数：启动桌面应用"""
    html_path = get_html_path()

    if not os.path.exists(html_path):
        print(f"错误: 找不到 {html_path}")
        print("请先运行 'npm run build' 构建前端")
        input("按回车键退出...")
        sys.exit(1)

    # 读取自包含的单文件 HTML，直接以字符串方式加载。
    # 这样 PyWebView 不会启动内置 HTTP 服务，因此不占用任何端口、双击直接打开。
    with open(html_path, 'r', encoding='utf-8') as html_file:
        html_content = html_file.read()

    # 注入已保存的设置（同步可读），前端 loadPersistedSettings 优先使用它。
    # 必须在主 JS（deferred module）执行前运行，故注入到 </head> 之前。
    try:
        settings_file_path = _settings_path()
        if os.path.isfile(settings_file_path):
            with open(settings_file_path, 'r', encoding='utf-8') as settings_file:
                saved_raw = settings_file.read()
            json.loads(saved_raw)  # 校验
            # 转成安全的 JS 字符串字面量，并避免 </script> 截断
            js_literal = json.dumps(saved_raw).replace('<', '\\u003c')
            inject = f'<script>window.__GW_DESKTOP_SETTINGS__={js_literal};</script>'
            if '</head>' in html_content:
                html_content = html_content.replace('</head>', inject + '</head>', 1)
            else:
                html_content = inject + html_content
    except (ValueError, IOError, OSError):
        pass  # 设置损坏/不可读时静默回退到默认值

    api = Api()

    # 创建窗口
    window = webview.create_window(
        title='GifWizard AI - MP4转GIF工具',
        html=html_content,
        width=1400,
        height=900,
        min_size=(1000, 700),
        background_color='#020617',
        text_select=False,
        js_api=api
    )

    # 启动应用
    webview.start(debug=False)


if __name__ == '__main__':
    main()
