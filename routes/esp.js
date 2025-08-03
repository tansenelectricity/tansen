const express = require("express");
const router = express.Router();
const { pairData, insertData } = require("./helper");
const SendMsgAPI = require("./tansen_ei");

// Handle electricity info sent by ESP
router.post("/esp", async (req, res) => {
  const { status } = req.body;

  const io = req.router.get("io");
  io.emit("statusChanged", { status });

  let date = new Date(new Date().valueOf() + 20700000);

  const dataToSave = {
    created_at: date,
    status,
  };
  insertData(res, "electricity_info", dataToSave);

  // whenever status changes, it will send msg to us.
  SendMsgAPI(status);
});

// Handle battery info sent by ESP
router.post("/battery", async (req, res) => {
  let created_at = new Date(new Date().valueOf() + 20700000);
  let incomingData = req.body;
  // console.log(incomingData);
  let dataToSave = Object.assign(incomingData, { created_at });

  // Insert data
  insertData(res, "battery_info", dataToSave);
});


module.export = router;