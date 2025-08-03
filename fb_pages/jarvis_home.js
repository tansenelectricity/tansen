const fs = require("fs");
const express = require("express");
const axios = require("axios");
const { parse } = require("node-html-parser");
const router = express.Router();

const { pairData } = require("../helper");

// Response url to messenger
let url =
  "https://graph.facebook.com/v8.0/me/messages?access_token=" +
  process.env.JARVIS_PAGE_ACCESS_TOKEN;

let thingSpeakURL = "https://api.thingspeak.com/channels/1918279/";

let ThingSpeakURL =
  "https://api.thingspeak.com/update?api_key=D58ARX9HXMRY8TWM&";

let messageTemplate = {
  recipient: {
    id: "",
  },
  message: {
    attachment: {
      type: "template",
      payload: {
        template_type: "button",
        text: "",
      },
    },
  },
};

// Gate Open - 1, Gate Stop/Emer_Stop - 2, Gate Close - 0, Gate sOpen - 3
// Lights ON - 1, OFF - 0
//
const userProfile = {
  // 0 - Admin, 1 - Family Member, 2 - Rental Users, 3 - Test Members
  5507169536063521: { user_role: 0, user: "Janak Nepal" },
  5949925915019734: { user_role: 3, user: "Pranav Nepal" },
  5296736030454871: { user_role: 1, user: "Devendra Pandey" },
};
const commandTable = [
  {
    // Admin Command List
    help: {
      msg: "ADMIN\nA. Commands =>\n  1. gate lights on\n  2. gate lights off\n  3. lights on\n  4. lights off\n  5. lock\n  6. unlock\n  7. gate sopen\nB. Command Buttons =>\n",
    },
    gate_open: { field: "field1", value: 1, msg: "Gate is Opening..." },
    "gate close": { field: "field1", value: 0, msg: "Gate is Closing..." },
    "gate sopen": { field: "field1", value: 2, msg: "Gate is Opening..." },
    "gate lights on": {
      field: "field2",
      value: 1,
      msg: "Gate Lights Turned ON.",
    },
    "gate lights off": {
      field: "field2",
      value: 0,
      msg: "Gate Lights Turned OFF.",
    },
    lock: {
      field: "field3",
      value: 1,
      msg: "All the other accces are locked.",
    },
    unlock: { field: "field3", value: 0, msg: "All the access are unlocked." },
    "lights on": { field: "field4", value: 1, msg: "Lights Turned ON." },
    "lights off": { field: "field4", value: 0, msg: "Lights Turned OFF." },
    door_open: { field: "field5", value: 1, msg: "Door Unlocked" },
    s_gate_open: { field: "field6", value: 1, msg: "Small Gate Unlocked" },
  },
  {
    // Family Member Command List
    help: {
      msg: "FAMILY\nA. Commands =>\n  1. gate lights on\n  2. gate lights off\n  3. lights on\n  4. lights off\n  5. gate sopen\nB. Command Buttons =>\n",
    },
    gate_open: { field: "field1", value: 1, msg: "Gate is Opening..." },
    "gate close": { field: "field1", value: 0, msg: "Gate is Closing..." },
    "gate sopen": { field: "field1", value: 3, msg: "Gate is Opening..." },
    "gate lights on": {
      field: "field2",
      value: 1,
      msg: "Gate Lights Turned ON.",
    },
    "gate lights off": {
      field: "field2",
      value: 0,
      msg: "Gate Lights Turned OFF.",
    },
    "lights on": { field: "field4", value: 1, msg: "Lights Turned ON." },
    "lights off": { field: "field4", value: 0, msg: "Lights Turned OFF." },
    door_open: { field: "field5", value: 1, msg: "Door Unlocked" },
    s_gate_open: { field: "field6", value: 1, msg: "Small Gate Unlocked" },
  },
  {
    // Rental User Command List
    help: {
      msg: "GUEST\nA. Commands =>\n  1. gate lights on\n  2. gate lights off\n  3. lights on\n  4. lights off\nB. Command Buttons =>\n",
    },
    gate_open: { field: "field1", value: 1, msg: "Gate is Opening..." },
    "gate lights on": {
      field: "field2",
      value: 1,
      msg: "Gate Lights Turned ON.",
    },
    "gate lights off": {
      field: "field2",
      value: 0,
      msg: "Gate Lights Turned OFF.",
    },
    "lights on": { field: "field4", value: 1, msg: "Lights Turned ON." },
    "lights off": { field: "field4", value: 0, msg: "Lights Turned OFF." },
    s_gate_open: { field: "field6", value: 1, msg: "Small Gate Unlocked" },
  },
  {
    // Test User Command List
    help: {
      msg: "TEST GUEST\nCommands =>\n   1. gate lights on\n   2. gate lights off\n",
    },
    "gate lights on": {
      field: "field2",
      value: 1,
      msg: "Gate Lights Turned ON.",
    },
    "gate lights off": {
      field: "field2",
      value: 0,
      msg: "Gate Lights Turned OFF.",
    },
  },
];
let bulk_update = {
  write_api_key: "D58ARX9HXMRY8TWM",
  updates: [
    {
      created_at: new Date(new Date().valueOf() + 20700000),
    },
  ],
};

