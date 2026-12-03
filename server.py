import http.server
import socketserver
import urllib.request
import urllib.parse
import re
import json
import subprocess
import os
import tempfile
import ctypes

PORT = 8080
yt_process = None
web_process = None

def get_browser_path():
    paths = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    ]
    
    appdata = os.environ.get('LOCALAPPDATA', '')
    if appdata:
        paths.append(os.path.join(appdata, r"Google\Chrome\Application\chrome.exe"))
        
    for p in paths:
        if os.path.exists(p):
            return p
    return None

def launch_browser_maximized(url, profile_name, is_youtube=False):
    browser_path = get_browser_path()
    if not browser_path:
        import webbrowser
        webbrowser.open(url)
        return None
        
    # Gunakan folder permanen agar "First Run" hanya terjadi sekali selamanya
    base_dir = os.path.join(os.environ.get('LOCALAPPDATA', tempfile.gettempdir()), "BayuData")
    if not os.path.exists(base_dir):
        os.makedirs(base_dir)
        
    profile_dir = os.path.join(base_dir, profile_name)
    cmd = [
        browser_path,
        f"--user-data-dir={profile_dir}",
        "--no-first-run",
        "--no-default-browser-check",
        f"--app={url}",
        "--start-maximized"
    ]
    
    if is_youtube:
        cmd.extend([
            "--autoplay-policy=no-user-gesture-required",
            "--disable-background-media-suspend",
            "--disable-features=CalculateNativeWinOcclusion"
        ])
        
    # Paksa Windows untuk menampilkan jendela di depan layar (Foreground) 
    # dan dalam keadaan Full Layar (Maximized)
    startupinfo = None
    if os.name == 'nt':
        try:
            # Izinkan proses Python merebut paksa layar Windows dari aplikasi lain
            ctypes.windll.user32.AllowSetForegroundWindow(-1)
        except:
            pass
            
        startupinfo = subprocess.STARTUPINFO()
        startupinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        startupinfo.wShowWindow = 3 # SW_MAXIMIZE
        
    return subprocess.Popen(cmd, startupinfo=startupinfo)

bayu_status = "OFFLINE"

def run_gui():
    import tkinter as tk
    root = tk.Tk()
    root.overrideredirect(True)
    root.wm_attributes("-topmost", True)
    try:
        root.wm_attributes("-transparentcolor", "black")
        root.config(bg="black")
    except:
        pass
        
    size = 12
    screen_width = root.winfo_screenwidth()
    screen_height = root.winfo_screenheight()
    x = screen_width - size - 20
    y = screen_height - size - 60 
    
    root.geometry(f"{size}x{size}+{x}+{y}")
    
    canvas = tk.Canvas(root, width=size, height=size, bg="black", highlightthickness=0)
    canvas.pack()
    
    circle = canvas.create_oval(1, 1, size-1, size-1, fill="gray", outline="gray")
    
    def check_state():
        global bayu_status
        if bayu_status == "OFFLINE":
            root.withdraw()
        else:
            root.deiconify()
            if bayu_status == "ACTIVE":
                color = "#00ff00" # Hijau terang (Mendengarkan Perintah)
            elif bayu_status == "IDLE":
                color = "#005500" # Hijau gelap (Standby / Mendengarkan Wake Word)
            elif bayu_status == "SPEAKING":
                color = "#00ccff" # Biru (Bicara)
            elif bayu_status == "PROCESSING":
                color = "#ffaa00" # Orange (Mikir)
            else:
                color = "gray"
            canvas.itemconfig(circle, fill=color, outline=color)
            
        root.after(150, check_state)
        
    check_state()
    root.mainloop()

import threading
gui_thread = threading.Thread(target=run_gui, daemon=True)
gui_thread.start()

class BayuHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        global yt_process, web_process, bayu_status
        
        if self.path.startswith('/api/state?status='):
            bayu_status = urllib.parse.unquote(self.path.split('?status=')[1])
            self.send_response(200)
            self.end_headers()
            return

        if self.path.startswith('/api/search?q='):
            query = urllib.parse.unquote(self.path.split('?q=')[1])
            url = "https://www.youtube.com/results?search_query=" + urllib.parse.quote(query)
            
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
                html = urllib.request.urlopen(req, timeout=5).read().decode('utf-8')
                match = re.search(r'"videoId":"([a-zA-Z0-9_-]{11})"', html)
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                
                if match:
                    videoId = match.group(1)
                    video_url = f"https://www.youtube.com/watch?v={videoId}&autoplay=1"
                    
                    if yt_process is not None:
                        try:
                            yt_process.terminate()
                            yt_process.kill()
                        except:
                            pass
                    
                    yt_process = launch_browser_maximized(video_url, "bayu_yt_profile", is_youtube=True)
                    res = {"status": "success_os_launch", "videoId": videoId}
                else:
                    res = {"error": "Not found"}
                
                self.wfile.write(json.dumps(res).encode('utf-8'))
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"error": str(e)}).encode('utf-8'))
            return
            
        if self.path == '/api/stop':
            try:
                if yt_process is not None:
                    try:
                        yt_process.terminate()
                        yt_process.kill()
                    except: pass
                if web_process is not None:
                    try:
                        web_process.terminate()
                        web_process.kill()
                    except: pass
                res = {"status": "success"}
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps(res).encode('utf-8'))
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"error": str(e)}).encode('utf-8'))
            return
            
        if self.path.startswith('/api/open?url='):
            target_url = urllib.parse.unquote(self.path.split('?url=')[1])
            
            if not (target_url.startswith('http://') or target_url.startswith('https://')):
                self.send_response(403)
                self.end_headers()
                return
                
            try:
                if web_process is not None:
                    try:
                        web_process.terminate()
                        web_process.kill()
                    except:
                        pass
                
                web_process = launch_browser_maximized(target_url, "bayu_web_profile", is_youtube=False)
                res = {"status": "success"}
                    
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps(res).encode('utf-8'))
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"error": str(e)}).encode('utf-8'))
            return
            
        return super().do_GET()

class ThreadedServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True

    def handle_error(self, request, client_address):
        # Browser menutup koneksi di tengah jalan itu normal; abaikan.
        import sys
        if isinstance(sys.exc_info()[1], (ConnectionError, BrokenPipeError)):
            return
        super().handle_error(request, client_address)

with ThreadedServer(("127.0.0.1", PORT), BayuHandler) as httpd:
    print(f"Sistem Pusat OS BAYU berjalan di http://127.0.0.1:{PORT}")
    httpd.serve_forever()
