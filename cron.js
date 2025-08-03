const { MongoClient } = require("mongodb");
const CronJob = require("cron").CronJob;

new CronJob(
  "0 15 18 * * *",
  async function () {
    // Database initilization
    const client = new MongoClient(process.env.DB_URI, {
      useUnifiedTopology: true,
      useNewUrlParser: true,
    });

    try {
      await client.connect();
      const database = client.db("tansen");
      const collection = database.collection("electricity_info");

      // Fetch the last status
      const result = await collection
        .find({})
        .sort({ created_at: -1 })
        .limit(1)
        .toArray();

      // Create the record to save
      const dataToSave = {
        status: result[0].status,
        created_at: new Date(),
        since:
          result[0].type === "System Generated"
            ? result[0].since
            : result[0].created_at,
        type: "System Generated",
      };

      // Save record to database
      try {
        collection.insertOne(dataToSave);
      } catch (e) {
        null;
      }
    } catch (e) {
      null;
    } finally {
      // Close the database connection
      await client.close();
    }
  },
  null,
  true,
  "Asia/Kathmandu"
);
