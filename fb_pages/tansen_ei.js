const fs = require("fs");
const { dirname } = require('path');
const express = require("express");
const { MongoClient } = require("mongodb");
const axios = require("axios");
const { parse } = require("node-html-parser");
const router = express.Router();

// const canvas = require("../helper/canvas");
const {canvas, pairData, sendSenderAction } = require("../helper");

const appDir = dirname(require.main.filename);

// Response url to messenger
let url =
  "https://graph.facebook.com/v17.0/me/messages?access_token=" +
  process.env.PAGE_ACCESS_TOKEN;

// Send message
async function teiHandleMessengerRequest(sender_psid, response) {
  // Database initilization
  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });

  let textToSend;

  // Send typing bubble
  let bubbleTemplate = {
    recipient: {
      id: sender_psid,
    },
    sender_action: "typing_on",
  };

  axios
    .post(url, bubbleTemplate)
    .then((res) => {
      return;
    })
    .catch((e) => {
      console.log(e);
    });

  // Fetch user's first name
  let fullName = await axios
    .get(
      "https://graph.facebook.com/" +
        sender_psid +
        "?fields=name&access_token=" +
        process.env.PAGE_ACCESS_TOKEN
    )
    .then((res) => res.data.name)
    .catch((err) => "Hi");

  // Create message template
  let messageTemplate = {
    recipient: {
      id: sender_psid,
    },
    message: {
      attachment: {
        type: "template",
        payload: {
          template_type: "button",
          text: "",
          buttons: [
            {
              type: "web_url",
              url: "https://tansenelectricityinfo.glitch.me",
              title: "Visit Website",
            },
            {
              type: "postback",
              title: "Current Status",
              payload: "status",
            },
            {
              type: "postback",
              title: "Today's Log",
              payload: "today",
            },
          ],
        },
      },
    },
  };

  checkUserData(fullName, sender_psid);

  /*  3212210462177996 (Hari) 3055417514579261 (Janak) */
  if (sender_psid == 3212210462177996) {
    let batteryBtn = {
      type: "postback",
      title: "Battery Info",
      payload: "binfo",
    };

    messageTemplate.message.attachment.payload.buttons[0] = batteryBtn;
  }

  if (response === "today") {
    let from = new Date(new Date().toString().substr(4, 11));
    let to = new Date(from.valueOf() + 86400000);
    // console.log("From: ", from, "To: ", to);
    try {
      await client.connect();
      const database = client.db("tansen");
      const collection = database.collection("electricity_info");
      let result = await collection
        .find({ created_at: { $gte: from, $lt: to } })
        .sort({ created_at: 1 })
        .toArray();
      // console.log(result);
      result = pairData(result);
      // console.log(result);

      // If no record found
      if (result.length == 0) {
        messageTemplate.message.attachment.payload.text = `${
          fullName.split(/\s+/)[0]
        }, no outage record found.`;

        // Send response
        axios
          .post(url, messageTemplate)
          .then((res) => {
            null;
          })
          .catch((e) => {
            console.log(e);
          });

        return;
      }

      const fileName = +new Date() + ".png";
      const buffer = await canvas(result).toBuffer("image/png");
      fs.writeFile(appDir + "/public/" + fileName, buffer, (e) => {
        // if (e) console.log(e);

        // Send response
        axios
          .post(url, {
            recipient: {
              id: sender_psid,
            },
            message: {
              attachment: {
                type: "image",
                payload: {
                  // url: "https://cdn.glitch.com/10a03bf3-9478-4eed-adf6-4ea54f83bd30%2Ftansen-electricity-information.jpg?v=1598253381808",
                  // url: appDir + "/public/image.png",
                  url: "https://tansenelectricityinfo.glitch.me/" + fileName,
                  is_reusable: false,
                },
              },
            },
          })
          .then((res) => {
            messageTemplate.message.attachment.payload.text = `${
              fullName.split(/\s+/)[0]
            }, please visit our website for more information.`;
            // Send response
            axios
              .post(url, messageTemplate)
              .then((res) => {
                // Delete old reord file
                fs.readdir(appDir + "/public", (err, files) => {
                  const regex = /^.*\.(png)$/;
                  const numberOfFiles = files.length;
                  for (let i = 0; i < numberOfFiles; i++) {
                    if (regex.test(files[i])) {
                      fs.unlink(appDir + "/public/" + files[i], () => null);
                    }
                  }
                });
              })
              .catch((e) => {
                console.log(e);
              });
          })
          .catch((e) => {
            // console.log(e);
          });
      });
    } catch (e) {
      console.log(e);
    } finally {
      await client.close();
    }
  } else if (response === "status") {
    try {
      await client.connect();
      const database = client.db("tansen");
      const collection = database.collection("electricity_info");

      const result = await collection
        .find({})
        .sort({ created_at: -1 })
        .limit(1)
        .toArray();

      const since =
        result[0].type === "System Generated"
          ? result[0].since
          : result[0].created_at;

      messageTemplate.message.attachment.payload.text =
        fullName.split(/\s+/)[0] +
        ", electricity status is " +
        result[0].status.toUpperCase() +
        " since " +
        since.toLocaleString("en-US", {
          // timeZone: "Asia/Kathmandu",
          dateStyle: "short",
          // timeStyle: "short"
        }) +
        ".";

      // Send response
      axios
        .post(url, messageTemplate)
        .then((res) => {
          return;
        })
        .catch((e) => {
          console.log(e);
        });
    } catch (e) {
      console.log(e);
    } finally {
      client.close();
    }
  } else if (response === "binfo" || response === "Binfo") {
    try {
      await client.connect();
      const database = client.db("tansen");
      const collection = database.collection("battery_info");

      const result = await collection
        .find({})
        .sort({ created_at: -1 })
        .limit(1)
        .toArray();

      let messageToSend = `battery info is as follows:\n---------------------------\nVoltage: ${
        result[0].voltage.value / 1000
      } V\nCurrent: ${result[0].current.value / 1000} A\nCharge: ${
        result[0].charge_percentage.value
      }%\nTTD: ${result[0].time_to_discharge.value} Min\nRC: ${
        result[0].remaining_capacity.value
      } mAh\nTemp: ${((result[0].temprature.value - 32) * (5 / 9)).toFixed(
        2
      )} °C\nCC: ${result[0].cycle_count.value}\nTTFC: ${
        result[0].time_to_fullcharge.value
      } Min\n---------------------------\nDate: ${new Date(
        result[0].created_at
      ).toLocaleString("en-US", {
        // timeZone: "Asia/Kathmandu",
        dateStyle: "medium",
        dateStyle: "short",
        timeStyle: "short",
      })}`;

      messageTemplate.message.attachment.payload.text =
        fullName.split(/\s+/)[0] + ", " + messageToSend;

      // Send response
      axios
        .post(url, messageTemplate)
        .then((res) => {
          return;
        })
        .catch((e) => {
          console.log(e);
        });
    } catch (e) {
      console.log(e);
      // console.log(e);
    } finally {
      await client.close();
    }
  } else {
    messageTemplate.message.attachment.payload.text = `${
      fullName.split(/\s+/)[0]
    } please press one of the buttons below to get the information.`;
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

  // Send typing bubble off
  bubbleTemplate.sender_action = "typing_off";

  axios
    .post(url, bubbleTemplate)
    .then((res) => {
      return;
    })
    .catch((e) => {
      console.log(e);
    });
}

