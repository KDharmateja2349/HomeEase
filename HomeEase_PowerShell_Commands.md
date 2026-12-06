# HomeEase DevOps Lab – Windows PowerShell command guide, Experiments 1 to 10

Use this file when you want to type the commands in **Windows PowerShell** (no Ubuntu needed, except for Experiment 10).
(The other file, `HomeEase_Ubuntu_Commands.md`, is the same lab for the Ubuntu/WSL terminal.)

How to use it
* Every grey block is a set of commands. Copy one block, paste it into PowerShell, press Enter.
* Lines starting with `#` are comments. You do not have to type them.
* Do the parts **in order**. Part 0 to Part 2 are done once. Each experiment then has its own part.
* After each experiment there is a **"Screenshot for your report"** line.
* Words in CAPITAL letters such as `YOUR_GITHUB_USERNAME` are for you to replace.

Important PowerShell rules used in this file
* Use **Windows PowerShell** (blue window) or PowerShell 7 – both work. Commands are written so they work in the older Windows PowerShell 5.1 too (no `&&`).
* `curl` in PowerShell is a different command. This guide always writes **`curl.exe`**.
* Maven options with dots are written in quotes, for example `"-DskipTests"`. Without quotes PowerShell breaks them.
* The Windows line `echo "text" > file` saves UTF-16 and Git then thinks the file is binary (this happened in your report, section 4.3). This guide uses `Set-Content -Encoding utf8` instead.

---

## PART 0 – One-time installation (PowerShell as Administrator)

Open **PowerShell as Administrator** (Start → type PowerShell → right click → *Run as administrator*).

```powershell
# allow npm.ps1 / scripts to run for your user
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force

# tools (if one says "No package found", run:  winget search NAME  and use the id it shows)
winget install -e --id Git.Git
winget install -e --id EclipseAdoptium.Temurin.21.JDK
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Docker.DockerDesktop
winget install -e --id Microsoft.VisualStudioCode
winget install -e --id Kubernetes.kubectl
winget install -e --id Kubernetes.minikube
```

Maven is not in winget, so install it by hand (this also sets `JAVA_HOME`). It is set for the **whole computer** (Machine) so that the Jenkins Windows service can find it too.

```powershell
# Java home
$jdk = (Get-ChildItem 'C:\Program Files\Eclipse Adoptium' -Directory | Where-Object Name -like 'jdk-21*' | Select-Object -First 1).FullName
$jdk
[Environment]::SetEnvironmentVariable('JAVA_HOME', $jdk, 'Machine')

# Maven 3.9.9
New-Item -ItemType Directory -Force C:\tools | Out-Null
Invoke-WebRequest https://archive.apache.org/dist/maven/maven-3/3.9.9/binaries/apache-maven-3.9.9-bin.zip -OutFile "$env:TEMP\maven.zip"
Expand-Archive "$env:TEMP\maven.zip" -DestinationPath C:\tools -Force
[Environment]::SetEnvironmentVariable('MAVEN_HOME', 'C:\tools\apache-maven-3.9.9', 'Machine')
$machinePath = [Environment]::GetEnvironmentVariable('Path', 'Machine')
[Environment]::SetEnvironmentVariable('Path', "$machinePath;C:\tools\apache-maven-3.9.9\bin", 'Machine')
```

Now:
1. **Restart the laptop** (Docker Desktop asks for it; it also makes the new PATH visible).
2. Start **Docker Desktop**, accept the terms, wait until it says *Engine running*. In Settings → *General* keep **Use the WSL 2 based engine** ticked.
3. Open a **new normal PowerShell** window (not administrator) and check every tool:

```powershell
git --version
java -version          # 21
mvn -version
node -v                # v20 or newer (22 is fine)
npm -v
docker --version
docker compose version
kubectl version --client
minikube version
code --version
```

---

## PART 1 – Put the project on your laptop and run it (BEFORE the experiments)

### 1.1 Unzip the project

Download `HomeEase_Fixed.zip` to your **Downloads** folder first.

```powershell
Expand-Archive "$HOME\Downloads\HomeEase_Fixed.zip" -DestinationPath $HOME -Force
cd $HOME\HomeEase
dir
# you must see: backend frontend maven-demo devops k8s ansible docker-compose.yml Jenkinsfile ...
code .          # open the project in VS Code
```

### 1.2 Your personal values (set again in every new PowerShell window)

```powershell
$GH_USER  = "YOUR_GITHUB_USERNAME"      # e.g. Jagannadh-87
$GH_EMAIL = "YOUR_EMAIL@gmail.com"
```

