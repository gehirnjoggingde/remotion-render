#!/bin/bash
# ============================================================
# Remotion VPS Full Setup — einmalig ausführen
# curl -sL https://raw.githubusercontent.com/gehirnjoggingde/remotion-render/master/render-server/vps-setup.sh | bash
# ============================================================
set -e

REMOTION_DIR="/var/www/remotion"
MINIO_ACCESS_KEY="admin"
MINIO_SECRET_KEY='Kanne@FEGEN20+!'
MINIO_BUCKET="videos"

echo "=================================================="
echo "  Remotion VPS Setup"
echo "=================================================="

# ── 1. MinIO Port auf Host mappen ────────────────────────────────────────────
echo "[1/6] MinIO Port prüfen..."

# Docker-Compose Datei finden
COMPOSE_FILE=$(find /root /home -name "docker-compose.yml" -o -name "docker-compose.yaml" 2>/dev/null | grep -i n8n | head -1)
if [ -z "$COMPOSE_FILE" ]; then
  COMPOSE_FILE=$(find / -maxdepth 5 -name "docker-compose.yml" 2>/dev/null | head -1)
fi

if [ -z "$COMPOSE_FILE" ]; then
  echo "  WARNUNG: docker-compose.yml nicht gefunden. MinIO-Port manuell mappen!"
else
  echo "  Gefunden: $COMPOSE_FILE"

  # Prüfen ob Port bereits gemappt
  if grep -A5 "minio" "$COMPOSE_FILE" | grep -q "9000:9000"; then
    echo "  MinIO Port 9000 bereits gemappt."
  else
    echo "  Mappe MinIO Port 9000 auf Host..."
    COMPOSE_DIR=$(dirname "$COMPOSE_FILE")

    # Backup
    cp "$COMPOSE_FILE" "${COMPOSE_FILE}.bak"

    # Python-basiertes YAML-Edit (sicher, kein sed-Hacking)
    python3 << PYEOF
import yaml, sys

with open('${COMPOSE_FILE}', 'r') as f:
    data = yaml.safe_load(f)

services = data.get('services', {})

# MinIO-Service finden
minio_key = None
for k, v in services.items():
    if 'minio' in k.lower() or (isinstance(v, dict) and 'minio' in str(v.get('image', '')).lower()):
        minio_key = k
        break

if minio_key:
    svc = services[minio_key]
    ports = svc.get('ports', [])
    if '9000:9000' not in ports and '9000' not in str(ports):
        ports.append('127.0.0.1:9000:9000')
    if '9001:9001' not in ports and '9001' not in str(ports):
        ports.append('127.0.0.1:9001:9001')
    svc['ports'] = ports
    print(f"  Port gemappt für Service: {minio_key}")
else:
    print("  MinIO Service nicht gefunden in YAML")
    sys.exit(1)

with open('${COMPOSE_FILE}', 'w') as f:
    yaml.dump(data, f, default_flow_style=False, allow_unicode=True)

print("  docker-compose.yml aktualisiert")
PYEOF

    # Docker Compose neustarten
    cd "$COMPOSE_DIR"
    echo "  Starte Container neu (docker compose up -d)..."
    docker compose up -d
    echo "  Warte 10s auf MinIO..."
    sleep 10
  fi
fi

# MinIO Endpoint ermitteln
MINIO_ENDPOINT="http://127.0.0.1:9000"
echo "  MinIO Endpoint: $MINIO_ENDPOINT"

# ── 2. Node.js prüfen ────────────────────────────────────────────────────────
echo "[2/6] Node.js prüfen..."
if ! command -v node &> /dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
echo "  Node: $(node --version)"

# ── 3. PM2 prüfen ────────────────────────────────────────────────────────────
echo "[3/6] PM2 prüfen..."
if ! command -v pm2 &> /dev/null; then
  npm install -g pm2
fi

# ── 4. Chrome + FFmpeg (kein Snap!) ─────────────────────────────────────────
echo "[4/6] System-Dependencies + Google Chrome..."

# System-Libs für Chrome
apt-get install -y \
  ffmpeg libgbm-dev libasound2-dev \
  libatk1.0-dev libatk-bridge2.0-dev libcups2-dev \
  libdbus-1-dev libdrm-dev libxkbcommon-dev libxcomposite-dev \
  libxdamage-dev libxfixes-dev libxrandr-dev libxss-dev libnss3-dev \
  python3-yaml fonts-liberation wget ca-certificates \
  2>/dev/null || true

# Google Chrome Stable (kein Snap, kein chromium-browser)
if ! command -v google-chrome-stable &> /dev/null && ! command -v google-chrome &> /dev/null; then
  echo "  Installiere Google Chrome Stable..."
  wget -q -O /tmp/google-chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
  apt-get install -y /tmp/google-chrome.deb 2>/dev/null || \
    dpkg -i /tmp/google-chrome.deb; apt-get install -f -y
  rm -f /tmp/google-chrome.deb
  echo "  Chrome: $(google-chrome-stable --version 2>/dev/null || google-chrome --version)"
else
  echo "  Chrome bereits installiert"
fi

# ── 5. Repo klonen / updaten ─────────────────────────────────────────────────
echo "[5/6] Repository..."
mkdir -p "$REMOTION_DIR"

if [ -d "$REMOTION_DIR/.git" ]; then
  echo "  Git pull..."
  cd "$REMOTION_DIR" && git pull
else
  echo "  Git clone..."
  git clone https://github.com/gehirnjoggingde/remotion-render "$REMOTION_DIR"
fi

cd "$REMOTION_DIR"

# .env schreiben
cat > .env << ENVEOF
MINIO_ENDPOINT=${MINIO_ENDPOINT}
MINIO_PUBLIC_URL=${MINIO_ENDPOINT}
MINIO_ACCESS_KEY=${MINIO_ACCESS_KEY}
MINIO_SECRET_KEY=${MINIO_SECRET_KEY}
MINIO_REGION=us-east-1
MINIO_BUCKET=${MINIO_BUCKET}
RENDER_SERVER_PORT=3500
ENVEOF
echo "  .env geschrieben"

# Dependencies
echo "  npm install (Root)..."
npm install --legacy-peer-deps 2>&1 | tail -3

echo "  npm install (render-server)..."
cd render-server && npm install --legacy-peer-deps 2>&1 | tail -3 && cd ..

# Remotion Bundle bauen
echo "  Remotion Bundle bauen (~2 Min)..."
npm run build 2>&1 | tail -5

# ── 6. Server starten ────────────────────────────────────────────────────────
echo "[6/6] PM2 Server starten..."
pm2 stop remotion-render 2>/dev/null || true
pm2 start render-server/server.js --name remotion-render
pm2 save
(pm2 startup 2>/dev/null | tail -1 | bash) 2>/dev/null || true

echo ""
echo "=================================================="
echo "  FERTIG!"
echo "=================================================="
echo ""
echo "  Health check:"
sleep 2
curl -s http://localhost:3500/health && echo ""
echo ""
echo "  Logs: pm2 logs remotion-render"
echo "  MinIO UI: http://$(curl -s ifconfig.me 2>/dev/null || echo 'VPS-IP'):9001"
echo "=================================================="
