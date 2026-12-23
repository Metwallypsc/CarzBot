#!/usr/bin/env bash
# One-command Ubuntu 22.04/24.04 (AMD64 or ARM64) bootstrap for CarzBot Oracle VPS
set -euo pipefail

echo "=== 1. Updating OS & installing Docker + Compose + Tools ==="
export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg ufw fail2ban jq
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

echo "=== 2. Fixing Oracle Cloud default iptables REJECT rule (preserving SSH 22) ==="
# Oracle Ubuntu images ship with a catch-all INPUT REJECT rule in /etc/iptables/rules.v4
# that blocks HTTP/HTTPS even when UFW allows 80/443. Open 80 & 443 before any REJECT rule.
if sudo iptables -L INPUT -n --line-numbers | grep -q "REJECT"; then
  sudo iptables -I INPUT 5 -m state --state NEW -p tcp --dport 80 -j ACCEPT || true
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT || true
  if command -v netfilter-persistent >/dev/null 2>&1; then
    sudo netfilter-persistent save || true
  fi
fi

echo "=== 3. Hardening UFW Firewall (SSH 22 + HTTP 80 + HTTPS 443 ONLY) ==="
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

echo "=== 4. Preparing /opt/carzbot-engine ==="
sudo mkdir -p /opt/carzbot-engine/worker
sudo chown -R "$USER:$USER" /opt/carzbot-engine

echo "=== 5. Bootstrap Complete! ==="
docker --version
docker compose version