// This route is to log the username and userid to mongodb database.
async function checkUserData(userFullName, userPSid) {
  // Database initilization
  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });

  try {
    await client.connect();
    const database = client.db("tansen");
    const collection = database.collection("user_data");

    const data = {
      fullName: userFullName,
      user_psid: userPSid,
    };
    const result = await collection
      .find({ user_psid: userPSid })
      .sort({})
      .limit(1)
      .toArray();
    //console.log(result[0]);
    if (result[0] == undefined) {
      //console.log("YES")
      // Save record to database
      // try {
      //   collection.insertOne(data);
      // } catch (e) {
      //   null;
      // }
      insertUserData(userFullName, userPSid);
    }
  } catch (e) {
    console.log(e);
  } finally {
    await client.close();
  }
}

// This route is to log the username and userid to mongodb database.
async function insertUserData(userFullName, userPSid) {
  // Database initilization
  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });
  const data = {
    fullName: userFullName,
    user_psid: userPSid,
  };
  //console.log(data);

  try {
    await client.connect();
    const database = client.db("tansen");
    const collection = database.collection("user_data");

    const result = await collection.insertOne(data);
    //this above line works fine but not the one below.

    // const result = await collection.updateOne(filter, data, option);
  } catch (e) {
    console.log(e);
  } finally {
    await client.close();
  }
}

module.exports = teiHandleMessengerRequest;
