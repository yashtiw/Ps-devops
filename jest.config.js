const { createDefaultPreset } = require("ts-jest");

const tsJestTransformCfg = createDefaultPreset().transform;

/** @type {import("jest").Config} **/
module.exports = {
  testEnvironment: "node",
  transform: {
    ...tsJestTransformCfg,
  },
  // 1. Force Jest to collect coverage data automatically
  collectCoverage: true,

  // 2. Tell Jest exactly which source files to analyze
  collectCoverageFrom: [
    'lib/**/*.ts',
    'src/**/*.{js,ts}', // Tracks your integrated agent logic files
    '!**/node_modules/**',
    '!**/cdk.out/**'
  ],

  // 3. Optional: Define where to output the report files
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
  },
};