#!/usr/bin/env bash
# Week 7 / Week 8 helper:  bash devops/docker-commands.sh week7   |   bash devops/docker-commands.sh week8
# Run it from the project root (the folder that contains docker-compose.yml).
set -e
case "${1:-}" in
  week7)
    docker --version
    docker build -t homeease/backend:1 ./backend
    docker build -t homeease/frontend:1 ./frontend
    docker images | grep homeease
    docker history homeease/backend:1
    docker tag homeease/backend:1 homeease/backend:latest
    # backend alone has no database, so it reports "DEGRADED" on /api/health - that is expected here
    docker run -d --name test-be -p 5001:5000 homeease/backend:1
    sleep 5
    docker ps
    docker logs test-be
    docker exec test-be node -v
    docker stats --no-stream test-be
    docker stop test-be
    docker rm test-be
    echo "Images are kept (Kubernetes uses homeease/backend:1 and homeease/frontend:1). Remove later with: docker rmi homeease/backend:1 homeease/frontend:1"
    ;;
  week8)
    docker compose config --quiet && echo "compose file OK"
    docker compose up --build -d
    docker compose ps
    sleep 15
    curl -s http://localhost:5000/api/health; echo
    curl -s http://localhost:5000/api/info; echo
    docker inspect --format '{{.Name}} -> {{.State.Health.Status}}' homeease-mongo homeease-backend homeease-frontend
    docker compose logs --tail=15 backend
    docker volume ls
    docker network ls
    ;;
  *) echo "usage: bash devops/docker-commands.sh week7|week8"; exit 1 ;;
esac
