require('dotenv').config();
const app = require('./src/app');
const bootstrapAdmin = require('./src/config/bootstrapAdmin');
const PORT = process.env.PORT || 5000;

async function start() {
  await bootstrapAdmin();

  app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/api/health`);
  });
}

start();