### 1.3 Start the whole application with Docker (easiest)

Make sure Docker Desktop shows *Engine running*.

```powershell
cd $HOME\HomeEase
Copy-Item .env.example .env              # optional settings file
docker compose up --build -d             # first time takes 3-6 minutes
docker compose ps                        # wait until all three are "healthy"
```

Test the backend API and that the frontend reaches it (API integration):

```powershell
Invoke-RestMethod http://localhost:5000/api/health
Invoke-RestMethod http://localhost:5000/api/info
(Invoke-RestMethod http://localhost:5000/api/services).Count          # 12 services

# login through the API (proves backend + database + JWT work)
$body = @{ email = 'customer@homeease.com'; password = 'customer123' } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/login -ContentType 'application/json' -Body $body
$login.user
# use the token on a protected route
Invoke-RestMethod http://localhost:5000/api/bookings -Headers @{ Authorization = "Bearer $($login.token)" }

# through the Nginx frontend container (this is the path the browser uses)
curl.exe -s http://localhost/api/health
```

Open **http://localhost** in the browser and log in with the demo buttons:

| Role | Email | Password |
|---|---|---|
| Customer | customer@homeease.com | customer123 |
| Provider | provider@homeease.com | provider123 |
| Admin | admin@homeease.com | admin123 |

If port 80 is busy:

```powershell
docker compose down
$env:FRONTEND_PORT = "3000"
docker compose up -d
# open http://localhost:3000
Remove-Item Env:FRONTEND_PORT
```

Stop it: `docker compose down`

### 1.4 (Optional) Run it in VS Code in development mode

Only MongoDB runs in Docker. Backend and frontend run in two VS Code terminals (Terminal → New Terminal).

```powershell
# terminal 0 – database only
cd $HOME\HomeEase
docker compose down
docker compose -f docker-compose.dev.yml up -d

# terminal 1 – backend
cd $HOME\HomeEase\backend
npm install
npm test                       # all tests must pass (no database needed)
npm run dev                    # "HomeEase API listening on 5000" + "MongoDB connected"

# terminal 2 – frontend
cd $HOME\HomeEase\frontend
npm install
npm run dev                    # open http://localhost:5173
```

Stop with `Ctrl + C`; stop the database with `docker compose -f docker-compose.dev.yml down`.

---

## EXPERIMENT 1 – Basic Linux commands, user management and file permissions

**Aim:** practise basic commands, users/groups and permissions. In PowerShell we use the **Windows equivalents**, and at the end we also run real Linux commands through WSL.

### 1A. Equivalent commands

| Linux | PowerShell |
|---|---|
| `pwd` | `Get-Location` (or `pwd`) |
| `ls -la` | `Get-ChildItem -Force` (or `dir`) |
| `mkdir` | `New-Item -ItemType Directory` |
| `touch` | `New-Item -ItemType File` |
| `cat` | `Get-Content` |
| `cp` / `mv` / `rm` | `Copy-Item` / `Move-Item` / `Remove-Item` |
| `grep` | `Select-String` |
| `find` | `Get-ChildItem -Recurse -Filter` |
| `whoami` / `id` | `whoami` / `whoami /all` |
| `useradd` / `groupadd` | `New-LocalUser` / `New-LocalGroup` |
| `chmod` / `chown` | `icacls` / `takeown` |
| `ps` / `top` | `Get-Process` |
| `systemctl status` | `Get-Service` |
| `apt install` | `winget install` |

### 1B. Files and folders

```powershell
whoami
Get-Location
New-Item -ItemType Directory -Force $HOME\lab\exp1 | Out-Null
cd $HOME\lab\exp1
New-Item -ItemType File a.txt | Out-Null
Set-Content -Path notes.txt -Value "Hello DevOps" -Encoding utf8
Get-Content notes.txt
Copy-Item notes.txt copy.txt
Move-Item copy.txt renamed.txt
Get-ChildItem -Force
Get-Content notes.txt -TotalCount 1                  # head
Get-Content notes.txt -Tail 1                        # tail
Select-String -Path *.txt -Pattern "Hello"           # grep
Get-ChildItem -Recurse -Filter *.txt                 # find
Remove-Item a.txt, renamed.txt
cd $HOME
```

### 1C. Users and groups (needs PowerShell **as Administrator** for this block only)