async function callSendAPI_JARVIS(sender_psid, response) {
  // console.log(sender_psid);
  // console.log(response);
  // console.log(userProfile[(sender_psid)])
  response = response.toLowerCase();

  // console.log(commandTable[userProfile[sender_psid].user_role][response])

  if (userProfile[sender_psid]) {
    // console.log(userProfile[sender_psid].user_role)
    const user_role = userProfile[sender_psid].user_role;
    messageTemplate.recipient.id = sender_psid;
    setButtons(user_role);

    // calling the corresponding function with processed parameters.
    if (commandTable[user_role][response]) {
      const { field, value, msg } = commandTable[user_role][response];

      // yeha vanda mathi ko code le kaam gareko chha
      // console.log(field);
      //  console.log(value);
      //  console.log(msg);

      if (field) {
        bulk_update.updates[field] = value;
        // Send Values to ThingSpeak Server
        axios
          .post(ThingSpeakURL + field + "=" + value)
          .then((res) => {
            //console.log(res);
            return;
          })
          .catch((e) => {
            console.log(e);
          });
      }
      sendMessage(msg);
    } else {
      setButtons(3)
      sendMessage(
        "Invalid Input"
      );
    }
  } else {
    (messageTemplate = {
      recipient: {
        id: sender_psid,
      },
      message: {
        text: "Access Denied",
      },
    }),
      // Send response
      axios
        .post(url, messageTemplate)
        .then((res) => {
          return;
        })
        .catch((e) => {
          console.log(e);
        });
  }
}

async function sendMessage(messageToSend) {
  messageTemplate.message.attachment.payload.text = messageToSend;

  // Send response
  axios
    .post(url, messageTemplate)
    .then((res) => {
      return;
    })
    .catch((e) => {
      console.log(e);
    });
}

async function setButtons(userRole) {
  if (userRole == 2) {
    messageTemplate.message.attachment.payload.buttons = [
      {
        type: "postback",
        title: "Open The Gate",
        payload: "gate_open",
      },
      {
        type: "postback",
        title: "Open The Small Gate",
        payload: "s_gate_open",
      },
    ];
  } else if (userRole == 0 || userRole == 1) {
    messageTemplate.message.attachment.payload.buttons = [
      {
        type: "postback",
        title: "Open The Gate",
        payload: "gate_open",
      },
      {
        type: "postback",
        title: "Open The Small Gate",
        payload: "s_gate_open",
      },
      {
        type: "postback",
        title: "Open The Door",
        payload: "door_open",
      },
    ];
  } else {
    messageTemplate.message.attachment.payload.buttons = [
      {
        type: "postback",
        title: "Command List",
        payload: "help",
      },
    ];
  }
}

module.exports = callSendAPI_JARVIS;
