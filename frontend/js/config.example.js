/**
 * SiteSnap — Example Configuration Template
 * Copy this file to `config.js` in the same folder (`frontend/js/config.js`)
 * and replace the placeholder strings with your own Azure endpoints.
 *
 * SECURITY NOTE:
 * `config.js` is listed in `.gitignore` so live `sig=` SAS keys are never
 * committed to GitHub.
 */

window.SITESNAP_CONFIG = {
  // Set to true for offline/local demonstration using localStorage mock data.
  // Set to false once your 5 Azure Logic App CRUD endpoints are filled in below.
  USE_MOCK_MODE: true,

  // Active signed-in demo user (matches dbo.USERS UserID = 2)
  CURRENT_USER: {
    UserID: 2,
    FullName: "Daniel O'Connor",
    Role: "Site Engineer",
  },

  // 5 Azure Logic App CRUD Endpoints (Lab 8 pattern: CIA, RAA, RIA, UIA, DIA)
  CIA_POST_URL: "<YOUR_LOGIC_APP_URL>",
  RAA_GET_ALL_URL: "<YOUR_LOGIC_APP_URL>",
  RIA_GET_ONE_URL: "<YOUR_LOGIC_APP_URL>",
  UIA_PUT_URL: "<YOUR_LOGIC_APP_URL>",
  DIA_DELETE_URL: "<YOUR_LOGIC_APP_URL>",

  // Advanced Feature 1: Python Azure Function Validator (Lab 7 pattern)
  AZURE_FUNCTION_VALIDATE_URL: "<YOUR_FUNCTION_APP_URL>",

  // Advanced Feature 2: Azure AI Translator endpoint (Lab 12 pattern)
  TRANSLATOR_API_URL: "<YOUR_TRANSLATOR_API_URL>",
  TRANSLATOR_REGION: "<YOUR_AZURE_REGION>",
  TRANSLATOR_API_KEY: "<YOUR_TRANSLATOR_KEY_OR_PROXY_ENDPOINT>",

  // Azure Blob Storage container base URL
  BLOB_CONTAINER_BASE_URL: "<YOUR_BLOB_CONTAINER_BASE_URL>",
};
