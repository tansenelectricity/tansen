const axios = require("axios");
const { MongoClient } = require("mongodb");

function pairData(json) {
  let pairedData = [];
  let dataLength = json.length;
  let tempData = {};
  let lastStatus;
  for (let i = 0; i < dataLength; i++) {
    let { status: currentStatus, created_at: currentDate } = json[i];

    // If first status is online then it means electricity was previously out.
    if (i == 0 && currentStatus == "online") {
      const offlineDate = currentDate.toISOString().substr(0, 10);
      pairedData.push({
        offline: offlineDate,
        online: currentDate,
      });

      lastStatus = currentStatus;
      continue;
    }

    if (lastStatus == currentStatus) continue;

    tempData[currentStatus] = currentDate;

    if (currentStatus == "online") {
      pairedData.push(tempData);
      tempData = {};
    }

    // If last status is offline then it means electricity is still out.
    if (i == dataLength - 1 && currentStatus == "offline") {
      pairedData.push(tempData);
    }

    lastStatus = currentStatus;
  }

  return pairedData;
}

function formatTime(outage) {
  if (outage < 60) outage = "<1m";
  else {
    let hours = Math.trunc(outage / 3600);
    outage %= 3600;
    let min = Math.trunc(outage / 60);
    let sec = Math.trunc((outage %= 60));

    outage = `${hours === 0 ? "00" : hours < 10 ? "0" + hours : hours}:${
      min === 0 ? "00" : min < 10 ? "0" + min : min
    }`;
    // :${sec === 0 ? "00" : sec < 10 ? "0" + sec : sec}`;
  }
  return outage;
}

function sendSenderAction(url, recipient_psid, sender_action) {
  let senderActionTemplate = {
    recipient: { id: recipient_psid },
    sender_action,
  };

  axios
    .post(url, senderActionTemplate)
    .then((res) => {
      return;
    })
    .catch((e) => console.log(e));
}

// Helper function to insert data to databse
async function insertData(res, collection_to_save, data) {
  // Database initilization
  const client = new MongoClient(process.env.DB_URI, {
    useUnifiedTopology: true,
    useNewUrlParser: true,
  });

  try {
    await client.connect();
    const database = client.db("tansen");
    const collection = database.collection(collection_to_save);

    const result = await collection.insertOne(data);
    res.sendStatus(200);
  } catch (e) {
    res.sendStatus(400);
  } finally {
    await client.close();
  }
}


module.exports = {
  pairData,
  formatTime,
  sendSenderAction,
  insertData,
};