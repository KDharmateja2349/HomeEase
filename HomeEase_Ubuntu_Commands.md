# HomeEase DevOps Lab – Ubuntu (WSL 2) command guide, Experiments 1 to 10

Use this file when you want to type the commands in the **Ubuntu terminal on your Windows laptop** (WSL 2).
(The other file, `HomeEase_PowerShell_Commands.md`, is the same lab for Windows PowerShell.)

How to use it
* Every grey block is a set of commands. Copy one block, paste it into the Ubuntu terminal, press Enter.
* Lines starting with `#` are comments (explanations). You do not have to type them.
* Do the parts **in order**. Part 0 to Part 2 are done once. Then each experiment has its own part.
* After each experiment there is a **"Screenshot for your report"** line – take that screenshot.
* Variables you must change are written in CAPITAL letters, for example `YOUR_GITHUB_USERNAME`.

> Why Ubuntu/WSL: Linux tools, Jenkins, Docker and Kubernetes all work best on Linux. This guide keeps the whole project inside Ubuntu (`~/HomeEase`), which is much faster and avoids the Windows line-ending and permission problems that appear in your report (Table 5.2).

---

## PART 0 – One-time installation on Windows (PowerShell, "Run as administrator")

Open **PowerShell as Administrator** (Start menu → type PowerShell → right click → Run as administrator) and run:

```powershell
# 1) Ubuntu 24.04 on WSL 2   (restart the laptop if Windows asks you to)
wsl --install -d Ubuntu-24.04

# 2) Docker Desktop (container engine) and VS Code
winget install -e --id Docker.DockerDesktop
winget install -e --id Microsoft.VisualStudioCode
```

Then do these clicks once:
1. Start **Ubuntu 24.04** from the Start menu. Create a Linux username and password (remember it – `sudo` asks for it).
2. Start **Docker Desktop** → Settings → **General**: tick *Use the WSL 2 based engine* → **Resources → WSL integration**: switch **Ubuntu-24.04** ON → *Apply & restart*.
3. Open **VS Code** → Extensions → install **WSL** (by Microsoft).
4. Docker Desktop memory: if you plan to do Experiment 9 (Kubernetes) make sure the laptop has at least 8 GB RAM; close other heavy programs.

From now on, every command in this file is typed in the **Ubuntu terminal** (Start → Ubuntu 24.04) unless it says PowerShell.

---

## PART 1 – Install the tools inside Ubuntu (one time)

```bash
# Update Ubuntu
sudo apt update && sudo apt upgrade -y

# Basic tools + Java 21 (needed by Jenkins) + Maven
sudo apt install -y git curl wget unzip ca-certificates gnupg fontconfig openjdk-21-jdk maven

# Node.js 20 (for running HomeEase from VS Code and for the Jenkinsfile)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Check everything (each command must print a version)
java -version
mvn -version
node -v
npm -v
git --version
docker --version
docker compose version
```

If `docker: command not found` → Docker Desktop is not running or WSL integration (Part 0, step 2) is off. Fix it, then in **PowerShell** run `wsl --shutdown` and open Ubuntu again.

Check that systemd works (Jenkins needs it):

```bash
ps -p 1 -o comm=
# It must print:  systemd
```

If it prints something else (`init`):

```bash
printf "[boot]\nsystemd=true\n" | sudo tee /etc/wsl.conf
# now in PowerShell:  wsl --shutdown     then open Ubuntu again
```

---

## PART 2 – Put the project in Ubuntu and make sure it runs (BEFORE the experiments)

### 2.1 Copy the project from Windows into Ubuntu

Download `HomeEase_Fixed.zip` to your Windows **Downloads** folder first. Replace `YOUR_WINDOWS_USER` with your Windows user name (the folder name under `C:\Users`).

```bash
cd ~
cp /mnt/c/Users/YOUR_WINDOWS_USER/Downloads/HomeEase_Fixed.zip ~/
unzip -o HomeEase_Fixed.zip
cd ~/HomeEase
ls
# you must see: backend  frontend  maven-demo  devops  k8s  ansible  docker-compose.yml  Jenkinsfile ...
```

Open the project in VS Code (works from Ubuntu):

```bash
code .
```

### 2.2 Set your personal values once per terminal window

```bash
export GH_USER="YOUR_GITHUB_USERNAME"        # e.g. Jagannadh-87
export GH_EMAIL="YOUR_EMAIL@gmail.com"
```

