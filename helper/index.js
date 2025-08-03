const {
  pairData,
  formatTime,
  sendSenderAction,
  insertData,
} = require("./functions");
const { districts, provinces } = require("./districts_provinces");
const canvas = require("./canvas");

module.exports = {
  canvas,
  districts,
  provinces,
  pairData,
  formatTime,
  sendSenderAction,
  insertData,
};