```powershell
whoami /groups | Select-Object -First 12
Get-LocalUser
Get-LocalGroup | Select-Object -First 10

$pw = ConvertTo-SecureString "Dev@12345" -AsPlainText -Force
New-LocalUser -Name "devuser" -Password $pw -Description "DevOps lab user"
New-LocalGroup -Name "devteam"
Add-LocalGroupMember -Group "devteam" -Member "devuser"
Get-LocalGroupMember -Group "devteam"
net user devuser
```

### 1D. File permissions (ACLs)

```powershell
cd $HOME\lab\exp1
Set-Content -Path private.txt -Value "secret data" -Encoding utf8
icacls private.txt                                           # who can do what (R = read, W = write, F = full)

# remove inherited rights, give full control only to you
icacls private.txt /inheritance:r
icacls private.txt /grant:r "$($env:USERNAME):(F)"
icacls private.txt

# give devuser read-only access, then deny it
icacls private.txt /grant "devuser:(R)"
icacls private.txt /deny  "devuser:(R)"
icacls private.txt

# remove the special rule for devuser again
icacls private.txt /remove:d devuser
icacls private.txt /remove:g devuser
Get-Acl private.txt | Format-List
```

### 1E. Processes, disk, services, packages

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 5
Get-PSDrive C
Get-CimInstance Win32_OperatingSystem | Select-Object FreePhysicalMemory, TotalVisibleMemorySize
Get-Service | Where-Object Name -like "*docker*"
winget list | Select-Object -First 10
```

### 1F. Real Linux commands from PowerShell (optional, needs WSL)

```powershell
wsl --install -d Ubuntu-24.04           # one time; restart if asked, then create the Linux user
wsl -d Ubuntu-24.04 -- ls -la ~
wsl -d Ubuntu-24.04 -- bash -c "mkdir -p ~/lab && cd ~/lab && echo 'Hello DevOps' > notes.txt && chmod 640 notes.txt && ls -l notes.txt && id"
```

For the complete Linux practice, open the Ubuntu terminal and use `HomeEase_Ubuntu_Commands.md`, Experiment 1.

### 1G. Clean up (Administrator window)

```powershell
Remove-LocalUser -Name "devuser"
Remove-LocalGroup -Name "devteam"
Remove-Item -Recurse -Force $HOME\lab
```

**Screenshot for your report:** 1B output, 1C (`Get-LocalGroupMember`), 1D (`icacls` before/after).

---

## EXPERIMENT 2 – Git repository initialization and basic operations

**Aim:** configure Git, create a repository, commit, push to GitHub, pull and view history.

### 2A. Create an empty repository on GitHub (browser)
1. Open https://github.com/new
2. Repository name `HomeEase` – **Public** – do **not** add a README – **Create repository**.
3. Token (used as the password for `git push`): GitHub → your photo → **Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token (classic)** → tick **repo** → Generate → **copy the token**.

### 2B. Configure Git

```powershell
git config --global user.name $GH_USER
git config --global user.email $GH_EMAIL
git config --global init.defaultBranch main
git config --global core.autocrlf true             # normal for Windows
git config --global --list
```

### 2C. Initialise and commit

```powershell
cd $HOME\HomeEase
git init -b main
git status
git add .
git status                                         # (warnings "LF will be replaced by CRLF" are harmless)
git commit -m "chore: initial HomeEase project"
git log --oneline
git branch -a
```

### 2D. Connect to GitHub and push

```powershell
git remote add origin "https://github.com/$GH_USER/HomeEase.git"
git remote -v
git push -u origin main
# A Windows sign-in window may open (Git Credential Manager): choose "Sign in with your browser" / or paste the TOKEN as the password.
```

### 2E. Change, commit, push, pull and clone

```powershell
cd $HOME\HomeEase
git checkout -b feature-login
Set-Content -Path devops\login.txt -Value "login feature" -Encoding utf8
git add devops/login.txt
git commit -m "Add login feature file"
git diff HEAD~1 --stat
git checkout main
git pull origin main

cd $HOME
git clone "https://github.com/$GH_USER/HomeEase.git" HomeEase-clone
cd HomeEase-clone
git log --oneline --graph --all
cd $HOME\HomeEase
Remove-Item -Recurse -Force $HOME\HomeEase-clone
```

**Screenshot for your report:** `git config --global --list`, commit, push, GitHub page, `git log --oneline --graph --all`.

---

## EXPERIMENT 3 – Branching and remote repository management in Git

### 3A. Branch and merge (fast-forward)

```powershell
cd $HOME\HomeEase
git checkout main
git merge feature-login
git log --oneline --graph --all
git branch -d feature-login
```

### 3B. Create a merge conflict and resolve it

```powershell
cd $HOME\HomeEase
git checkout main

