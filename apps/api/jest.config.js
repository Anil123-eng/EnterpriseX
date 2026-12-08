module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  collectCoverageFrom: ['src/**/*.ts'],
  setupFiles: ['<rootDir>/tests/setup.ts'],
  globalSetup: '<rootDir>/tests/globalSetup.ts',
  maxWorkers: 1,
  // Some suites open PostgreSQL/supertest handles that can keep the Node
  // event loop alive after the tests finish. Without this, CI hangs until
  // the job-level timeout instead of failing/returning promptly.
  forceExit: true,
};
