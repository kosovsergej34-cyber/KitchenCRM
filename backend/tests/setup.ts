// Test setup — минимальные env переменные для тестов
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/kitchen_crm_test?schema=public';
process.env.JWT_SECRET = 'test-secret-for-vitest-only-64-chars-minimum-length-required';
process.env.NODE_ENV = 'test';
