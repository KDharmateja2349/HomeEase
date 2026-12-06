#!/usr/bin/env bash
# Ubuntu 22.04/24.04 (also WSL 2 with systemd): installs Java 21, Jenkins LTS, Maven, Git, curl.
# Docker is NOT installed here: on Windows/WSL use Docker Desktop (WSL integration). On a real Ubuntu server use: curl -fsSL https://get.docker.com | sudo sh
# Jenkins (2.5xx+) needs Java 21 or newer.
set -e
sudo apt-get update
sudo apt-get install -y fontconfig openjdk-21-jdk maven git curl wget ca-certificates gnupg
sudo mkdir -p /etc/apt/keyrings
sudo wget -O /etc/apt/keyrings/jenkins-keyring.asc https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key
echo "deb [signed-by=/etc/apt/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" | sudo tee /etc/apt/sources.list.d/jenkins.list > /dev/null
sudo apt-get update && sudo apt-get install -y jenkins
# Let the jenkins user use Docker (only if the docker group exists), then restart so it applies
if getent group docker > /dev/null; then sudo usermod -aG docker jenkins; fi
sudo systemctl enable --now jenkins
sudo systemctl restart jenkins
echo "Initial admin password:"; sudo cat /var/lib/jenkins/secrets/initialAdminPassword
echo "Open http://localhost:8080"
