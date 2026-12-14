const path = require('path');
const dotenv = require('dotenv');

const loadEnv = () => {
  // Prefer Neon-managed root env first.
  dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });
  // Then load backend-specific variables and override stale shell/system values.
  dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });
};

module.exports = loadEnv;