git checkout -b branch-a
Set-Content -Path devops\conflict.txt -Value "line from A" -Encoding utf8
git add devops/conflict.txt
git commit -m "A change"

git checkout main
git checkout -b branch-b
Set-Content -Path devops\conflict.txt -Value "line from B" -Encoding utf8
git add devops/conflict.txt
git commit -m "B change"

git checkout main
git merge branch-a                    # fast-forward
git merge branch-b                    # CONFLICT (add/add)
git status                            # both added: devops/conflict.txt
Get-Content devops\conflict.txt       # conflict markers <<<<<<< ======= >>>>>>>
```

Resolve it – keep both lines (or edit by hand in VS Code: `code devops\conflict.txt`):

```powershell
Set-Content -Path devops\conflict.txt -Value @("line from A", "line from B") -Encoding utf8
Get-Content devops\conflict.txt
git add devops/conflict.txt
git commit -m "Resolve merge conflict"
git log --oneline --graph --all
```

### 3C. Remote repository management

```powershell
git push origin main
git push origin branch-a
git branch -r
git fetch origin
git branch -a
```

### 3D. Pull request on GitHub

```powershell
git checkout main
git checkout -b feature/pr-demo
[IO.File]::AppendAllText((Resolve-Path README.md).Path, "`nPull request demo`n")
git add README.md
git commit -m "docs: add pull request demo line"
git push -u origin feature/pr-demo
```

In the browser: open `https://github.com/YOUR_GITHUB_USERNAME/HomeEase` → **Compare & pull request** → **Create pull request** → **Merge pull request** → **Confirm merge**. Collaborators: **Settings → Collaborators → Add people**.

```powershell
git checkout main
git pull origin main
git log --oneline --graph --all
```

**Screenshot for your report:** fast-forward merge, conflict message, resolved commit, `git branch -r`, the Pull Request page.

---

## EXPERIMENT 4 – Build automation using Maven

### 4A. The project's Maven module

```powershell
cd $HOME\HomeEase\maven-demo
mvn -version
mvn clean
mvn compile
mvn test                         # Tests run: 3, Failures: 0
mvn package
Get-ChildItem target\*.jar
java -cp target\maven-demo-1.0.0.jar com.homeease.demo.BookingPriceCalculator
# HomeEase Maven demo: Rs.499 service with GST = 588.82
mvn -B clean package             # the whole lifecycle in one line
```

### 4B. (As in the report) a new project from an archetype

```powershell
cd $HOME
mvn archetype:generate "-DgroupId=com.homeease" "-DartifactId=homeease-demo" "-DarchetypeArtifactId=maven-archetype-quickstart" "-DinteractiveMode=false"
cd $HOME\homeease-demo
mvn clean
mvn compile "-Dmaven.compiler.source=17" "-Dmaven.compiler.target=17"
mvn test "-Dmaven.compiler.source=17" "-Dmaven.compiler.target=17"
mvn package "-Dmaven.compiler.source=17" "-Dmaven.compiler.target=17"
java -cp target\homeease-demo-1.0-SNAPSHOT.jar com.homeease.App       # Hello World!
```

**Screenshot for your report:** `mvn test`, `mvn package` (BUILD SUCCESS), `target` folder, the program output.

---

## EXPERIMENT 5 – Continuous Integration using Jenkins (install, freestyle job, Git integration)

Here Jenkins is installed **on Windows** (a Windows service) – the same way your report ran it (workspace `C:\ProgramData\Jenkins`).

### 5A. Push the latest project to GitHub

```powershell
cd $HOME\HomeEase
git checkout main
git status
git push origin main
```

### 5B. Install Jenkins
1. Open **https://www.jenkins.io/download/** → under **LTS** click **Windows** → run the downloaded `.msi`.
2. Wizard: *Next* → install folder (keep default) → **Service Logon: Run service as LocalSystem** (fine for a lab) → **Port: 8080** → *Test Port* → *Next* → **Java home**: the Temurin 21 folder (normally pre-filled; if empty choose `C:\Program Files\Eclipse Adoptium\jdk-21...`) → *Next* → *Install* → *Finish*.
3. Check the service and read the first password:

```powershell
Get-Service Jenkins                                   # Status: Running
Get-Content "C:\ProgramData\Jenkins\.jenkins\secrets\initialAdminPassword" -ErrorAction SilentlyContinue
Get-Content "C:\Program Files\Jenkins\secrets\initialAdminPassword" -ErrorAction SilentlyContinue
```

