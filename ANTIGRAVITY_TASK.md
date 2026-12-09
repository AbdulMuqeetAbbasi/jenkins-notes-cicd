# TASK FOR ANTIGRAVITY AGENT: finish CSC336 Assignment 3 (Jenkins CI/CD on AWS EC2)

Student: **Abdul Muqeet**, Reg No **FA23-BCT-001**. Due 10-12-2026. Work step by step, run the commands exactly as written, and do not re-plan. Keep reasoning short. Do the steps in order and check each step's "DONE WHEN" line before moving on.

## 0. Rules (read first)
- The user is already logged in to AWS and GitHub in the browser. If a login, MFA, CAPTCHA or password prompt appears, **stop and ask the user**. Never type passwords, tokens or App Passwords yourself.
- Before launching the EC2 instance, tell the user the region and instance type and wait for a "yes" (it costs money). When finished, tell the user to stop the instance.
- Take a screenshot at every step marked 📸 and save it to `C:\Users\Abdul Muqeet\Desktop\moive\assignment3\screenshots\NN-name.png`.
- Do not edit the app, tests or Dockerfiles unless a step says so. They are already tested locally (lint, build, 2 Selenium tests pass in Docker).

## 0b. Prerequisites check (run first, fix anything missing)
Verified on this PC: git (user.name/email already set), Docker Desktop running, Chrome installed. **Missing / to handle:**
1. **pandoc** is not installed. Run `winget install --id JohnMacFarlane.Pandoc -e`, then open a **new** terminal and check `pandoc --version`. If winget fails, write the .docx another way (e.g. python-docx: `pip install python-docx`).
2. **No git credential helper is set.** The first `git push` may open a browser/Git Credential Manager sign-in. The user is already signed in to GitHub in the browser, so let them approve it. Never type their password.
3. **Do NOT use ssh/scp or any `.pem` file from this PC** (SSH is not set up). Use the **AWS browser terminal** instead: EC2 console -> select the instance -> **Connect** -> tab **EC2 Instance Connect** -> user `ubuntu` -> **Connect**. A terminal opens in the browser; type or paste commands there. If it times out, edit the security group so port 22 allows Anywhere-IPv4 (0.0.0.0/0), because the browser terminal connects from AWS addresses, and tell the user.
   This guide uses **Ubuntu 24.04** (login `ubuntu`, `apt` commands).
4. **Browser:** use the browser where the user is signed in to AWS and GitHub (Chrome, with the Antigravity browser extension connected). If AWS or GitHub shows the sign-in page, stop and tell the user.
5. **Docker Desktop must stay running** on this PC (only needed for local re-tests).
6. The `screenshots` folder does not exist yet: `mkdir "C:\Users\Abdul Muqeet\Desktop\moive\assignment3\screenshots"`.
7. Before you start, `cd` into `C:\Users\Abdul Muqeet\Desktop\moive\assignment3` and confirm `git status` works (the folder is not a git repo yet; step 2 runs `git init`).

## 1. What already exists
Folder `C:\Users\Abdul Muqeet\Desktop\moive\assignment3\`:
- `app/` — Node/Express + MongoDB "Student Notes" app, `Dockerfile`, ESLint config
- `selenium-tests/` — `test_notes_app.py` (2 tests), `Dockerfile`, `requirements.txt`
- `Jenkinsfile` — stages: Checkout, Code Linting, Code Build, Containerized Deployment, Selenium Testing, post{always: junit + archive + emailext}
- `REPORT.md` — draft report (to be finalized in step 8)

## 2. GitHub repo
1. In the browser go to https://github.com/new. Name `jenkins-notes-cicd`, **Public**, no README. Click Create.
2. In PowerShell:
```powershell
cd "C:\Users\Abdul Muqeet\Desktop\moive\assignment3"
git init -b main
git add .
git commit -m "Assignment 3: notes app, Selenium tests, Jenkinsfile"
git remote add origin https://github.com/<GITHUB_USERNAME>/jenkins-notes-cicd.git
git push -u origin main
```
(If git asks to sign in, ask the user.) Exclude `screenshots/` is not needed; include it.
DONE WHEN: the repo page shows `app`, `selenium-tests`, `Jenkinsfile`. 📸 `01-github-repo.png`

## 3. EC2 instance (confirm with user first)
1. AWS Console → EC2 → Launch instance. Name `jenkins-server`. AMI Ubuntu Server 24.04 LTS. Type `t3.medium` (Jenkins and Docker need 4 GB RAM). Storage 20 GB.
2. Key pair: choose **Proceed without a key pair** (you connect with EC2 Instance Connect from the browser, so no key is needed).
3. Security group inbound: TCP 22 (Anywhere-IPv4, needed for the browser terminal), TCP 8080 (Anywhere), TCP 3000 (Anywhere).
4. Launch. Copy the **public IPv4**.
DONE WHEN: the instance state is *Running*. 📸 `02-ec2-running.png`, `03-security-group.png`

## 4. Install Docker and Jenkins (AWS browser terminal)
Open EC2 -> Instances -> `jenkins-server` -> **Connect** -> **EC2 Instance Connect** -> **Connect** (user `ubuntu`). Do not use ssh from this PC. If the terminal won't open, stop and tell the user.
In that browser terminal, run these one by one (wait for each to finish):
```bash
sudo apt update && sudo apt install -y docker.io git curl fontconfig openjdk-17-jre
sudo systemctl enable --now docker
sudo wget -O /etc/apt/keyrings/jenkins-keyring.asc https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key
echo "deb [signed-by=/etc/apt/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" | sudo tee /etc/apt/sources.list.d/jenkins.list
sudo apt update && sudo apt install -y jenkins
sudo usermod -aG docker jenkins
sudo systemctl restart jenkins
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
docker --version && sudo -u jenkins docker ps
```
DONE WHEN: `sudo -u jenkins docker ps` prints a table header with no error. 📸 `04-docker-version.png`
(The Selenium tests run inside Docker, so Chrome is not needed on the server.)

## 5. Jenkins setup (browser, http://<PUBLIC_IP>:8080)
1. Paste the admin password (shown in the terminal) into the unlock page. Choose **Install suggested plugins**. Ask the user to choose the admin username and password.
2. Manage Jenkins → Plugins → Available: install **Docker Pipeline**, **GitHub**, **Email Extension**, **JUnit**, **Pipeline** (some are already installed). Restart if asked. 📸 `05-plugins.png`
3. Manage Jenkins → System → **Jenkins URL** = `http://<PUBLIC_IP>:8080/`.
4. Same page → **Extended E-mail Notification**: SMTP server `smtp.gmail.com`, port `465`, tick *Use SSL*, add credentials (Kind: Username with password). **Ask the user** for the Gmail address and App Password and let them type it. Default content type: Plain text. Save. 📸 `06-smtp-config.png`
5. Also fill the **E-mail Notification** section with the same server and click *Test configuration*. 📸 `07-email-test.png`
6. New Item → name `Notes-CICD` → **Pipeline** → OK.
   - Build Triggers: tick **GitHub hook trigger for GITScm polling**.
   - Pipeline: **Pipeline script from SCM**, SCM **Git**, URL `https://github.com/<GITHUB_USERNAME>/jenkins-notes-cicd.git`, Branch `*/main`, Script Path `Jenkinsfile`. Save. 📸 `08-job-config.png`

