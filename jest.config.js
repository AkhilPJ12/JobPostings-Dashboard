const nextJest = require('next/jest')
const path = require('path')

const createJestConfig = nextJest({
    // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
    dir: './',
})

// Shared config
const sharedConfig = {
    rootDir: path.resolve(__dirname),
    moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/$1',
    },
    collectCoverageFrom: [
        'app/**/*.{js,jsx,ts,tsx}',
        'components/**/*.{js,jsx,ts,tsx}',
        'lib/**/*.{js,jsx,ts,tsx}',
        '!**/*.d.ts',
        '!**/node_modules/**',
        '!**/.next/**',
        '!**/coverage/**',
        '!**/jest.config.js',
    ],
}

// Frontend tests (components, integration) — need jsdom
const frontendConfig = {
    ...sharedConfig,
    displayName: 'frontend',
    testEnvironment: 'jest-environment-jsdom',
    setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
    testMatch: [
        '**/__tests__/frontend/**/*.test.[jt]s?(x)',
        '**/__tests__/integration/**/*.test.[jt]s?(x)',
    ],
}

const liveTestFiles = [
    '<rootDir>/__tests__/backend/public-api-live.test.ts',
]

// Backend tests (mocked database and scraper utilities) — use node
const backendConfig = {
    ...sharedConfig,
    displayName: 'backend',
    testEnvironment: 'node',
    testMatch: [
        '**/__tests__/backend/**/*.test.[jt]s?(x)',
    ],
    testPathIgnorePatterns: liveTestFiles,
}

// Live Supabase smoke tests — opt in with `pnpm test:live`
const liveConfig = {
    ...sharedConfig,
    displayName: 'live',
    testEnvironment: 'node',
    testMatch: liveTestFiles,
}

// Lib tests (pure utilities) — use jsdom for compatibility
const libConfig = {
    ...sharedConfig,
    displayName: 'lib',
    testEnvironment: 'jest-environment-jsdom',
    setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
    testMatch: [
        '**/__tests__/lib/**/*.test.[jt]s?(x)',
    ],
}

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
module.exports = async () => {
    // Load .env.local for all test projects (Next.js createJestConfig does this internally,
    // but we need it applied to all projects in the multi-project setup)
    require('dotenv').config({ path: path.resolve(__dirname, '.env.local') })

    const nextConfig = await createJestConfig({})()

    // Extract transform config from Next.js config
    const { transform, transformIgnorePatterns, moduleNameMapper: nextModuleNameMapper } = nextConfig

    // Apply Next.js transform to all projects
    const applyNextTransforms = (config) => ({
        ...config,
        transform,
        transformIgnorePatterns,
        moduleNameMapper: {
            ...nextModuleNameMapper,
            ...config.moduleNameMapper,
        },
    })

    return {
        projects: [
            applyNextTransforms(frontendConfig),
            applyNextTransforms(backendConfig),
            applyNextTransforms(libConfig),
            applyNextTransforms(liveConfig),
        ],
        // All source files remain in the report. Enforce complete coverage for the rollout modules.
        coverageThreshold: Object.fromEntries([
            './lib/modules/ingestion/boards.ts',
            './lib/modules/ingestion/window.ts',
            './lib/modules/ingestion/domains.ts',
            './lib/modules/ingestion/registry.ts',
            './lib/modules/ingestion/discovery.ts',
            './lib/modules/ingestion/adapters/job-posting.ts',
            './scripts/collect-board.ts',
            './scripts/scrape-board-jobs.ts',
            './scripts/board-sample.ts',
            './scripts/check-careers.ts',
        ].map(file => [file, { lines: 100, branches: 100, functions: 100, statements: 100 }])),
        collectCoverageFrom: [...sharedConfig.collectCoverageFrom, 'hooks/**/*.{ts,tsx}', 'scripts/**/*.ts'],
    }
}