(One of the two paths prints the password.)

4. Restart Jenkins once so that it sees the Maven/Java/Git PATH set in Part 0:

```powershell
Restart-Service Jenkins        # run in PowerShell as Administrator
```

5. Open **http://localhost:8080** → paste the password → **Install suggested plugins** → create the admin user → **Save and Finish**.

### 5C. Create the freestyle job
1. **New Item** → `HomeEase-Freestyle` → **Freestyle project** → OK.
2. **Source Code Management → Git** → Repository URL `https://github.com/YOUR_GITHUB_USERNAME/HomeEase.git` → Branch `*/main`.
3. **Build Triggers → Poll SCM** → `H/5 * * * *`
4. **Build Steps → Add build step → Execute Windows batch command**:
   ```
   cd maven-demo
   mvn -B clean package
   ```
   (`mvn` must be the **last** line – a batch file stops after calling another `.cmd`.)
5. **Post-build Actions → Archive the artifacts** → `maven-demo/target/*.jar`
6. **Save → Build Now** → build #1 → **Console Output** → `Finished: SUCCESS`.

Make Jenkins start a build by itself:

```powershell
cd $HOME\HomeEase
Set-Content -Path devops\ci-test.txt -Value "ci test" -Encoding utf8
git add .
git commit -m "ci: trigger Jenkins"
git push origin main
# wait up to 5 minutes -> a new build appears
```

**Screenshot for your report:** `Get-Service Jenkins`, SCM settings, Poll SCM, build step, archived JAR, console output.

---

## EXPERIMENT 6 – CI pipeline implementation using Jenkins Pipeline and Jenkinsfile

### 6A. E-mail (Gmail)
1. Google account → **Security → 2-Step Verification** (on) → **App passwords** → create "jenkins" → copy the 16-character password.
2. Jenkins → **Manage Jenkins → System**:
   * **System Admin e-mail address** = `YOUR_EMAIL@gmail.com`
   * **E-mail Notification**: SMTP server `smtp.gmail.com` → *Advanced* → *Use SMTP Authentication* (your Gmail + app password) → *Use SSL* → port `465`
   * Tick *Test configuration by sending test e-mail* → **Test configuration** → "Email was successfully sent" → **Save**.

### 6B. Put your GitHub name and e-mail into `devops\Jenkinsfile.maven`

The pipeline file works on Windows (`bat`) and on Linux (`sh`) automatically.

```powershell
cd $HOME\HomeEase
$file = (Resolve-Path devops\Jenkinsfile.maven).Path
$text = [IO.File]::ReadAllText($file)
$text = $text.Replace('<YOUR_GITHUB_USERNAME>', $GH_USER).Replace('YOUR_EMAIL@gmail.com', $GH_EMAIL)
[IO.File]::WriteAllText($file, $text, (New-Object Text.UTF8Encoding $false))
Select-String -Path devops\Jenkinsfile.maven -Pattern "github.com", "mail to"

git add devops/Jenkinsfile.maven
git commit -m "ci: pipeline with my repo and e-mail"
git push origin main
```

(You can also simply open the file in VS Code and edit the three places by hand.)

### 6C. Create the pipeline job
1. **New Item** → `HomeEase-Pipeline` → **Pipeline** → OK.
2. **Pipeline → Definition: Pipeline script from SCM** → SCM **Git** → URL of your repository → Branch `*/main` → **Script Path** `devops/Jenkinsfile.maven` → Save.
   (Or *Pipeline script* and paste the content of the file, as in the report.)
3. **Build Now** → *Stage View* → all stages green → e-mail "SUCCESS: HomeEase-Pipeline #1" in Gmail. The test report shows "no failures".

### 6D. Show a failing build (for the viva)

```powershell
cd $HOME\HomeEase
$t = (Resolve-Path "maven-demo\src\test\java\com\homeease\demo\BookingPriceCalculatorTest.java").Path
[IO.File]::WriteAllText($t, [IO.File]::ReadAllText($t).Replace('588.82', '999.99'), (New-Object Text.UTF8Encoding $false))   # no BOM (javac rejects a BOM)
git add .
git commit -m "test: break a test on purpose"
git push origin main
# Jenkins -> Build Now -> Test stage red, FAILED e-mail

git revert --no-edit HEAD
git push origin main
```

