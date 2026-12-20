#!/usr/bin/env bash
# ==============================================================================
# CarboxMol Scientific Society (CMSS) — Self-Hosted Jitsi Meet SFU Installer
# Optimized for 100+ Concurrent Students on Oracle Cloud Always Free (ARM64)
# OR any Ubuntu 22.04 / 24.04 VPS (Hetzner, DigitalOcean, Contabo, etc.)
#
# Usage:
#   sudo bash setup_cmss_jitsi_server.sh <YOUR_DOMAIN> <YOUR_EMAIL>
# Example:
#   sudo bash setup_cmss_jitsi_server.sh cmss-meet.duckdns.org suleyman.hacizade1@gmail.com
# ==============================================================================
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"

if [ -z "$DOMAIN" ] || [ -z "$EMAIL" ]; then
  echo "Usage: sudo bash $0 <YOUR_DOMAIN> <YOUR_EMAIL>"
  echo "Example: sudo bash $0 cmss-meet.duckdns.org suleyman.hacizade1@gmail.com"
  exit 1
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "[CMSS Jitsi] ERROR: Please run as root (sudo bash $0 ...)" >&2
  exit 1
fi

ARCH="$(uname -m)"
echo "=================================================================="
echo "  CMSS BioMeet Pro — Self-Hosted Jitsi SFU Installer (100+ Users)"
echo "  Domain : ${DOMAIN}"
echo "  Email  : ${EMAIL}"
echo "  Arch   : ${ARCH}"
echo "=================================================================="

# 1. Detect Public IPv4 (critical for Oracle Cloud / NAT VMs)
PUBLIC_IP="$(curl -4 -sS --max-time 8 https://api.ipify.org || curl -4 -sS --max-time 8 https://ifconfig.me || true)"
if [ -z "$PUBLIC_IP" ]; then
  echo "[CMSS Jitsi] ERROR: Could not detect server Public IPv4 address." >&2
  exit 1
fi
echo "[CMSS Jitsi] Detected Public IPv4: ${PUBLIC_IP}"

# 2. Check DNS resolution before requesting Let's Encrypt certificate
DNS_IP="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1; exit}' || true)"
if [ -z "$DNS_IP" ]; then
  echo "[CMSS Jitsi] WARNING: DNS for '${DOMAIN}' did not resolve yet!"
  echo "  Make sure your A record points '${DOMAIN}' -> '${PUBLIC_IP}' before continuing."
  read -r -p "Continue anyway? [y/N]: " ans
  [[ "${ans:-N}" =~ ^[Yy]$ ]] || exit 1
elif [ "$DNS_IP" != "$PUBLIC_IP" ]; then
  echo "[CMSS Jitsi] WARNING: '${DOMAIN}' resolves to '${DNS_IP}', but this VM's Public IP is '${PUBLIC_IP}'."
  read -r -p "Continue anyway? [y/N]: " ans
  [[ "${ans:-N}" =~ ^[Yy]$ ]] || exit 1
else
  echo "[CMSS Jitsi] DNS verified: ${DOMAIN} -> ${PUBLIC_IP}"
fi

# 3. Install base dependencies & Docker Engine + Docker Compose v2
echo "[CMSS Jitsi] Installing system tools & Docker..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg lsb-release git jq iptables-persistent

if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor --yes -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

# 4. Open Firewall Ports (Fixes Oracle Cloud hidden iptables REJECT rule!)
echo "[CMSS Jitsi] Configuring firewall ports (80/tcp, 443/tcp, 10000/udp, 3478/udp, 5349/tcp)..."
add_iptables_allow() {
  local proto="$1"
  local port="$2"
  if ! iptables -C INPUT -p "$proto" --dport "$port" -j ACCEPT 2>/dev/null; then
    iptables -I INPUT 1 -p "$proto" --dport "$port" -j ACCEPT
  fi
}
add_iptables_allow tcp 80
add_iptables_allow tcp 443
add_iptables_allow tcp 5349
add_iptables_allow udp 3478
add_iptables_allow udp 10000
netfilter-persistent save >/dev/null 2>&1 || true

if command -v ufw >/dev/null 2>&1 && ufw status | grep -qi "Status: active"; then
  ufw allow 80/tcp >/dev/null
  ufw allow 443/tcp >/dev/null
  ufw allow 5349/tcp >/dev/null
  ufw allow 3478/udp >/dev/null
  ufw allow 10000/udp >/dev/null
fi

# 5. Fetch official jitsi/docker-jitsi-meet latest stable release
INSTALL_DIR="/opt/cmss-jitsi"
CFG_DIR="/opt/cmss-jitsi-cfg"
mkdir -p "$INSTALL_DIR" "$CFG_DIR"

echo "[CMSS Jitsi] Downloading official latest stable jitsi/docker-jitsi-meet..."
LATEST_TAG="$(curl -fsSL https://api.github.com/repos/jitsi/docker-jitsi-meet/releases/latest | jq -r '.tag_name' || true)"
if [ -d "$INSTALL_DIR/.git" ]; then
  git -C "$INSTALL_DIR" fetch --tags -q
else
  git clone -q https://github.com/jitsi/docker-jitsi-meet.git "$INSTALL_DIR"
fi
if [ -n "$LATEST_TAG" ] && [ "$LATEST_TAG" != "null" ]; then
  git -C "$INSTALL_DIR" checkout -q "$LATEST_TAG"
  echo "[CMSS Jitsi] Checked out stable release: ${LATEST_TAG}"
fi

cd "$INSTALL_DIR"
if [ ! -f .env ]; then
  cp env.example .env
  ./gen-passwords.sh
