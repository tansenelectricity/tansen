const express = require("express");
const axios = require("axios");
const { parse } = require("node-html-parser");
const { districts, provinces } = require("./helper/districts_provinces.js");
const { sendSenderAction } = require("./helper");

// Response url to messenger
let url =
  "https://graph.facebook.com/v17.0/me/messages?access_token=" +
  process.env.NP_DARPAN_PAGE_ACCESS_TOKEN;

// Template as facebook documentation
let messengerTemplate = {
  recipient: {
    id: "",
  },
  message: {
    text: "",
  },
};

async function ndHandleMessengerRequest(sender_psid, response) {
  messengerTemplate.recipient.id = sender_psid;

  // Send seen and  action
  sendSenderAction(url, sender_psid, "mark_seen");
  sendSenderAction(url, sender_psid, "typing_on");

  response = response.toLowerCase().split(" ");
  // const [district, constituency] = response.toLowerCase().split(" ");

  if (response[0] == "rukum") {
    messengerTemplate.message.text =
      "कृपया रूकुम पूर्व वा पश्चिम छुट्याएर लेख्नुहोस्।\n\nजस्तैः rukumeast 1 अथवा rukumwest 1";
    sendResponseToMessenger();
    return;
  }

  if (
    response[0] == "parasi" ||
    response[0] == "nawalparasi" ||
    response[0] == "nawalpur"
  ) {
    messengerTemplate.message.text =
      "कृपया नवलपरासी पूर्व वा पश्चिम छुट्याएर लेख्नुहोस्।\n\nजस्तैः nawalparasieast 1 अथवा nawalparasiwest 1";
    sendResponseToMessenger();
    return;
  }

  if (response.length < 2 || response.length > 2) {
    const randomIndex = Math.floor(Math.random() * 77);
    messengerTemplate.message.text = `कृपया जिल्ला र निर्वाचन क्षेत्र नंम्बर एक स्पेस छुट्याएर लेख्नुहोस्।\n\nजस्तैः ${districts[randomIndex]} 1`;
    sendResponseToMessenger();
    return;
  }

  const province = provinces[districts.indexOf(response[0])] || null;
  if ((response[0] === "ilam")) response[0] = "illam";

  let reply = "";

  if (!province) {
    const randomIndex = Math.floor(Math.random() * 77);
    messengerTemplate.message.text = `कृपया जिल्लाको नाम सही लेख्नुहोस्।\n\nजस्तैः ${districts[randomIndex]} 1`;
    sendResponseToMessenger();
    return;
  }

  let root = await axios
    .get(
      `https://election.ekantipur.com/pradesh-${province}/district-${response[0]}?lng=nep`
    )
    .then((res) => res.data)
    .catch((e) => {
      messengerTemplate.message.text = `तपाईंले टाइप गर्नुभएको जिल्लाको नतिजा भेटिएन। कृपया फरक स्पेलिङ टाइप गरेर पुनः प्रयास गर्नुहोस्।`;
      sendResponseToMessenger();
      return;
    });

  root = await parse(root);
  // const district = root.querySelector(".breadcrumb-item.active").text;

  root = root.querySelector(".election-2079");
  const constituencies = root.querySelectorAll(".col-md-6");
  // constituencies.shift(); // Remove the first card which contains map of the district.

  // Handle if invalid constituency selected
  const numberOfconstituencies = constituencies.length;
  if (response[1] > numberOfconstituencies) {
    messengerTemplate.message.text = `यस जिल्लामा जम्मा ${numberOfconstituencies} निर्वाचन क्षेत्र छन्। कृपया सहि क्षेत्र छान्नुहोस्।`;
    sendResponseToMessenger();
    return;
  }

  const constituency = constituencies[response[1] - 1];

  // reply += district;

  let constituencyName = constituency.querySelector(".card-title");
  constituencyName = constituencyName.text.trim();
  reply += `${constituencyName.replace(" - ", " जिल्ला\n\nप्रतिनिधिसभा ")}\n`;
  
  const row = constituency.querySelectorAll(".row.align-items-xl-center");

  const candidates = constituency.querySelectorAll(".nominee-name");
  const parties = constituency.querySelectorAll(".candidate-party-name");
  const votes = constituency.querySelectorAll(".vote-count");
  const flags = constituency.querySelectorAll(".fa-check");

  const noOfCandidates = candidates.length < 6 ? candidates.length : 6;
  for (let i = 0; i < noOfCandidates; i += 2) {
    const name = candidates[i].text.trim();
    const party = parties[i].rawText.trim();
    const vote = votes[i / 2].text.trim() || "०";
    const flag = flags[i / 2];

    reply += `• ${name} (${party}) - ${vote} ${flag ? "(विजयी 🥇)" : ""}\n`;
  }

  let provincialRoot = await axios
    .get(
      `https://election.ekantipur.com/province-level-results/pradesh-${province}/district-${response[0]}?lng=nep`
    )
    .then((res) => res.data);

  provincialRoot = await parse(provincialRoot);

  provincialRoot = provincialRoot.querySelector(".main-container");
  const provincialConstituencies = provincialRoot.querySelectorAll(".col-md-4");

  let constituencyIndex = +response[1] * 2 - 2;
  for (let i = 0; i < 2; i++) {
    const constituency = provincialConstituencies[constituencyIndex];
    let constituencyName = constituency.querySelector(".text-center");
    constituencyName = constituencyName.text.trim();

    reply += `\nप्रदेश सभा ${constituencyName.replace(" :", "")}\n`;

    const candidates = constituency.querySelectorAll(".nominee-name");
    const parties = constituency.querySelectorAll(".candidate-party-name");
    const votes = constituency.querySelectorAll(".vote-count");
    const flags = constituency.querySelectorAll(".fa-check");

    const noOfCandidates = candidates.length < 3 ? candidates.length : 3;
    for (let j = 0; j < noOfCandidates; j++) {
      const name = candidates[j].text.trim();
      const party = parties[j].rawText.trim();
      const vote = votes[j].text.trim() || "०";
      const flag = flags[j];

      reply += `• ${name} (${party}) - ${vote} ${flag ? "(विजयी 🥇)" : ""}\n`;
    }
    constituencyIndex++;
  }

  messengerTemplate.message.text = reply;

  sendResponseToMessenger();
}

function sendResponseToMessenger() {
  axios
    .post(url, messengerTemplate)
    .then((res) => {
      sendSenderAction(url, messengerTemplate.recipient.id, "typing_off");
    })
    .catch((e) => {
      console.log(e);
    });
}

module.exports = ndHandleMessengerRequest;