### 6E. Note about the big `Jenkinsfile` in the project root
That one builds Docker images and deploys with Docker Compose using `sh` commands, so it needs a **Linux** Jenkins (see `HomeEase_Ubuntu_Commands.md`, Experiment 6E). On Windows use `devops/Jenkinsfile.maven`, which is what the experiment requires.

**Screenshot for your report:** SMTP test, pipeline script, Stage View, console `Finished: SUCCESS`, the e-mail.

---

## EXPERIMENT 7 – Containerizing the application using Docker

> Your project is a MERN app, so the containerized application is **HomeEase (Node.js backend + React/Nginx frontend)**. The steps are identical to those for a Flask app: Dockerfile → build image → run container.

```powershell
cd $HOME\HomeEase
docker compose down
Get-Content backend\Dockerfile
Get-Content frontend\Dockerfile
```

### 7A. Check Docker

```powershell
docker --version
docker run hello-world
docker images
docker ps -a
```

### 7B. Build the images

```powershell
docker build -t homeease/backend:1 ./backend
docker build -t homeease/frontend:1 ./frontend
docker images | Select-String homeease
docker history homeease/backend:1
docker tag homeease/backend:1 homeease/backend:latest
```

### 7C. Run and manage a container

```powershell
docker run -d --name test-be -p 5001:5000 homeease/backend:1
Start-Sleep 5
docker ps
docker logs test-be                              # retries MongoDB - no database in this single container
curl.exe -s http://localhost:5001/api/health     # {"status":"DEGRADED","database":"disconnected",...} is expected
docker exec test-be node -v
docker stats --no-stream test-be
docker stop test-be
docker rm test-be
docker ps -a
```

### 7D. (Optional) Give the single container a database

```powershell
docker network create homeease-lab
docker run -d --name lab-mongo --network homeease-lab mongo:7
docker run -d --name lab-be --network homeease-lab -p 5002:5000 -e MONGO_URI=mongodb://lab-mongo:27017/homeease homeease/backend:1
Start-Sleep 15
curl.exe -s http://localhost:5002/api/health
docker rm -f lab-be lab-mongo
docker network rm homeease-lab
```

Keep the images `homeease/backend:1` and `homeease/frontend:1` for Experiment 9.

**Screenshot for your report:** `docker --version` + hello-world, build output, `docker images`, `docker ps`, `docker exec`, `docker stats`.

---

## EXPERIMENT 8 – Multi-container deployment using Docker Compose

```powershell
cd $HOME\HomeEase
Get-Content docker-compose.yml
docker compose config --quiet
if ($?) { "compose file is valid" }

docker compose up --build -d
docker compose ps
Start-Sleep 15
curl.exe -s http://localhost:5000/api/health
curl.exe -s http://localhost:5000/api/info
curl.exe -s -o NUL -w "frontend HTTP %{http_code}`n" http://localhost/
docker inspect --format "{{.Name}} -> {{.State.Health.Status}}" homeease-mongo homeease-backend homeease-frontend
docker compose logs --tail=15 backend
docker volume ls
docker network ls
```

Open **http://localhost**.

### 8B. Data survives (persistent volume)
1. In the app, log in as customer and book a service.
2. Then:

```powershell
docker compose down                  # keeps the volume
docker volume ls | Select-String homeease
docker compose up -d
Start-Sleep 20
curl.exe -s http://localhost:5000/api/health
```

3. Log in again – the booking is still there.

(Delete everything including the data only when you want to: `docker compose down -v`)

**Screenshot for your report:** `docker compose ps` (3 healthy), health + info, website, volumes/networks, down/up test.

---

## EXPERIMENT 9 – Kubernetes deployment and scaling

**Aim:** deploy HomeEase to Minikube, scale it, self-heal, rolling update, autoscale. (kubectl and Minikube were installed in Part 0.)

### 9A. Start the cluster and load the images

```powershell
cd $HOME\HomeEase
docker compose down
minikube start --driver=docker --cpus=2 --memory=3072
kubectl get nodes                                # Ready

# images from Experiment 7 (build them if missing)
if (-not (docker images -q homeease/backend:1))  { docker build -t homeease/backend:1 ./backend }
if (-not (docker images -q homeease/frontend:1)) { docker build -t homeease/frontend:1 ./frontend }

minikube image load homeease/backend:1
minikube image load homeease/frontend:1
minikube image ls | Select-String homeease
```

### 9B. Deploy

```powershell
cd $HOME\HomeEase
kubectl apply -f k8s/00-namespace.yaml

