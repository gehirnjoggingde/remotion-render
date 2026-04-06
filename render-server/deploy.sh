#!/bin/bash
# ============================================================
# Remotion Render Server — VPS Deploy Script
# Einmalig ausführen: bash deploy.sh
# ============================================================

set -e

REMOTION_DIR="/var/www/remotion"
NODE_VERSION="20"

echo "=================================================="
echo "  Remotion Render Server Setup"
echo "=================================================="

# 1. Node.js installieren (falls nicht vorhanden)
if ! command -v node &> /dev/null; then
  echo "[1/7] Installiere Node.js $NODE_VERSION..."
  curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
  apt-get install -y nodejs
else
  echo "[1/7] Node.js bereits installiert: $(node --version)"
fi

# 2. PM2 installieren
if ! command -v pm2 &> /dev/null; then
  echo "[2/7] Installiere PM2..."
  npm install -g pm2
else
  echo "[2/7] PM2 bereits installiert"
fi

# 3. Chrome/Chromium für Remotion
echo "[3/7] Installiere Chromium-Abhängigkeiten..."
apt-get install -y \
  chromium-browser \
  libgbm-dev \
  libasound2-dev \
  libatk1.0-dev \
  libatk-bridge2.0-dev \
  libcups2-dev \
  libdbus-1-dev \
  libdrm-dev \
  libxkbcommon-dev \
  libxcomposite-dev \
  libxdamage-dev \
  libxfixes-dev \
  libxrandr-dev \
  libxss-dev \
  libnss3-dev \
  ffmpeg \
  2>/dev/null || true

# 4. Projektordner erstellen und Code kopieren
echo "[4/7] Projektordner vorbereiten..."
mkdir -p $REMOTION_DIR

# Prüfen ob Git-Repo oder manueller Upload
if [ -d "$REMOTION_DIR/.git" ]; then
  echo "  Git pull..."
  cd $REMOTION_DIR && git pull
else
  echo "  WICHTIG: Kopiere dein my-remotion-project nach $REMOTION_DIR"
  echo "  z.B.: scp -r ./my-remotion-project root@DEIN-VPS:$REMOTION_DIR"
  echo ""
  echo "  Danach dieses Script erneut ausführen."
  exit 0
fi

cd $REMOTION_DIR

# 5. Dependencies installieren
echo "[5/7] npm install (Remotion + Render Server)..."
npm install
cd render-server && npm install && cd ..

# 6. Remotion Bundle bauen
echo "[6/7] Remotion Bundle bauen (dauert ~2 Min)..."
npm run build

# 7. .env prüfen
if [ ! -f ".env" ]; then
  echo ""
  echo "⚠️  WICHTIG: .env fehlt!"
  echo "   cp .env.example .env && nano .env"
  echo "   Fülle MINIO_ENDPOINT, MINIO_ACCESS_KEY, MINIO_SECRET_KEY aus"
  echo ""
fi

# 8. PM2 starten
echo "[7/7] Render Server starten..."
pm2 stop remotion-render 2>/dev/null || true
pm2 start render-server/server.js --name remotion-render
pm2 save
pm2 startup 2>/dev/null | tail -1 | bash 2>/dev/null || true

echo ""
echo "=================================================="
echo "  ✅ FERTIG!"
echo "=================================================="
echo "  Render Server läuft auf Port 3500"
echo "  Health check: curl http://localhost:3500/health"
echo "  Logs: pm2 logs remotion-render"
echo "=================================================="
