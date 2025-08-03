const socket = io(); // Incluede on index.html page

const TIME_ZONE_OFFSET = 20700000;
const log = document.querySelector("#log");
const currentStatus = document.querySelector("#current-status");
// const refresh = document.querySelector("#refresh");
const loading_bar = document.querySelector("#loading-bar");
const datePicker = document.querySelector("#datePicker");
const datePlaceholder = document.querySelector("#datePlaceholder");
const nepaliLang = document.querySelector("#nepali");
const englishLang = document.querySelector("#english");
const langToggler = document.querySelector("#language");
const yearSelector = document.querySelector("#year-selector"); // Month-wise outage

// Listen to the socket event
socket.on("statusChanged", ({ status }) => {
  currentStatus.innerText = status.toUpperCase(); // currentStatus is on app.js file
  fetchData();
});

let langChanged = false;
langToggler.addEventListener("click", (e) => {
  langChanged = !langChanged;
  if (langChanged) {
    englishLang.style.display = "none";
    nepaliLang.style.display = "block";
  } else {
    englishLang.style.display = "block";
    nepaliLang.style.display = "none";
  }

  langToggler.innerText = !langChanged ? "ने" : "EN";
});

// Set limit of date selection to today
datePicker.max = JSON.stringify(new Date()).substr(1, 10);

let today = new Date();
let date = today.toString().substr(4, 11);

// Inject years to month-wise chart year selector
let options = '';
const thisYear = today.getFullYear();
for(let i = 2020; i <= thisYear; i++){
  options += `<option value="${i}">${i}</option>`
};
yearSelector.innerHTML = options;

datePlaceholder.innerText = date;

// When date is changed
datePicker.addEventListener("change", (e) => {
  date = new Date(e.target.value).toString().substr(4, 11);
  datePlaceholder.innerText = date;
  fetchData(date);
});

// Fetch data when page loads
fetchData();
getCurrentStatus();

async function fetchData() {
  // selected date ko tomrrow variable definition.
  let tomorrow = new Date(new Date(date).getTime() + 86399000);
  // tomorrow = new Date(tomorrow.getTime() + 86400000);

  // log.innerText = "Loading...";
  log.innerHTML = renderLoadingBars();
  loading_bar.style.display = "block";

  try {
    const res = await fetch(`/status?from=${date}`);
    const json = await res.json();

    let data = pairData(json);
    let dataLength = data.length;

    if (!dataLength) {
      log.innerHTML = noData(date);
      return (loading_bar.style.display = "none");
    }

    data.forEach((item) => {
      if (item.online) {
        const onlineDate = new Date(
          new Date(item.online).getTime() - TIME_ZONE_OFFSET
        ); // Subtract time zone offset 20700000
        item.online = onlineDate;
      }
      if (item.offline) {
        const offlineDate = new Date(
          new Date(item.offline).getTime() - TIME_ZONE_OFFSET
        );
        item.offline = offlineDate;
      }
      // else item.offline = new Date(date);
    });

    let table = `<table><thead><tr><th>Offline Since</th><th>Offline Till</th><th>Outage (h:m)</th></tr></thead><tbody>`;
    let totalOutage = 0;

    data.forEach((item, i) => {
      if (i === 0 && !item.offline) {
        return;
      }

      if (i == dataLength - 1 && !item.online) {
        if (
          item.offline.toString().substr(0, 15) !=
          today.toString().substr(0, 15)
        ) {
          item.online = tomorrow; // new Date(
          // new Date(new Date().toString().substr(4, 11)).getTime() - 1000);
        }
      }

      let online = item.online ? item.online : new Date();
      let outage = (online - item.offline) / 1000;
      totalOutage += outage;
      outage = formatTime(outage);

      table += `<tr><td>${
        i === 0 && item.offline.toString().substr(16, 8) == "00:00:00"
          ? "Previous Day"
          : item.offline.toLocaleString("en-US", {
              timeZone: "Asia/Kathmandu",
              timeStyle: "short",
            })
      }</td><td>${
        !item.online
          ? "Till Now"
          : item.online.toString().substr(16, 8) == "23:59:59"
          ? "Next Day"
          : item.online.toLocaleString("en-US", {
              timeZone: "Asia/Kathmandu",
              timeStyle: "short",
            })
      }</td><td>${outage}</td></tr>`;
    });
    table += `<tr><td>Total outage</td><td></td><td>${formatTime(
      totalOutage
    )}</td></tr></tbody></table><p style="text-align: right; font-size: 10px; color: #909090; margin: 2px 8px 0 0;">As on: ${new Date().toLocaleString(
      "en-US",
      { timeZone: "Asia/Kathmandu", dateStyle: "medium", timeStyle: "short" }
    )}</p>`;

    loading_bar.style.display = "none";
    return (log.innerHTML = table);
  } catch {
    (e) => {
      log.innerHTML = e;
      return (loading_bar.style.display = "none");
    };
  }
}

function getCurrentStatus() {
  loading_bar.style.display = "block";
  currentStatus.innerText = "Loading...";
  fetch("/get-current-status")
    .then((res) => res.json())
    .then((status) => {
      currentStatus.innerText = status ? "ONLINE" : "OFFLINE";
      return (loading_bar.style.display = "none");
    })
    .catch((e) => {
      currentStatus.innerText = "Unknown";
      return (loading_bar.style.display = "none");
    });
}

function pairData(json) {
  let pairedData = [];
  let dataLength = json.length;
  let tempData = {};
  let lastStatus;
  for (let i = 0; i < dataLength; i++) {
    let { status: currentStatus, at: currentDate } = json[i];

    // If first status is online then it means electricity was previously out.
    if (i == 0 && currentStatus == "online") {
      const offlineDate = currentDate.substr(0, 10);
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

    // If last status is online then it means electricity is still out.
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

    outage = `${hours === 0 ? "00" : hours < 10 ? "0" + hours : hours}:${
      min === 0 ? "00" : min < 10 ? "0" + min : min
    }`;
  }
  return outage;
}

const noData = (date) => {
  return `<div id="no-data">
            <div>
              <image src="https://cdn.glitch.com/10a03bf3-9478-4eed-adf6-4ea54f83bd30%2Fempty.png?v=1598505013842" />
            </div>
            <div>
              No outage record found on <strong>${date}</strong>
            </div>
          </div>`;
};

const loadingData = () => {
  return `<div class="loading-data skeleton">
              <p class="text-center flex-1">
                <strong>Loading...</strong>
              </p>
          </div>`;
};

function renderLoadingBars (count = 6) {
  let bars = '<div class="skeleton h-2 my-4 bg-gray"></div>';
  for(let i=1; i<count; i++){
    bars += '<div class="skeleton h-2 my-4 bg-gray"></div>'
  }
  return bars;
}
