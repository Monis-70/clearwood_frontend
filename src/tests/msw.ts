import { setupServer } from 'msw/node';

/**
 * One MSW server for every test. Any request without a handler fails the test
 * (`onUnhandledRequest: 'error'`), so no test can silently reach a real network.
 */
export const server = setupServer();
