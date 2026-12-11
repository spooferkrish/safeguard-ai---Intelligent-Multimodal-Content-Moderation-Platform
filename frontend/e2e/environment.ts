// A local certificate exception is limited to explicitly opted-in test contexts.
export const testTLS = {
  ignoreHTTPSErrors: process.env.E2E_IGNORE_HTTPS_ERRORS === "1",
};