### 2.3 Start the whole application with Docker (easiest way)

```bash
cd ~/HomeEase
cp .env.example .env                  # optional settings file (JWT secret, port)
docker compose up --build -d          # first time takes 3-6 minutes (downloads images)
docker compose ps                     # wait until all three show "healthy"
```

Test the backend API and the frontend:

```bash
curl -s http://localhost:5000/api/health ; echo
# {"status":"UP","database":"connected","timestamp":"..."}
curl -s http://localhost:5000/api/info ; echo
curl -s http://localhost:5000/api/services | head -c 300 ; echo

# Test login through the API (this proves backend + database + JWT work)
curl -s -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"customer@homeease.com","password":"customer123"}' ; echo

# Test that the frontend can reach the backend THROUGH Nginx (this is the API integration)
curl -s http://localhost/api/health ; echo
```

Open **http://localhost** in the Windows browser. Log in with the demo buttons:

| Role | Email | Password |
|---|---|---|
| Customer | customer@homeease.com | customer123 |
| Provider | provider@homeease.com | provider123 |
| Admin | admin@homeease.com | admin123 |

Things to try: Customer → Services → Book; AI Assistant → type "my AC is not cooling"; Admin → *DevOps Build Inspector*.

If port 80 is busy: `docker compose down` then `FRONTEND_PORT=3000 docker compose up -d` and open http://localhost:3000.

Stop it when you only want to continue the lab: `docker compose down`

### 2.4 (Optional) Run in VS Code in development mode

Only MongoDB runs in Docker; backend and frontend run from VS Code terminals (Terminal → New Terminal, twice).

```bash
# terminal 0 – database only
cd ~/HomeEase
docker compose down                                  # free the ports if the full stack is running
docker compose -f docker-compose.dev.yml up -d

# terminal 1 – backend
cd ~/HomeEase/backend
npm install
npm test                                              # all tests must pass (no database needed)
npm run dev                                           # "HomeEase API listening on 5000" + "MongoDB connected"

# terminal 2 – frontend
cd ~/HomeEase/frontend
npm install
npm run dev                                           # open http://localhost:5173
```

Stop with `Ctrl + C`, and the database with `docker compose -f docker-compose.dev.yml down`.

---

## EXPERIMENT 1 – Basic Linux commands, user management and file permissions

**Aim:** use basic Linux commands, create a user/group and control file permissions.

### 1A. Files and folders

```bash
whoami                      # my user name
pwd                         # where am I
ls -la                      # list files with details
mkdir -p ~/lab/exp1         # make folders
cd ~/lab/exp1
touch a.txt                 # create an empty file
echo "Hello DevOps" > notes.txt
cat notes.txt               # show a file
cp notes.txt copy.txt       # copy
mv copy.txt renamed.txt     # move / rename
ls -l
head -n 1 notes.txt         # first line
tail -n 1 notes.txt         # last line
grep -rn "Hello" .          # search text inside files
find . -name "*.txt"        # search file names
rm a.txt renamed.txt        # delete files
cd ~
```

### 1B. Users and groups

```bash
id                                         # my user id and groups
groups                                     # my groups

sudo groupadd devteam                      # create a group
sudo useradd -m -s /bin/bash devuser       # create user "devuser" with a home folder
echo 'devuser:Dev@12345' | sudo chpasswd   # set its password (lab only)
sudo usermod -aG devteam devuser           # add the user to the group
id devuser                                 # shows devteam in the groups
getent group devteam                       # members of the group
```

### 1C. File permissions

```bash
cd ~/lab/exp1
echo "secret data" > private.txt
ls -l private.txt                          # -rw-r--r--  (owner rw, group r, others r)

chmod 600 private.txt                      # owner: read+write, nobody else
ls -l private.txt

sudo -u devuser cat private.txt            # "Permission denied"  (devuser is "others")

chmod 644 private.txt                      # everybody can read
sudo -u devuser cat private.txt            # now it works

sudo chown devuser:devteam private.txt     # change owner and group
ls -l private.txt

# make a script executable (this is what the project shell scripts need)
cd ~/HomeEase
chmod 755 devops/*.sh
ls -l devops/
```

### 1D. Processes, disk, memory, services

```bash
ps aux | head -5
top -b -n 1 | head -10
df -h | head -5
free -h
systemctl status docker --no-pager || echo "docker runs in Docker Desktop, not as a Linux service - that is fine"
```

