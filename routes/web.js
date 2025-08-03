const { dirname } = require('path');
const express = require("express");
const router = express.Router();

const appDir = dirname(require.main.filename);

// Home page
router.get("/", (req, res) => {
  res.sendFile(appDir + "/views/index.html");
});

// Privacy Policy Page
router.get("/about", (request, response) => {
  response.sendFile(appDir + "/views/about.html");
});

// Privacy Policy Page
router.get("/privacy-policy", (request, response) => {
  response.sendFile(appDir + "/views/privacy-policy.html");
});

// Home page
router.get("/blood", (req, res) => {
  res.sendFile(appDir + "/views/blood.html");
});

module.exports = router;