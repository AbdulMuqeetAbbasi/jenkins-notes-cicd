// Build step: verify the app module loads and write a build manifest to dist/.
const fs = require('fs');
const path = require('path');

require('../server');
const dist = path.join(__dirname, '..', 'dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'build-info.json'), JSON.stringify({
  name: 'student-notes',
  builtAt: new Date().toISOString(),
  build: process.env.BUILD_NUMBER || 'local'
}, null, 2));
console.log('Build OK');
