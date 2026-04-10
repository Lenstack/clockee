/**
 * Global E2E Test Type Definitions
 */

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      CI?: string;
      PORT?: string;
    }
  }
}

export {};
