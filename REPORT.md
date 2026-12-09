# CSC336 – Assignment 3: Jenkins CI/CD with Docker and Selenium

**Name:** Abdul Muqeet  **Reg No:** FA23-BCT-001  **Class:** BSE VIIA/B  **Instructor:** Dr. Muhammad Imran

## 1. Selected application

**Student Notes**: a small Node.js (Express) web app that stores notes in **MongoDB**.
- `GET /` lists notes from the database and shows an add-note form.
- `POST /notes` saves a note in MongoDB, then redirects to `/`.
- `GET /health` returns 200 only when the DB connection is up.

Layout: `app/` (source, ESLint config, Dockerfile), `selenium-tests/` (tests and Dockerfile), `Jenkinsfile`.

## 2. Setup steps (run on the EC2 Ubuntu instance)

1. **Launch EC2** (Ubuntu 22.04/24.04, t2.medium or larger). Security group inbound rules: 22 (SSH), 8080 (Jenkins), 3000 (app).
2. **Install Docker:** `sudo apt update && sudo apt install -y docker.io git curl`
3. **Install Jenkins** (Java 17+ and the official Jenkins apt repo). Then run:
   `sudo usermod -aG docker jenkins && sudo systemctl restart jenkins`
4. Open `http://<EC2-public-IP>:8080`, unlock with `/var/lib/jenkins/secrets/initialAdminPassword`, and install the suggested plugins.
5. **Plugins:** Git, Pipeline, Docker Pipeline, GitHub, Email Extension, JUnit.
6. **GitHub:** push the contents of `assignment3/` to a new repository (`git init`, `git add .`, `git commit`, `git remote add origin ...`, `git push -u origin main`).
7. **Webhook:** GitHub repo → Settings → Webhooks → Add webhook.
   - Payload URL: `http://<EC2-public-IP>:8080/github-webhook/`
   - Content type: `application/json`
8. **Jenkins job:** New Item → Pipeline.
   - Build Triggers: tick *GitHub hook trigger for GITScm polling*.
   - Pipeline: *Pipeline script from SCM*, SCM Git, your repo URL, branch `*/main`, Script Path `Jenkinsfile`.
9. **Email:** Manage Jenkins → System → *Extended E-mail Notification*.
   - SMTP server `smtp.gmail.com`, port 465, SSL on.
   - Credentials: a Gmail **App Password** stored as a Jenkins credential.
   - Edit `EMAIL_TO` in the Jenkinsfile.
10. Push any commit. The webhook triggers the pipeline.

*(Screenshots to insert: EC2 instance, `docker --version`, Jenkins dashboard, plugins list, webhook "recent deliveries" with a green tick, stage view, console output "Finished: SUCCESS", app in browser, Test Result page, archived artifacts, received email with the attachment.)*

## 3. Pipeline stages (see `Jenkinsfile`)

| Stage | What it does |
|---|---|
| Checkout | `checkout scm` fetches the code from GitHub. |
| 1. Code Linting | Runs ESLint 9 in a `node:20-alpine` container. The console shows the stylish report; `reports/eslint-report.json` is archived. |
| 2. Code Build | `npm ci`, `npm run build`, then the unit tests. A failure stops the pipeline. |
| 3. Containerized Deployment | Builds the app image and creates a user-defined network `notes-net`. Starts `notes-mongo` (`mongo:7`) and `notes-app` as separate containers. The app reaches the DB by container name (`mongodb://notes-mongo:27017`). Then it polls `http://localhost:3000/health`. |
| 4. Selenium Testing | Builds the separate `selenium-tests` image (Chromium, chromedriver, selenium, pytest). Runs it on `notes-net` with a **bind mount** `$WORKSPACE/reports:/tests/reports`. pytest writes `reports/report.xml` (JUnit XML). |
| post (always) | `junit` publishes the results and `archiveArtifacts` keeps `reports/*`. Containers and the network are removed. **`emailext`** sends the job name, build number, status and URL, and attaches `report.xml`. It runs for success and failure. |

Selenium tests (`selenium-tests/test_notes_app.py`):
1. `test_home_page_loads`: checks the page title and the heading.
2. `test_add_note_is_stored_in_database`: submits a note and checks that it is shown. After a reload it checks again, which proves the note was read back from MongoDB.

## 4. Practice tasks from the class files

**Bind mounts (Task 2).** The report path inside the container is `/tests/reports/report.xml`. `docker run -v "$WORKSPACE/reports":/tests/reports` maps it to the Jenkins workspace, so the file is still there after the container exits. `junit 'reports/report.xml'` then shows the total, passed, failed and skipped counts on the job page. To demo a failure, change an assertion in `test_home_page_loads` and push. The report is still published because `junit` and the email are in `post { always }`.

**Extended E-mail Notification vs E-mail Notification**

| | E-mail Notification (built-in) | Extended E-mail Notification (Email-ext plugin) |
|---|---|---|
| Content | Fixed, plain text | Custom subject and body with tokens such as `$BUILD_URL` and `$BUILD_NUMBER`; HTML supported |
| Triggers | Failure, unstable, back to normal | Many (always, success, failure, fixed, still failing, and more) |
| Attachments | No | Yes (`attachmentsPattern`), logs and reports |
| Recipients | One list | Recipient lists, developers, requester, per-trigger |
| Pipeline | `mail` step (basic) | `emailext` step |
| Setup | Basic SMTP | Needs the plugin and its own SMTP section |

## 5. Submission checklist
- [x] Selenium tests: `selenium-tests/test_notes_app.py`
- [x] Dockerfiles: `app/Dockerfile`, `selenium-tests/Dockerfile`
- [x] `Jenkinsfile`
- [ ] Screenshots from your own EC2, Jenkins and GitHub (sections 2 and 3)
