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
        EMAIL_TO    = "abdul.muqeet@example.com"   // TODO: replace with your email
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
