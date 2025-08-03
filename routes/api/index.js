const express = require("express");
const router = express.Router();
const { MongoClient } = require("mongodb");

const { pairData } = require("./helper");

router.get("/get-chart-data", async (req, res) => {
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

module.exports = router;