## 6. Edit the email and add the webhook
1. In `Jenkinsfile`, change `EMAIL_TO` to the user's real email (ask the user). Commit and push:
```powershell
cd "C:\Users\Abdul Muqeet\Desktop\moive\assignment3"
git add -A; git commit -m "Set email recipient"; git push
```
2. GitHub repo → Settings → Webhooks → Add webhook. Payload URL `http://<PUBLIC_IP>:8080/github-webhook/`, Content type `application/json`, Just the push event, Active. Add. 📸 `09-webhook.png`
3. Refresh the webhook page; the recent delivery must have a green tick.

## 7. Run and verify the pipeline
1. The push in step 6 should have triggered a build. If not, click **Build Now** once.
2. Open the build → **Console Output**. DONE WHEN the last line is `Finished: SUCCESS`. 📸 `10-stage-view.png`, `11-console-success.png`
3. Open `http://<PUBLIC_IP>:3000` while the app container is up (use `docker ps` in the browser terminal before cleanup, or temporarily comment out the cleanup). 📸 `12-app-browser.png`. If the container is already removed, skip this and say so in the report.
4. Build page → **Test Result** (2 passed, 0 failed) 📸 `13-test-result.png`; **Build Artifacts** shows `reports/report.xml` 📸 `14-artifacts.png`.
5. Check the user's inbox: email subject `Jenkins SUCCESS: Notes-CICD #N`, with `report.xml` attached. 📸 `15-email-success.png`
6. **Failure test:** in `selenium-tests/test_notes_app.py` change `"Student Notes"` in `test_home_page_loads` to `"Wrong Title"`, commit, push. Wait for the webhook build. DONE WHEN the build is FAILED, the Test Result page shows 1 failure, and a **failure email with report.xml attached** arrives. 📸 `16-build-failed.png`, `17-email-failure.png`
7. Revert the change (`git revert HEAD` then push) and confirm a green build again. 📸 `18-green-again.png`

## 8. Final report (the main deliverable)
Update `C:\Users\Abdul Muqeet\Desktop\moive\assignment3\REPORT.md` and **export it as `Assignment3_FA23-BCT-001.docx`** (or PDF) in the same folder (pandoc: `pandoc REPORT.md -o Assignment3_FA23-BCT-001.docx --resource-path=.`; install pandoc with `winget install JohnMacFarlane.Pandoc` if missing).
Required content (from the assignment: "a well-formatted report describing the selected application and documenting all the steps followed, supported by relevant screenshots, plus Selenium scripts, Dockerfile(s) and the Jenkinsfile"):
1. Title page: COMSATS University Islamabad, CSC336 Parallel and Distributed Computing, Assignment 3, Abdul Muqeet, FA23-BCT-001, instructor Dr. Muhammad Imran.
2. Description of the application (Student Notes, Express + MongoDB, routes `/`, `/notes`, `/health`).
3. Steps followed (sections 2 to 7 above), **each with its screenshot from `screenshots/` embedded** using `![caption](screenshots/NN-name.png)`.
4. A section for each stage (Linting, Build, Containerized Deployment, Selenium Testing, Email Notification) saying what it does, with the matching console-output screenshot.
5. The failure test result and the green re-run.
6. Appendix with the full source text, in code blocks, of: `Jenkinsfile`, `app/Dockerfile`, `selenium-tests/Dockerfile`, `selenium-tests/test_notes_app.py`.
7. Comparison table: Extended E-mail Notification vs E-mail Notification (already in REPORT.md).
8. Link to the GitHub repo.

## 9. Finish
- Save everything in `C:\Users\Abdul Muqeet\Desktop\moive\assignment3\` (report, `screenshots/`, source). Commit and push the final state.
- Tell the user: the report path, the repo URL, and **"please stop the EC2 instance (or terminate it after the viva) to avoid charges"**.
- If any step fails twice, stop and report the exact error to the user instead of improvising.
