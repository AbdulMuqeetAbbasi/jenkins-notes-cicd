# COMSATS University Islamabad
## CSC336 – Parallel and Distributed Computing
### Assignment 3: Jenkins CI/CD Pipeline with Docker and Selenium

- **Student Name:** Abdul Muqeet
- **Registration No:** FA23-BCT-001
- **Class:** BSE VIIA/B
- **Instructor:** Dr. Muhammad Imran
- **Due Date:** 10-12-2026
- **GitHub Repository:** [https://github.com/AbdulMuqeetAbbasi/jenkins-notes-cicd](https://github.com/AbdulMuqeetAbbasi/jenkins-notes-cicd)

---

## 1. Selected Application

**Student Notes** is a Node.js (Express) web application backed by **MongoDB** (via Mongoose):

- `GET /` — Lists all notes stored in MongoDB and renders an HTML form to add a new note.
- `POST /notes` — Saves a new note to MongoDB and redirects to `/`.
- `GET /health` — Returns HTTP `200` only when the MongoDB connection is active.

Repository layout:
- `app/` — Express server (`server.js`), ESLint configuration (`eslint.config.js`), build script (`scripts/build.js`), unit tests (`test/unit.test.js`), and `Dockerfile`.
- `selenium-tests/` — Headless Chromium Selenium/pytest suite (`test_notes_app.py`), `requirements.txt`, and `Dockerfile`.
- `Jenkinsfile` — Declarative Jenkins pipeline orchestrating all CI/CD stages.

---

## 2. Implementation Steps

### 2.1 GitHub Repository
Initialized a local Git repository in `assignment3/`, committed the application, Selenium tests, and `Jenkinsfile`, and pushed to the public GitHub repository `AbdulMuqeetAbbasi/jenkins-notes-cicd`.

![GitHub Repository](screenshots/01-github-repo.png)

### 2.2 AWS EC2 Instance & Security Group
Launched an Ubuntu Server 24.04 LTS EC2 instance (`jenkins-server`, `i-0b7b70ca3921506ca`, region `ap-south-1`, public IP `13.233.118.15`, 20 GiB gp3) using `t3.micro` (Free Plan eligible) with no key pair (accessed via EC2 Instance Connect in the browser). Configured inbound security group rules for TCP `22` (SSH/Instance Connect), `8080` (Jenkins), and `3000` (application) from `0.0.0.0/0`.

![EC2 Instance Running](screenshots/02-ec2-running.png)

![Security Group Inbound Rules](screenshots/03-security-group.png)

### 2.3 Docker & Jenkins Installation
Connected via EC2 Instance Connect (`ubuntu`), added a 2 GB swapfile (`/swapfile`) for `t3.micro` stability, installed `docker.io`, `openjdk-17-jre`, and `jenkins`, added the `jenkins` user to the `docker` group, and verified `sudo -u jenkins docker ps`.

![Docker and Jenkins Verification](screenshots/04-docker-version.png)

### 2.4 Jenkins Setup, Plugins & Email Configuration
Unlocked Jenkins using `/var/lib/jenkins/secrets/initialAdminPassword`, installed suggested plugins plus **Docker Pipeline**, **GitHub**, **Email Extension**, **JUnit**, and **Pipeline**, and set the Jenkins URL to `http://13.233.118.15:8080/`.

![Installed Jenkins Plugins](screenshots/05-plugins.png)

Configured **Extended E-mail Notification** (`smtp.gmail.com`, port `465`, SSL enabled, Plain Text, Gmail App Password credential) and verified **E-mail Notification** with a successful test email.

![Extended E-mail Notification SMTP Configuration](screenshots/06-smtp-config.png)

![E-mail Notification Test Success](screenshots/07-email-test.png)

Created the `Notes-CICD` Pipeline job configured with **GitHub hook trigger for GITScm polling** and **Pipeline script from SCM** (`https://github.com/AbdulMuqeetAbbasi/jenkins-notes-cicd.git`, branch `*/main`, script path `Jenkinsfile`).

![Jenkins Pipeline Job Configuration](screenshots/08-job-config.png)

### 2.5 Email Recipient & GitHub Webhook
Updated `EMAIL_TO` in `Jenkinsfile` to `amuqeet227@gmail.com`, pushed to `main`, and added a GitHub webhook pointing to `http://13.233.118.15:8080/github-webhook/` (`application/json`, push events).

![GitHub Webhook Delivery](screenshots/09-webhook.png)

---

## 3. Pipeline Stages & Verification

### Stage 1: Checkout & Code Linting
Fetches the repository from GitHub (`checkout scm`) and runs ESLint 9 inside a `node:20-alpine` container, archiving `reports/eslint-report.json`.

### Stage 2: Code Build
Runs `npm ci && npm run build && npm test` inside `node:20-alpine`. During Build #1, `node --test "test/*.test.js"` failed on Linux `sh` because of the quotes; unquoting it to `node --test test/*.test.js` in `app/package.json` resolved the issue for Build #2.

### Stage 3: Containerized Deployment
Builds the `notes-app` Docker image, creates the `notes-net` bridge network, starts `mongo:7` (`notes-mongo`) and `notes-app` connected to `notes-net`, and polls `http://localhost:3000/health` until healthy. *(Note: `12-app-browser.png` was skipped because the `post { always }` block automatically removes the containers after testing.)*

### Stage 4: Selenium Testing
Builds the `selenium-tests` image (Python 3.11, Chromium, chromedriver, Selenium, pytest) and runs it on `notes-net` with a bind mount `-v "$WORKSPACE/reports":/tests/reports` so `reports/report.xml` (JUnit XML) persists on the host. Build #2 passed both tests (`2 passed in 10.07s`).

![Pipeline Stage View (Build #2)](screenshots/10-stage-view.png)

![Console Output Finished: SUCCESS](screenshots/11-console-success.png)

![JUnit Test Result (2 Passed, 0 Failed)](screenshots/13-test-result.png)

![Build Artifacts (report.xml)](screenshots/14-artifacts.png)

### Stage 5: Post-Build & Email Notification
In `post { always }`, Jenkins publishes JUnit results, archives `reports/*`, cleans up containers/network, and sends an email via `emailext` with `reports/report.xml` attached. In Build #2 and Build #3, `emailext` logged `Sending email to: amuqeet227@gmail.com` without error *(note: `15-email-success.png` and `17-email-failure.png` were not captured as the emails had not arrived in the Gmail inbox during the session)*.

---

## 4. Deliberate Failure Test & Green Re-Run

To verify failure reporting, `test_home_page_loads` in `selenium-tests/test_notes_app.py` was temporarily changed from `"Student Notes"` to `"Wrong Title"` and pushed. Build #3 triggered via webhook and finished with `Finished: FAILURE` (`1 failed, 1 passed in 14.11s`, `AssertionError: assert 'Student Notes' == 'Wrong Title'`).

![Deliberate Failure Test Result (Build #3)](screenshots/16-build-failed.png)

Reverting the commit (`git revert HEAD`) and pushing triggered Build #4, which passed all stages and tests (`2 passed in 8.57s`).

![Green Re-Run After Revert (Build #4)](screenshots/18-green-again.png)

---

## 5. Extended E-mail Notification vs E-mail Notification

| Feature | E-mail Notification (built-in) | Extended E-mail Notification (Email-ext plugin) |
|---|---|---|
| **Content** | Fixed, plain text | Custom subject and body with tokens (`$BUILD_URL`, `$BUILD_NUMBER`); HTML supported |
| **Triggers** | Failure, unstable, back to normal | Many (always, success, failure, fixed, still failing, etc.) |
| **Attachments** | No | Yes (`attachmentsPattern`), logs and reports |
| **Recipients** | Single list | Recipient lists, developers, requester, per-trigger |
| **Pipeline** | `mail` step (basic) | `emailext` step |
| **Setup** | Basic SMTP | Dedicated plugin and SMTP configuration section |

---

## 6. Appendix: Source Code

### `Jenkinsfile`
```groovy
pipeline {
    agent any

    environment {
        APP_IMAGE   = "notes-app:${env.BUILD_NUMBER}"
        TEST_IMAGE  = "notes-selenium:${env.BUILD_NUMBER}"
        NETWORK     = "notes-net"
        DB_NAME     = "notes-mongo"
        APP_NAME    = "notes-app"
        APP_PORT    = "3000"
        NODE_IMAGE  = "node:20-alpine"
        EMAIL_TO    = "amuqeet227@gmail.com"
    }

    options { timestamps() }

    stages {
        stage('Checkout') {
            steps { checkout scm }
        }

        stage('Code Linting') {
            steps {
                sh '''
                    mkdir -p reports
                    docker run --rm -u $(id -u):$(id -g) -e HOME=/tmp \
                        -v "$WORKSPACE/app":/work -w /work $NODE_IMAGE \
                        sh -c "npm ci && npx eslint . -f json -o /work/eslint-report.json || true; npx eslint ."
                    mv app/eslint-report.json reports/eslint-report.json || true
                '''
            }
            post {
                always { archiveArtifacts artifacts: 'reports/eslint-report.json', allowEmptyArchive: true }
            }
        }

        stage('Code Build') {
            steps {
                sh '''
                    docker run --rm -u $(id -u):$(id -g) -e HOME=/tmp \
                        -v "$WORKSPACE/app":/work -w /work -e BUILD_NUMBER=$BUILD_NUMBER $NODE_IMAGE \
                        sh -c "npm ci && npm run build && npm test"
                '''
            }
        }

        stage('Containerized Deployment') {
            steps {
                sh '''
                    docker rm -f $APP_NAME $DB_NAME || true
                    docker network inspect $NETWORK >/dev/null 2>&1 || docker network create $NETWORK

                    docker build -t $APP_IMAGE app

                    docker run -d --name $DB_NAME --network $NETWORK mongo:7
                    docker run -d --name $APP_NAME --network $NETWORK -p $APP_PORT:3000 \
                        -e MONGO_URL=mongodb://$DB_NAME:27017/notesdb $APP_IMAGE

                    # verify the app is reachable on its port and can talk to the DB
                    for i in $(seq 1 30); do
                        if curl -sf http://localhost:$APP_PORT/health; then echo; exit 0; fi
                        sleep 2
                    done
                    echo "Application did not become healthy"; docker logs $APP_NAME; exit 1
                '''
            }
        }

        stage('Selenium Testing') {
            steps {
                sh '''
                    mkdir -p reports
                    rm -f reports/report.xml
                    docker build -t $TEST_IMAGE selenium-tests
                    docker run --rm --network $NETWORK \
                        -e APP_URL=http://$APP_NAME:3000 \
                        -v "$WORKSPACE/reports":/tests/reports $TEST_IMAGE
                '''
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: 'reports/report.xml'
            archiveArtifacts artifacts: 'reports/*', allowEmptyArchive: true
            sh '''
                docker rm -f $APP_NAME $DB_NAME || true
                docker network rm $NETWORK || true
                docker rmi $TEST_IMAGE || true
            '''
            // Stage 5: Email notification (runs for SUCCESS and FAILURE)
            emailext(
                to: "${env.EMAIL_TO}",
                subject: "Jenkins ${currentBuild.currentResult}: ${env.JOB_NAME} #${env.BUILD_NUMBER}",
                body: """Job: ${env.JOB_NAME}
Build Number: ${env.BUILD_NUMBER}
Status: ${currentBuild.currentResult}
Build URL: ${env.BUILD_URL}

Selenium JUnit report (report.xml) is attached.""",
                attachmentsPattern: 'reports/report.xml',
                mimeType: 'text/plain'
            )
        }
    }
}
```

### `app/Dockerfile`
```dockerfile
FROM node:20-alpine
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
EXPOSE 3000
CMD ["node", "server.js"]
```

### `selenium-tests/Dockerfile`
```dockerfile
FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium chromium-driver \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /tests
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY test_notes_app.py .
ENV CHROME_BIN=/usr/bin/chromium
# JUnit XML goes to /tests/reports (bind-mounted to the Jenkins workspace)
CMD ["pytest", "-v", "--junitxml=/tests/reports/report.xml", "test_notes_app.py"]
```

### `selenium-tests/test_notes_app.py`
```python
import os
import time
import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.options import Options

APP_URL = os.environ.get("APP_URL", "http://notes-app:3000")


@pytest.fixture
def driver():
    options = Options()
    options.add_argument("--headless=new")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.binary_location = os.environ.get("CHROME_BIN", "/usr/bin/chromium")
    d = webdriver.Chrome(options=options)
    yield d
    d.quit()


def test_home_page_loads(driver):
    """Test 1: the page is served and shows the expected title and heading."""
    driver.get(APP_URL)
    assert driver.title == "Student Notes"
    assert driver.find_element(By.ID, "heading").text == "Student Notes"


def test_add_note_is_stored_in_database(driver):
    """Test 2: submit a note through the form; it must be persisted in MongoDB
    and be displayed again after the redirect (proves app <-> DB connectivity)."""
    title = "selenium-note-%d" % int(time.time())
    driver.get(APP_URL)
    driver.find_element(By.ID, "title").send_keys(title)
    driver.find_element(By.ID, "body").send_keys("created by Selenium")
    driver.find_element(By.ID, "submit").click()

    notes = driver.find_element(By.ID, "notes").text
    assert title in notes
    # reload to prove it was read back from the database, not just echoed
    driver.get(APP_URL)
    assert title in driver.find_element(By.ID, "notes").text
```
