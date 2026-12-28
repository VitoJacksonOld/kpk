// Шукає невикористані функції, звертання до неіснуючих змінних і недосяжний код у зібраному app.js
import globals from "globals";
export default [
  {
    files: ["app.js"],
    languageOptions: { sourceType: "script", ecmaVersion: 2024, globals: { ...globals.browser, qrcode: "readonly", jsQR: "readonly" } },
    rules: { "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }], "no-undef": "error", "no-unreachable": "error", "no-dupe-keys": "error", "no-redeclare": "error", "no-const-assign": "error" },
  },
];