fi

set_env() {
  local key="$1"
  local val="$2"
  if grep -qE "^#?${key}=" .env; then
    sed -i -E "s|^#?${key}=.*|${key}=${val}|" .env
  else
    echo "${key}=${val}" >> .env
  fi
}

# 6. Configure .env for CMSS BioMeet Pro (HTTPS + Let's Encrypt + Oracle NAT + Zero-Login Guests)
set_env "CONFIG" "$CFG_DIR"
set_env "HTTP_PORT" "80"
set_env "HTTPS_PORT" "443"
set_env "TZ" "Asia/Baku"
set_env "PUBLIC_URL" "https://${DOMAIN}"
set_env "JVB_ADVERTISE_IPS" "${PUBLIC_IP}"
set_env "JVB_PORT" "10000"
set_env "ENABLE_LETSENCRYPT" "1"
set_env "LETSENCRYPT_DOMAIN" "${DOMAIN}"
set_env "LETSENCRYPT_EMAIL" "${EMAIL}"
set_env "ENABLE_HTTP_REDIRECT" "1"
set_env "DISABLE_HTTPS" "0"
set_env "ENABLE_AUTH" "0"
set_env "ENABLE_GUESTS" "1"
set_env "ENABLE_WELCOME_PAGE" "0"
set_env "ENABLE_CLOSE_PAGE" "0"
set_env "ENABLE_PREJOIN_PAGE" "0"
set_env "ENABLE_LOBBY" "0"
set_env "ENABLE_NO_AUDIO_SIGNAL" "0"
set_env "ENABLE_NOISY_MIC_DETECTION" "1"
set_env "ENABLE_P2P" "0"
set_env "JVB_ENABLE_APIS" "rest,colibri"

mkdir -p "$CFG_DIR"/{web/crontabs,transcripts,prosody/config,prosody/plugins,jicofo,jvb,jigasi,jibri}

# 7. Write 100-Student Lecture Optimizations (custom-config.js appended cleanly by jitsi/web)
cat > "${CFG_DIR}/web/custom-config.js" <<'EOF'
// CMSS BioMeet Pro — 100+ Student Academic Lecture Optimizations
config.channelLastN = 4;
config.startWithAudioMuted = true;
config.startWithVideoMuted = true;
config.prejoinConfig = { enabled: false };
config.disableDeepLinking = true;
config.enableWelcomePage = false;
config.enableClosePage = false;
config.disableThirdPartyRequests = true;
config.defaultLanguage = 'az';
config.p2p = { enabled: false };
config.resolution = 720;
config.constraints = {
  video: {
    height: { ideal: 720, max: 720, min: 180 }
  }
};
config.disableSimulcast = false;
config.enableLayerSuspension = true;
config.desktopSharingFrameRate = { min: 5, max: 15 };
config.toolbarButtons = [
  'microphone', 'camera', 'desktop', 'chat', 'raisehand',
  'participants-pane', 'tileview', 'fullscreen', 'settings',
  'select-background', 'hangup'
];
EOF

# 8. Write Clean CMSS Branding Overrides (custom-interface_config.js)
cat > "${CFG_DIR}/web/custom-interface_config.js" <<'EOF'
// CMSS BioMeet Pro — Clean Academic Branding (No Third-Party Watermarks)
interfaceConfig.APP_NAME = 'CarboxMol BioMeet Pro (CMSS)';
interfaceConfig.NATIVE_APP_NAME = 'CMSS BioMeet';
interfaceConfig.PROVIDER_NAME = 'CarboxMol Scientific Society (CMSS)';
interfaceConfig.SHOW_JITSI_WATERMARK = false;
interfaceConfig.SHOW_WATERMARK_FOR_GUESTS = false;
interfaceConfig.SHOW_BRAND_WATERMARK = false;
interfaceConfig.SHOW_POWERED_BY = false;
interfaceConfig.MOBILE_APP_PROMO = false;
interfaceConfig.HIDE_INVITE_MORE_HEADER = true;
interfaceConfig.DEFAULT_BACKGROUND = '#020617';
EOF

# 9. Increase UDP receive/send kernel buffers for smooth 100-student SFU routing
cat > /etc/sysctl.d/99-cmss-jitsi-udp.conf <<'EOF'
net.core.rmem_max=10485760
net.core.wmem_max=10485760
net.core.netdev_max_backlog=5000
EOF
sysctl --system >/dev/null 2>&1 || true

# 10. Start Jitsi Meet SFU Stack
echo "[CMSS Jitsi] Pulling multi-arch images and starting Jitsi SFU stack..."
docker compose pull -q
docker compose up -d

echo "[CMSS Jitsi] Waiting 15s for Let's Encrypt SSL & services to initialize..."
sleep 15
docker compose ps

echo ""
echo "=================================================================="
echo "  CMSS Jitsi SFU Installation Complete!"
echo "  Test URL : https://${DOMAIN}/external_api.js"
echo "  Live Room: https://${DOMAIN}/CMSS-Test-Room"
echo ""
echo "  IMPORTANT (Oracle Cloud Users):"
echo "  Ensure your Oracle VCN Security List has Ingress Rules open for:"
echo "    - TCP 80    (0.0.0.0/0)"
echo "    - TCP 443   (0.0.0.0/0)"
echo "    - UDP 10000 (0.0.0.0/0)  <-- REQUIRED for video/audio!"
echo ""
echo "  Once https://${DOMAIN} opens cleanly, tell Antigravity your"
echo "  domain name so BioMeet embeds it seamlessly inside cmss-org.github.io!"
echo "=================================================================="
