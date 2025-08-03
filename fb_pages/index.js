// Import other modules on this folder to export from this file
const teiHandleMessengerRequest = require("./tansen_ei");
const ndHandleMessengerRequest = require("./nepal_darpan");
const callSendAPI_JARVIS = require("./jarvis_home");


module.exports = {
  teiHandleMessengerRequest,
  ndHandleMessengerRequest,
  callSendAPI_JARVIS
}