### 1E. Install packages and run the project's own Linux demo script

```bash
sudo apt update
sudo apt install -y tree
tree -L 1 ~/HomeEase
cd ~/HomeEase
bash devops/linux-commands.sh
```

### 1F. Clean up the demo user

```bash
sudo userdel -r devuser
sudo groupdel devteam
rm -rf ~/lab
```

**Screenshot for your report:** 1A + 1C output (`ls -l` before/after `chmod`) and `id devuser`.

---

## EXPERIMENT 2 – Git repository initialization and basic operations

**Aim:** configure Git, create a repository, commit, push to GitHub, pull and view history.

### 2A. Create an empty repository on GitHub (in the browser)
1. Go to https://github.com/new
2. Repository name: `HomeEase` – **Public** – do **not** tick "Add a README" – click **Create repository**.
3. Create a token for pushing: GitHub → your photo → **Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token (classic)** → tick **repo** → Generate → **copy the token** (it is your password for `git push`).

### 2B. Configure Git

```bash
git config --global user.name "$GH_USER"
git config --global user.email "$GH_EMAIL"
git config --global init.defaultBranch main
git config --global core.autocrlf input          # keeps Linux line endings
git config --global credential.helper store      # remembers the token after the first push
git config --global --list
```

### 2C. Initialise the repository and make the first commit

```bash
cd ~/HomeEase
git init -b main
git status                                       # lots of "untracked files"
git add .
git status                                       # files are staged now (node_modules/.env are ignored)
git commit -m "chore: initial HomeEase project"
git log --oneline
git branch -a
```

### 2D. Connect to GitHub and push

```bash
git remote add origin https://github.com/$GH_USER/HomeEase.git
git remote -v
git push -u origin main
# Username: your GitHub user name      Password: paste the TOKEN (not your GitHub password)
```

Refresh the GitHub page – your files are there.

### 2E. Change, commit, push, pull and clone

```bash
cd ~/HomeEase
git checkout -b feature-login
echo "login feature" > devops/login.txt
git add devops/login.txt
git commit -m "Add login feature file"
git diff HEAD~1 --stat
git checkout main
git pull origin main                              # "Already up to date."

# clone = download a second copy of the repository
cd ~
git clone https://github.com/$GH_USER/HomeEase.git HomeEase-clone
cd HomeEase-clone
git log --oneline --graph --all
cd ~/HomeEase
rm -rf ~/HomeEase-clone
```

**Screenshot for your report:** `git config --global --list`, `git commit` output, `git push` output, GitHub repository page, `git log --oneline --graph --all`.

---

## EXPERIMENT 3 – Branching and remote repository management in Git

**Aim:** create/merge branches, resolve a merge conflict, use GitHub (remote branches, pull request, collaborators).

### 3A. Branch and merge (fast-forward)

```bash
cd ~/HomeEase
git checkout main
git merge feature-login                           # fast-forward merge
git log --oneline --graph --all
git branch -d feature-login                       # delete the finished branch
```

### 3B. Create a merge conflict and resolve it

```bash
cd ~/HomeEase
git checkout main

git checkout -b branch-a
echo "line from A" > devops/conflict.txt
git add devops/conflict.txt
git commit -m "A change"

git checkout main
git checkout -b branch-b
echo "line from B" > devops/conflict.txt
git add devops/conflict.txt
git commit -m "B change"

git checkout main
git merge branch-a                                # fast-forward, no problem
git merge branch-b                                # CONFLICT (add/add)
git status                                        # "both added: devops/conflict.txt"
cat devops/conflict.txt                           # you see <<<<<<< ======= >>>>>>> markers
```

Resolve it – choose the final content (here we keep both lines). You can also do this by hand in VS Code: `code devops/conflict.txt`, delete the marker lines, save.

```bash
printf "line from A\nline from B\n" > devops/conflict.txt
cat devops/conflict.txt
git add devops/conflict.txt
git commit -m "Resolve merge conflict"
git log --oneline --graph --all
```

### 3C. Remote repository management

```bash
git push origin main
git push origin branch-a
git branch -r                                     # remote branches
git fetch origin                                  # download remote info without merging
git branch -a
```

### 3D. Pull request on GitHub

```bash
git checkout main
git checkout -b feature/pr-demo
echo "Pull request demo" >> README.md
git add README.md
git commit -m "docs: add pull request demo line"
git push -u origin feature/pr-demo
```