# JWT secret as a Kubernetes Secret
$secret = -join ((48..57) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
kubectl create secret generic homeease-secret -n homeease "--from-literal=JWT_SECRET=$secret"

kubectl apply -f k8s/10-mongo.yaml
kubectl apply -f k8s/20-backend.yaml
kubectl apply -f k8s/30-frontend.yaml

kubectl get all -n homeease
kubectl get pods -n homeease -w                  # wait for 1/1 Running, then Ctrl+C
kubectl get pvc -n homeease
kubectl logs -n homeease deploy/backend --tail=10
```

### 9C. Open the application

```powershell
kubectl port-forward -n homeease svc/frontend 8081:80
# leave this window open, browse to http://localhost:8081 (Ctrl+C stops it)
```

Open a **second PowerShell window** for the next commands:

```powershell
curl.exe -s http://localhost:8081/api/health
```

### 9D. Scaling

```powershell
kubectl scale deployment backend  -n homeease --replicas=3
kubectl scale deployment frontend -n homeease --replicas=3
kubectl get pods -n homeease -o wide
kubectl get deployment -n homeease
kubectl scale deployment backend -n homeease --replicas=1
```

### 9E. Self-healing

```powershell
kubectl get pods -n homeease -l app=frontend
kubectl delete pod -n homeease -l app=frontend --wait=false
kubectl get pods -n homeease -l app=frontend -w          # new pods appear by themselves, Ctrl+C
```

### 9F. Rolling update and rollback

```powershell
docker tag homeease/backend:1 homeease/backend:2
minikube image load homeease/backend:2
kubectl set image deployment/backend backend=homeease/backend:2 -n homeease
kubectl rollout status deployment/backend -n homeease
kubectl rollout history deployment/backend -n homeease
kubectl rollout undo deployment/backend -n homeease
kubectl rollout status deployment/backend -n homeease
```

### 9G. Autoscaling (HPA)

```powershell
minikube addons enable metrics-server
Start-Sleep 60
kubectl top pods -n homeease                     # if "metrics not available", wait one more minute
kubectl apply -f k8s/40-hpa.yaml
kubectl get hpa -n homeease
```

Load generator (leave it running; Ctrl+C stops it):

```powershell
kubectl run load -n homeease --rm -i --tty --image=busybox:1.36 --restart=Never -- /bin/sh -c "while true; do wget -q -O- http://backend:5000/api/services > /dev/null; done"
```

In another PowerShell window (1 to 3 minutes; run a second load window if CPU stays low):

```powershell
kubectl get hpa -n homeease -w
kubectl get pods -n homeease
```

### 9H. Clean up

```powershell
kubectl delete namespace homeease
minikube stop                                    # (minikube delete removes the cluster completely)
```

**Screenshot for your report:** `kubectl get nodes`, `kubectl get all -n homeease`, the site on port 8081, scale + pods, rollout history, `kubectl get hpa`.

---

## EXPERIMENT 10 – Configuration management using Ansible

> **Ansible cannot run natively on Windows** (the control machine must be Linux). The normal Windows solution is WSL, so this experiment uses an Ubuntu (WSL) window that you start **from PowerShell**. Your Windows project is first copied into Ubuntu.

### 10A. Install WSL Ubuntu (skip if you already did it in Experiment 1F)

```powershell
wsl --install -d Ubuntu-24.04          # restart if asked; create the Linux user + password on first start
```

In Docker Desktop → Settings → Resources → **WSL integration** → switch **Ubuntu-24.04** ON → Apply & restart (so Ansible can call Docker).

### 10B. Copy the project into Ubuntu and install Ansible

```powershell
$wslUser = (wsl -d Ubuntu-24.04 -- whoami).Trim()
$wslUser
Copy-Item -Recurse -Force "$HOME\HomeEase" "\\wsl.localhost\Ubuntu-24.04\home\$wslUser\"
wsl -d Ubuntu-24.04 -- bash -c "cd ~/HomeEase && ls"
wsl -d Ubuntu-24.04 -- bash -c "find ~/HomeEase -name '*.sh' -o -name '*.yml' | xargs sed -i 's/\r$//'"
wsl -d Ubuntu-24.04 -- sudo apt update
wsl -d Ubuntu-24.04 -- sudo apt install -y ansible
wsl -d Ubuntu-24.04 -- ansible --version
```

(The `sed` line removes Windows line endings from the copied files. `sudo` asks for your Ubuntu password.)

### 10C. Enter Ubuntu and run Ansible

```powershell
wsl -d Ubuntu-24.04            # your prompt changes to Linux: from now on type Linux commands
```

Now you are inside Ubuntu. Type:

```bash
cd ~/HomeEase/ansible
ansible all -m ping                                              # "pong"
ansible homeease -m command -a "uptime"
ansible homeease -m setup -a "filter=ansible_distribution*"
ansible homeease -m file -a "path=/tmp/ansible-demo state=directory"
ansible homeease -m copy -a "dest=/tmp/ansible-demo/hello.txt content='Hello Ansible'"
cat /tmp/ansible-demo/hello.txt

# Playbook 1 - configure the machine
ansible-playbook playbook-setup.yml --syntax-check
ansible-playbook playbook-setup.yml --check --ask-become-pass    # dry run
ansible-playbook playbook-setup.yml --ask-become-pass            # real run (your Ubuntu password)
ansible-playbook playbook-setup.yml --ask-become-pass            # 2nd run: changed=0  (idempotent)
cat /opt/homeease/homeease.conf

# Playbook 2 - deploy HomeEase with Docker Compose (Docker Desktop must be running)
docker compose -f ~/HomeEase/docker-compose.yml down 2>/dev/null
ansible-playbook playbook-deploy.yml
curl -s http://localhost:5000/api/health ; echo

# stop everything
ansible-playbook playbook-cleanup.yml
ansible homeease -m file -a "path=/tmp/ansible-demo state=absent"
exit                                                              # back to PowerShell
```

Back in PowerShell the application is reachable from Windows too while the deploy playbook's containers run: `Invoke-RestMethod http://localhost:5000/api/health` and http://localhost in the browser.

**Screenshot for your report:** `ansible all -m ping`, the PLAY RECAP of the first run (`changed`) and second run (`changed=0`), the health JSON.

---

## TROUBLESHOOTING

| Message / problem | Cause | Fix |
|---|---|---|
| `npm : File ... cannot be loaded because running scripts is disabled` | PowerShell execution policy | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force` |
| `mvn` / `java` / `node` "is not recognized" | PATH not refreshed | close PowerShell and open a new one; restart the laptop after Part 0 |
| `mvn: JAVA_HOME is not defined correctly` | JAVA_HOME not set | repeat the `JAVA_HOME` lines in Part 0 (Administrator), open a new window |
| `curl` prints strange errors or asks for parameters | in PowerShell `curl` = `Invoke-WebRequest` | use `curl.exe` or `Invoke-RestMethod` |
| Maven: `Unknown lifecycle phase ".compiler.source=17"` | PowerShell split the `-D` option | put the option in quotes: `"-Dmaven.compiler.source=17"` |
| Git says a text file is binary / cannot merge | file saved as UTF-16 by `>` | use `Set-Content -Encoding utf8` (this guide does) |
| `git status` shows many changed files | line endings | `git config --global core.autocrlf true` |
| Docker commands fail: "cannot connect to the Docker daemon" | Docker Desktop not running | start Docker Desktop and wait for "Engine running" |
| Port 80 / 5000 / 27017 in use | another program or old containers | `docker ps`; `docker compose down`; or use `$env:FRONTEND_PORT="3000"` |
| Jenkins page does not open | service stopped | `Start-Service Jenkins` (Administrator) |
| Jenkins build: `'mvn' is not recognized` | Maven only in the user PATH | Part 0 sets it for Machine; then `Restart-Service Jenkins` |
| Jenkins will not start (Java) | needs Java 21 | install Temurin 21 and re-run the MSI choosing that Java home |
| Pipeline mail step: `Connection refused localhost:25` | SMTP not saved | repeat 6A and press **Save** |
| `minikube start` says not enough memory | Docker Desktop limit | Docker Desktop → Settings → Resources (WSL: edit `%UserProfile%\.wslconfig` with `memory=6GB`, then `wsl --shutdown`), or `--memory=2200` |
| Pods `ImagePullBackOff` | image not loaded into Minikube | `minikube image load homeease/backend:1` (and frontend), then `kubectl rollout restart deployment -n homeease` |
| HPA shows `<unknown>` | metrics-server not ready | `minikube addons enable metrics-server`, wait 2 minutes |
| Ansible: `ansible.cfg ... world writable directory` | project is on `/mnt/c` | use the copy in `~/HomeEase` (10B) |

## Quick reset

```powershell
cd $HOME\HomeEase
docker compose down -v
kubectl delete namespace homeease
minikube delete
docker system prune -f
```
