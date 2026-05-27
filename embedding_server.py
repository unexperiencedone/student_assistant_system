import json
import sys
import os
from http.server import HTTPServer, BaseHTTPRequestHandler

# Set environment variables to run completely offline
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["HF_HUB_OFFLINE"] = "1"

try:
    from sentence_transformers import SentenceTransformer
    # Load model from local cache since we verified it is cached
    model = SentenceTransformer('all-MiniLM-L6-v2', local_files_only=True)
except Exception as e:
    print(f"Error loading local model: {e}", file=sys.stderr)
    # If offline fails, try standard load (which handles retries/fallbacks)
    try:
        from sentence_transformers import SentenceTransformer
        model = SentenceTransformer('all-MiniLM-L6-v2')
    except Exception as err:
        print(f"Failed to load sentence transformer model: {err}", file=sys.stderr)
        sys.exit(1)

class EmbeddingServer(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Suppress logging every request to keep stdout clean
        pass

    def do_POST(self):
        if self.path == '/embed':
            try:
                content_length = int(self.headers.get('Content-Length', 0))
                post_data = self.rfile.read(content_length)
                req = json.loads(post_data.decode('utf-8'))
                text = req.get('text', '')

                if not text:
                    self.send_response(400)
                    self.end_headers()
                    self.wfile.write(json.dumps({'error': 'text field is required'}).encode('utf-8'))
                    return
                
                # Generate embedding (384-dimensional)
                embedding = model.encode(text).tolist()
                
                # Send response
                self.send_response(200)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                response = json.dumps({'embedding': embedding})
                self.wfile.write(response.encode('utf-8'))
            except Exception as e:
                self.send_response(500)
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
        else:
            self.send_response(404)
            self.end_headers()

def run(port=5001):
    server_address = ('127.0.0.1', port)
    httpd = HTTPServer(server_address, EmbeddingServer)
    print(f"Offline Embedding Server running on http://127.0.0.1:{port}")
    sys.stdout.flush()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping embedding server...")
        httpd.server_close()

if __name__ == '__main__':
    port = 5001
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            pass
    run(port)