In the browser:
1. Open `https://github.com/YOUR_GITHUB_USERNAME/HomeEase` → click the yellow **Compare & pull request** button (or open `.../compare/main...feature/pr-demo`).
2. Write a title → **Create pull request** → check "No conflicts" → **Merge pull request** → **Confirm merge**.
3. Collaborators: repository → **Settings → Collaborators → Add people** (type a friend's GitHub name).

Bring the merged result back to your laptop:

```bash
git checkout main
git pull origin main
git log --oneline --graph --all
```

**Screenshot for your report:** fast-forward merge, the conflict message, `git status` + resolved commit, `git branch -r`, the Pull Request page (before and after merge).

---

## EXPERIMENT 4 – Build automation using Maven

**Aim:** build, test and package a Java project with Maven (clean → compile → test → package).

### 4A. The project's own Maven module (`maven-demo`)

```bash
cd ~/HomeEase/maven-demo
mvn -version
mvn clean                       # deletes target/
mvn compile                     # compiles src/main/java      -> target/classes
mvn test                        # runs the JUnit tests         -> "Tests run: 3, Failures: 0"
mvn package                     # builds the JAR               -> target/maven-demo-1.0.0.jar
ls -l target/*.jar

# run a class from the JAR (the module is a library, so we name the class)
java -cp target/maven-demo-1.0.0.jar com.homeease.demo.BookingPriceCalculator
# HomeEase Maven demo: Rs.499 service with GST = 588.82

# the whole lifecycle in one line
mvn -B clean package
```

The first run downloads many files ("Downloading from central") – this is normal and only happens once.

### 4B. (As in the report) create a new project from an archetype

```bash
cd ~
mvn archetype:generate -DgroupId=com.homeease -DartifactId=homeease-demo \
    -DarchetypeArtifactId=maven-archetype-quickstart -DinteractiveMode=false
cd ~/homeease-demo
# -D options below make the old archetype template compile on Java 21
MVNOPTS="-Dmaven.compiler.source=17 -Dmaven.compiler.target=17"
mvn clean
mvn compile $MVNOPTS
mvn test $MVNOPTS
mvn package $MVNOPTS
java -cp target/homeease-demo-1.0-SNAPSHOT.jar com.homeease.App       # Hello World!
```

**Screenshot for your report:** `mvn test` (Tests run: 3), `mvn package` (BUILD SUCCESS), `ls target`, the Hello World output.

---

## EXPERIMENT 5 – Continuous Integration using Jenkins (install, freestyle job, Git integration)

**Aim:** install Jenkins, create a freestyle job that pulls the code from GitHub and builds it with Maven.

### 5A. Push the latest project to GitHub (Jenkins builds what is on GitHub)

```bash
cd ~/HomeEase
git checkout main
git status
git push origin main
```

### 5B. Install Jenkins (Java 21 is required – your report, section 4.5)

```bash
cd ~/HomeEase
bash devops/setup-jenkins-host.sh
```

(What the script does: installs Java 21, adds the official Jenkins apt repository with the 2026 key, installs Jenkins, starts it and prints the first admin password.)

Check it:

```bash
sudo systemctl status jenkins --no-pager        # "active (running)"
java -version                                    # must say 21
```

If Jenkins says it failed because of Java: `sudo update-alternatives --config java` (choose Java 21), then
`sudo systemctl reset-failed jenkins && sudo systemctl restart jenkins`

Get the password again whenever you need it:

```bash
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```

### 5C. First start in the browser
1. Open **http://localhost:8080** in the Windows browser.
2. Paste the password → **Install suggested plugins** → create your admin user → **Save and Finish**.

### 5D. Create the freestyle job
1. **New Item** → name `HomeEase-Freestyle` → **Freestyle project** → OK.
2. **Source Code Management → Git**: Repository URL `https://github.com/YOUR_GITHUB_USERNAME/HomeEase.git`, Branch `*/main`. (Public repository → no credentials needed.)
3. **Build Triggers → Poll SCM**, schedule `H/5 * * * *` (checks GitHub about every 5 minutes).
4. **Build Steps → Add build step → Execute shell**:
   ```
   cd maven-demo
   mvn -B clean package
   ```
5. **Post-build Actions → Archive the artifacts**: `maven-demo/target/*.jar`
6. **Save** → **Build Now** → click build **#1** → **Console Output** → `Finished: SUCCESS`.

To see the "Poll SCM" trigger work, change something and push:

```bash
cd ~/HomeEase
echo "ci test" >> devops/ci-test.txt
git add . && git commit -m "ci: trigger Jenkins" && git push origin main
# wait up to 5 minutes -> a new build appears by itself
```

**Screenshot for your report:** Jenkins service active, SCM settings, Poll SCM schedule, build step + archive, build result with the JAR, console output.

---

## EXPERIMENT 6 – CI pipeline implementation using Jenkins Pipeline and Jenkinsfile

**Aim:** write a declarative pipeline (checkout → build → test → package → archive) and send an e-mail with the result.

### 6A. Configure e-mail (Gmail)
1. Google account → **Security → 2-Step Verification** (turn on) → **App passwords** → create one named "jenkins" → copy the 16-character password.
2. Jenkins → **Manage Jenkins → System**:
   * *Jenkins Location* → **System Admin e-mail address**: `YOUR_EMAIL@gmail.com`
   * *E-mail Notification* → **SMTP server**: `smtp.gmail.com` → **Advanced** → tick *Use SMTP Authentication* (user = your Gmail, password = the app password) → tick *Use SSL* → **SMTP Port** `465`
   * Tick **Test configuration by sending test e-mail** → enter your address → **Test configuration** → "Email was successfully sent".
   * **Save**. (Not saving is exactly why build #1 failed with `localhost:25` in your report.)

### 6B. Put your GitHub name and e-mail into the pipeline file

The file `devops/Jenkinsfile.maven` is the pipeline (Checkout, Build, Test, Package, then archive + e-mail).

```bash
cd ~/HomeEase
sed -i "s/<YOUR_GITHUB_USERNAME>/$GH_USER/; s/YOUR_EMAIL@gmail.com/$GH_EMAIL/g" devops/Jenkinsfile.maven
grep -n "github.com\|mail to" devops/Jenkinsfile.maven       # check the values
git add devops/Jenkinsfile.maven
git commit -m "ci: pipeline with my repo and e-mail"
git push origin main
cat devops/Jenkinsfile.maven                                   # you can copy it into Jenkins, see 6C
```

### 6C. Create the pipeline job
1. **New Item** → name `HomeEase-Pipeline` → **Pipeline** → OK.
2. **Pipeline → Definition → Pipeline script from SCM** → SCM **Git** → repository URL `https://github.com/YOUR_GITHUB_USERNAME/HomeEase.git` → Branch `*/main` → **Script Path** `devops/Jenkinsfile.maven` → Save.
   (Alternative, as in the report: Definition *Pipeline script* and paste the content of the file.)
3. **Build Now**. Open the build → **Stage View / Console Output**. The e-mail "SUCCESS: HomeEase-Pipeline #1" arrives in Gmail; the JUnit result shows "Tests (no failures)".

### 6D. Show that the pipeline fails when a test fails (for the viva)

```bash
cd ~/HomeEase/maven-demo
sed -i 's/588.82/999.99/' src/test/java/com/homeease/demo/BookingPriceCalculatorTest.java
grep -n "999.99" src/test/java/com/homeease/demo/BookingPriceCalculatorTest.java || echo "(the number in your test is different - edit any expected value in the test file by hand)"
git add . && git commit -m "test: break a test on purpose" && git push origin main
# Build Now in Jenkins -> Test stage turns red, you receive a FAILED e-mail

# repair it
git revert --no-edit HEAD
git push origin main
```

### 6E. (Bonus) The full CI/CD `Jenkinsfile` in the project root
It runs backend tests, builds the frontend, runs Maven, builds Docker images, deploys with Docker Compose and checks the health. It needs Docker for the `jenkins` user:

```bash
sudo usermod -aG docker jenkins && sudo systemctl restart jenkins
sudo -u jenkins docker ps            # must work without "permission denied"
```

Then in Jenkins: **Manage Jenkins → Credentials → Global → Add Credentials** → *Secret text* → ID `homeease-jwt-secret`, secret = any long random text. New Item `HomeEase` (Pipeline from SCM, Script Path `Jenkinsfile`). This bonus needs Docker Engine **inside** Ubuntu (not only Docker Desktop); if it complains, the 6A–6D pipeline is what the lab requires.

**Screenshot for your report:** SMTP test success, the pipeline script, Stage View with all stages green, console `Finished: SUCCESS`, the e-mail in Gmail.

---

## EXPERIMENT 7 – Containerizing the Flask/Node application using Docker

> Your project is a MERN app, so the "application" being containerized is **HomeEase (Node.js backend + React/Nginx frontend)**. The steps are the same as for a Flask app: write a Dockerfile, build an image, run a container.

**Aim:** build images from Dockerfiles, run and manage containers.

First look at the two Dockerfiles (multi-stage = small final image):

```bash
cd ~/HomeEase
docker compose down                       # stop the compose stack if it is running
cat backend/Dockerfile
cat frontend/Dockerfile
```

### 7A. Check Docker

```bash
docker --version
docker run hello-world                    # "Hello from Docker!"
docker images
docker ps -a
```

### 7B. Build the images

```bash
docker build -t homeease/backend:1 ./backend
docker build -t homeease/frontend:1 ./frontend
docker images | grep homeease
docker history homeease/backend:1
docker tag homeease/backend:1 homeease/backend:latest
```

### 7C. Run and manage a container

```bash
docker run -d --name test-be -p 5001:5000 homeease/backend:1
sleep 5
docker ps
docker logs test-be                       # it keeps retrying MongoDB: there is no database in this single container
curl -s http://localhost:5001/api/health ; echo     # {"status":"DEGRADED","database":"disconnected",...}  <- expected
docker exec test-be node -v               # v20.x
docker stats --no-stream test-be
docker stop test-be
docker rm test-be
docker ps -a
```

All of 7A–7C in one go: `bash devops/docker-commands.sh week7`

### 7D. (Optional) Make the single container work by giving it a database

```bash
docker network create homeease-lab
docker run -d --name lab-mongo --network homeease-lab mongo:7
docker run -d --name lab-be --network homeease-lab -p 5002:5000 -e MONGO_URI=mongodb://lab-mongo:27017/homeease homeease/backend:1
sleep 15
curl -s http://localhost:5002/api/health ; echo     # UP / connected
docker rm -f lab-be lab-mongo
docker network rm homeease-lab
```

Keep the two images (`homeease/backend:1`, `homeease/frontend:1`) – Experiment 9 uses them.

**Screenshot for your report:** `docker --version` + hello-world, `docker build` output, `docker images`, `docker ps`, `docker exec ... node -v`, `docker stats`.

---

## EXPERIMENT 8 – Multi-container deployment using Docker Compose

**Aim:** run frontend + backend + MongoDB together with one command.

```bash
cd ~/HomeEase
cat docker-compose.yml                    # 3 services, 1 network, 1 volume, health checks
docker compose config --quiet && echo "compose file is valid"

docker compose up --build -d
docker compose ps                         # mongo -> backend -> frontend, all "healthy"
sleep 15
curl -s http://localhost:5000/api/health ; echo
curl -s http://localhost:5000/api/info ; echo
curl -s -o /dev/null -w "frontend HTTP %{http_code}\n" http://localhost/
docker inspect --format '{{.Name}} -> {{.State.Health.Status}}' homeease-mongo homeease-backend homeease-frontend
docker compose logs --tail=15 backend
docker volume ls
docker network ls
```

Open **http://localhost** in the browser – the HomeEase landing page.

### 8B. Prove that the data survives (persistent volume)

1. In the app: log in as customer → book any service.
2. Then:

```bash
docker compose down                       # removes containers + network, KEEPS the volume
docker volume ls | grep homeease
docker compose up -d
sleep 20
curl -s http://localhost:5000/api/health ; echo
```

3. Log in again – your booking is still there.

```bash
# only when you want to delete all data too:
# docker compose down -v
```

All of this in one go: `bash devops/docker-commands.sh week8`

**Screenshot for your report:** `docker compose ps` (3 healthy), health + info JSON, the website, volumes/networks, the down/up test.

---

## EXPERIMENT 9 – Kubernetes deployment and scaling

**Aim:** deploy HomeEase to a Kubernetes cluster (Minikube), expose it, scale it, self-heal, rolling update and autoscale.

### 9A. Install kubectl and Minikube (one time)

```bash
cd ~
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl
rm kubectl
kubectl version --client

curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube
rm minikube-linux-amd64
minikube version
```

### 9B. Start the cluster and load the images

```bash
cd ~/HomeEase
docker compose down                                   # free memory
minikube start --driver=docker --cpus=2 --memory=3072
kubectl get nodes                                     # STATUS Ready

# the images from Experiment 7 must exist; if not, build them again
docker images | grep homeease || { docker build -t homeease/backend:1 ./backend && docker build -t homeease/frontend:1 ./frontend; }

minikube image load homeease/backend:1
minikube image load homeease/frontend:1
minikube image ls | grep homeease
```

### 9C. Deploy

```bash
cd ~/HomeEase
kubectl apply -f k8s/00-namespace.yaml

# the JWT secret lives in a Kubernetes Secret (not in a file)
kubectl create secret generic homeease-secret -n homeease \
  --from-literal=JWT_SECRET="$(head -c 32 /dev/urandom | base64 | tr -d '/+=')"

kubectl apply -f k8s/10-mongo.yaml
kubectl apply -f k8s/20-backend.yaml
kubectl apply -f k8s/30-frontend.yaml

kubectl get all -n homeease
kubectl get pods -n homeease -w            # wait until all pods are 1/1 Running, then press Ctrl+C
kubectl get pvc -n homeease                # mongo-pvc is Bound
kubectl logs -n homeease deploy/backend --tail=10      # "MongoDB connected" + "Seed complete"
```

### 9D. Open the application

```bash
kubectl port-forward -n homeease svc/frontend 8081:80
# keep this terminal open and browse to  http://localhost:8081   (Ctrl+C stops it)
```

Open a **second Ubuntu terminal** for the next commands.

```bash
curl -s http://localhost:8081/api/health ; echo        # goes browser-port -> Nginx pod -> backend service -> pod -> MongoDB
```

### 9E. Scaling

```bash
kubectl scale deployment backend  -n homeease --replicas=3
kubectl scale deployment frontend -n homeease --replicas=3
kubectl get pods -n homeease -o wide
kubectl get deployment -n homeease
kubectl scale deployment backend -n homeease --replicas=1        # scale down again
```

### 9F. Self-healing (Kubernetes replaces a dead pod)

```bash
kubectl get pods -n homeease -l app=frontend
kubectl delete pod -n homeease -l app=frontend --wait=false
kubectl get pods -n homeease -l app=frontend -w                  # new pods appear by themselves, Ctrl+C
```

### 9G. Rolling update and rollback

```bash
cd ~/HomeEase
docker tag homeease/backend:1 homeease/backend:2
minikube image load homeease/backend:2
kubectl set image deployment/backend backend=homeease/backend:2 -n homeease
kubectl rollout status deployment/backend -n homeease
kubectl rollout history deployment/backend -n homeease
kubectl rollout undo deployment/backend -n homeease              # go back to version 1
kubectl rollout status deployment/backend -n homeease
```

### 9H. Autoscaling (HPA)

```bash
minikube addons enable metrics-server
sleep 60
kubectl top pods -n homeease                                     # if it says "metrics not available", wait 1 more minute
kubectl apply -f k8s/40-hpa.yaml
kubectl get hpa -n homeease
```

Generate load (this terminal keeps running; press Ctrl+C to stop it):

```bash
kubectl run load -n homeease --rm -i --tty --image=busybox:1.36 --restart=Never -- \
  /bin/sh -c "while true; do wget -q -O- http://backend:5000/api/services > /dev/null; done"
```

In another terminal watch the pods being added (this can take 1 to 3 minutes; if the CPU stays low, run the load command from two terminals):

```bash
kubectl get hpa -n homeease -w
kubectl get pods -n homeease
```

### 9I. Clean up

```bash
kubectl delete namespace homeease        # removes everything created above
minikube stop                            # (minikube delete  removes the cluster completely)
```

**Screenshot for your report:** `kubectl get nodes`, `kubectl get all -n homeease`, the website on port 8081, `kubectl scale` + `get pods`, the rollout history, `kubectl get hpa`.

---

## EXPERIMENT 10 – Configuration management using Ansible

**Aim:** write an inventory and playbooks that configure this machine and deploy HomeEase – the same result every time (idempotent).

### 10A. Install Ansible

```bash
sudo apt update
sudo apt install -y ansible
ansible --version
```

### 10B. Inventory and ad-hoc commands

```bash
cd ~/HomeEase/ansible
cat inventory.ini
ansible all -m ping                                              # "pong"
ansible homeease -m command -a "uptime"
ansible homeease -m command -a "whoami"
ansible homeease -m setup -a "filter=ansible_distribution*"      # facts about the machine
ansible homeease -m file -a "path=/tmp/ansible-demo state=directory"
ansible homeease -m copy -a "dest=/tmp/ansible-demo/hello.txt content='Hello Ansible'"
cat /tmp/ansible-demo/hello.txt
```

### 10C. Playbook 1 – configure the machine

```bash
cd ~/HomeEase/ansible
cat playbook-setup.yml
ansible-playbook playbook-setup.yml --syntax-check
ansible-playbook playbook-setup.yml --check --ask-become-pass    # dry run: shows what WOULD change
ansible-playbook playbook-setup.yml --ask-become-pass            # real run (type your Ubuntu password)
cat /opt/homeease/homeease.conf
```

Run it a **second time** – every task says `ok` and `changed=0`. That is *idempotency* (Ansible only changes what is different):

```bash
ansible-playbook playbook-setup.yml --ask-become-pass
```

### 10D. Playbook 2 – deploy HomeEase with Docker Compose

```bash
cd ~/HomeEase/ansible
cat playbook-deploy.yml
ansible-playbook playbook-deploy.yml --syntax-check
ansible-playbook playbook-deploy.yml
curl -s http://localhost:5000/api/health ; echo
docker compose -f ../docker-compose.yml ps
```

(Docker Desktop must be running. If Kubernetes still uses the ports, run `minikube stop` first.)

### 10E. Stop everything

```bash
ansible-playbook playbook-cleanup.yml
ansible homeease -m file -a "path=/tmp/ansible-demo state=absent"
```

**Screenshot for your report:** `ansible all -m ping`, the playbook output with the PLAY RECAP (`changed` first time, `changed=0` second time), the health JSON from the deploy playbook.

---

## TROUBLESHOOTING (problems from your report and a few more)

| Message / problem | Cause | Fix |
|---|---|---|
| `docker: command not found` in Ubuntu | Docker Desktop is closed or WSL integration is off | Start Docker Desktop → Settings → Resources → WSL integration → Ubuntu ON; PowerShell `wsl --shutdown`; reopen Ubuntu |
| `mvn: JAVA_HOME is not defined correctly` | Java not installed | `sudo apt install -y openjdk-21-jdk maven` |
| `git: detected dubious ownership` | project is on `/mnt/c` | keep the project in `~/HomeEase`, or `git config --global --add safe.directory '*'` |
| `git status` shows lots of modified files | line endings differ | `git config --global core.autocrlf input` |
| Jenkins will not start (Java error) | needs Java 21 | `sudo apt install -y openjdk-21-jdk`, `sudo update-alternatives --config java`, `sudo systemctl restart jenkins` |
| `localhost:8080` does not open | Jenkins stopped (WSL was shut down) | `sudo systemctl start jenkins` |
| Pipeline mail step: `Connection refused localhost:25` | SMTP settings not saved | Do 6A again and press **Save** |
| `permission denied ... docker.sock` inside Jenkins | `jenkins` user not in docker group | `sudo usermod -aG docker jenkins && sudo systemctl restart jenkins` |
| Port 80 / 5000 / 27017 already in use | another program uses it | `FRONTEND_PORT=3000 docker compose up -d`, or stop the other program (`docker ps`, `docker compose down`) |
| Backend log: `Could not connect to MongoDB` (dev mode) | MongoDB not started | `docker compose -f docker-compose.dev.yml up -d` |
| `ansible.cfg ... world writable directory, ignoring` | project is on `/mnt/c` | use the copy in `~/HomeEase` |
| `minikube start` says not enough memory | Docker Desktop memory limit | create `C:\Users\YOUR_WINDOWS_USER\.wslconfig` with `[wsl2]` and `memory=6GB`, run `wsl --shutdown` in PowerShell, or use `--memory=2200` |
| `kubectl` pods `ImagePullBackOff` | image not loaded into Minikube | `minikube image load homeease/backend:1` (and frontend), then `kubectl rollout restart deployment -n homeease` |
| `kubectl top` / HPA shows `<unknown>` | metrics-server not ready | `minikube addons enable metrics-server`, wait 2 minutes |
| `bash: $'\r': command not found` | script has Windows line endings | `sed -i 's/\r$//' devops/*.sh` |
| Everything is slow | project on `/mnt/c` or low RAM | keep it in `~/HomeEase`; give Docker Desktop more memory |

## Quick reset (start the lab again from zero)

```bash
cd ~/HomeEase
docker compose down -v
kubectl delete namespace homeease 2>/dev/null
minikube delete 2>/dev/null
docker system prune -f
```
