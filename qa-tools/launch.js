// Запуск браузера: путь из CHROME_PATH или установленный в системе Chrome.
const { chromium } = require('playwright-core');

const target = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
module.exports = (options = {}) => chromium.launch({ ...target, headless: true, ...options });
