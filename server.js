// server.js - Includes modules
const path = require("path");
const http = require("http");
const express = require("express");
const { MongoClient } = require("mongodb");
const axios = require("axios");
const socketio = require("socket.io");
const { parse } = require("node-html-parser");

// Import environment variables
const PORT = process.env.PORT;
//const JARVIS_PID = process.env.JARVIS_PAGE_ID;
const NDARPAN_PID = process.env.NP_DARPAN_PAGE_ID;

// const cors = require('cors');

const { teiHandleMessengerRequest } = require("./fb_pages");

const { pairData, insertData } = require("./helper");
// const SendMsgAPI = require("./tansen_ei");

const ndHandleMessengerRequest = require("./nepal_darpan.js");
//const callSendAPI_JARVIS = require("./jarvis_home");

// Set CronJob
global.CronJob = require("./cron.js");

// Initilize express app
const app = express();

// Create HTTP server
const server = http.createServer(app);

// Initilize socketio
const io = socketio(server);

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
// app.use(cors());

// Pug setup
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "pug");
app.set("io", io);

// Make all the files in 'public' available
app.use(express.static(path.join(__dirname, "public")));

app.use("/", require("./routes/web"));

app.get("/get-chart-data", async (req, res) => {
  let { from, to, groupBy = "day" } = req.query;
  //console.log(from);
  const groupKey = groupBy == "day" ? "$dayOfMonth" : "$month";

  if (!from || !to) return res.send("'from' & 'to' date required!");
  // Convert to date object
  from = new Date(req.query.from);
  to = to ? new Date(to) : new Date(new Date(from).valueOf() + 86399000);

  // Database initilization
  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });

  try {
    await client.connect();
    const database = client.db("tansen");
    const collection = database.collection("electricity_info");

    let result = await collection
      .aggregate([
        {
          $match: {
            created_at: {
              $gt: new Date(from),
              $lt: new Date(to),
            },
          },
        },
        {
          $sort: {
            created_at: 1,
          },
        },
        {
          $group: {
            _id: {
              [groupKey]: "$created_at",
            },
            data: {
              $push: "$$ROOT",
            },
          },
        },
        {
          $project: {
            [groupBy]: "$_id",
            outage: "$data",
            _id: 0,
          },
        },
      ])
      .toArray();

    const dataLength = result.length;
    for (let i = 0; i < dataLength; i++) {
      const outage = pairData(result[i].outage);
      result[i].outage = outage;
    }
    //console.log(JSON.stringify(result, null, 2));
    res.send(result);
  } catch (e) {
    res.status(400).send(e.message);
  } finally {
    await client.close();
  }
});

// Verify facebook webhook
app.get("/webhook", (req, res) => {
  if (req.query["hub.verify_token"] === process.env.WEBHOOK_VERIFY_TOKEN) {
    res.send(req.query["hub.challenge"]);
  }
  res.send("Token not matched!");
});

// Receive all the requests from Facebook
app.post("/webhook", (req, res) => {
  // Notify Facebook api that event is received.
  res.status(200).send("EVENT_RECEIVED");

  // console.log(JSON.stringify(req.body, null, 2));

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

// Handle electricity info sent by ESP
app.post("/esp", async (req, res) => {
  const { status } = req.body;

  const io = req.app.get("io");
  io.emit("statusChanged", { status });

  let date = new Date(new Date().valueOf() + 20700000);

  const dataToSave = {
    created_at: date,
    status,
  };
  insertData(res, "electricity_info", dataToSave);

  // whenever status changes, it will send msg to us.
  // SendMsgAPI(status);
});

// Handle battery info sent by ESP
app.post("/battery", async (req, res) => {
  let created_at = new Date(new Date().valueOf() + 20700000);
  let incomingData = req.body;
  // console.log(incomingData);
  let dataToSave = Object.assign(incomingData, { created_at });

  // Insert data
  insertData(res, "battery_info", dataToSave);
});

// This route will be accessed from JavaScript
app.get("/status", async (req, res) => {
  let { from, to } = req.query;
  // Convert to date object
  from = new Date(req.query.from);
  to = to ? new Date(to) : new Date(new Date(from).valueOf() + 86399000);

  // Database initilization
  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });

  try {
    await client.connect();
    const database = client.db("tansen");
    const collection = database.collection("electricity_info");
    let result = await collection
      .aggregate([
        {
          $match: {
            created_at: {
              $gt: new Date(from),
              $lt: new Date(to),
            },
          },
        },
        {
          $project: {
            _id: 0,
            status: "$status",
            at: "$created_at",
          },
        },
        {
          $sort: {
            at: 1,
          },
        },
      ])
      .toArray();
    res.json(result);
  } catch (e) {
    res.sendStatus(400);
  } finally {
    await client.close();
  }
});

// Get last status
app.get("/get-current-status", async (req, res) => {
  // Database initilization
  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });

  try {
    await client.connect();
    const database = client.db("tansen");
    const collection = database.collection("electricity_info");

    const result = await collection
      .find({})
      .sort({ created_at: -1 })
      .limit(1)
      .toArray();
    let status = result[0].status === "online" ? "1" : "0";
    res.send(status);
    //console.log(process.env.DB_URI);
  } catch (e) {
    res.sendStatus(400);
  } finally {
    await client.close();
  }
});

app.get("/pug", (req, res) => {
  res.render("index", { loading: true });
});

app.get("/battery", async (req, res) => {
  // Database initilization
  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });

  try {
    await client.connect();
    const database = client.db("tansen");
    const collection = database.collection("battery_info");

    const result = await collection
      .find({})
      .sort({ $natural: -1 })
      .limit(12)
      .toArray();

    res.render("battery", { result });
  } catch (e) {
    res.sendStatus(400);
  } finally {
    await client.close();
  }
});

// Temporary function to record nfc tag string.
// Handle nfc tag String sent by ESP
app.post("/nfc", async (req, res) => {
  const { tag } = req.body;
  if (tag == "") {
    console.log("Empty Tag")
    res.sendStatus(200);
  }else if(tag.length != 20)
  {
    console.log(`${tag} - ${tag.length} - tag length error`)
    res.sendStatus(200);
  }else {
    console.log(`${tag} - ${tag.length}`);
    let date = new Date(new Date().valueOf() + 20700000);
    const dataToSave = {
      created_at: date,
      tag,
    };
    insertNFCData(res, "nfctag", dataToSave);
  }
  
});

//This is a part of Janak's project and for a short time period.
// Helper function to insert data to databse
async function insertNFCData(res, collection_to_save, tagUID) {
  // Database initilization
  //console.log(tagUID.tag);

  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });

  try {
    await client.connect();
    const database = client.db("nfc");
    const collection = database.collection(collection_to_save);

    const result = await collection
      .find({ tag: tagUID.tag })
      .sort({})
      .limit(1)
      .toArray();
    //console.log(result[0]);

    if (result[0] == undefined) {
      console.log("New Card");

      result = await collection.insertOne(tagUID);
    } else {
      console.log("Database already has the UID");
    }
    res.sendStatus(200);
  } catch (e) {
    res.sendStatus(400);
  } finally {
    await client.close();
  }
}

app.post("/wakeup", async (req, res) => {
  //console.log("Wake up signal received.");
  res.send("OK");
});

// listen for requests :)
server.listen(PORT, () => {
  console.log("Your app is listening on port " + PORT);
});
