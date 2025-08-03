const { dirname } = require('path');
const express = require("express");
const router = express.Router();

const { pairData, insertData } = require("./helper");
const teiHandleMessengerRequest = require("./pages/tansen_ei");
const SendMsgAPI = require("./tansen_ei");
const ndHandleMessengerRequest = require("./pages/nepal_darpan.js");
const callSendAPI_JARVIS = require("./pages/jarvis_home");

const appDir = dirname(require.main.filename);

const JARVIS_PID = process.env.JARVIS_PAGE_ID;
const NDARPAN_PID = process.env.NP_DARPAN_PAGE_ID;

// Verify facebook webhook
router.get("/", (req, res) => {
  if (req.query["hub.verify_token"] === process.env.WEBHOOK_VERIFY_TOKEN) {
    res.send(req.query["hub.challenge"]);
  }
  res.send("Token not matched!");
});

// Receive all the requests from Facebook
router.post("/", (req, res) => {
  // Notify Facebook api that event is received.
  res.status(200).send("EVENT_RECEIVED");

  const pageId = req.body.entry[0].id;
  const messages = req.body.entry[0].messaging;
  const sender_psid = messages[0].sender.id;
  // console.log(JSON.stringify(messages, null, 2));

  if (pageId === NDARPAN_PID) {
    // Nepal Darpan
    let message;
    if (messages[0].message) {
      if (messages[0].message.text) {
        message = messages[0].message.text;
      } else {
        message = "hello";
      }
      ndHandleMessengerRequest(sender_psid, message);
    } else return;
  } else if (pageId === JARVIS_PID) {
    // Jarvis
    if (messages[0].message) {
      messages.forEach((message) => {
        callSendAPI_JARVIS(sender_psid, message.message.text);
      });
    } else if (messages[0].postback) {
      messages.forEach((message) => {
        callSendAPI_JARVIS(sender_psid, message.postback.payload);
      });
    }
  } else {
    // Tansen Electricity Information
    if (messages[0].message) {
      messages.forEach((message) => {
        teiHandleMessengerRequest(sender_psid, message.message.text);
      });
    } else if (messages[0].postback) {
      messages.forEach((message) => {
        teiHandleMessengerRequest(sender_psid, message.postback.payload);
      });
    }
  }
});

module.exports = router;