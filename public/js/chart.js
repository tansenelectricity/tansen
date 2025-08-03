const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const baseColor = "#7f7fff";
let graphData = [];
let monthWiseData = [];
let totalOutageThisMonth = 0;
let firstRun = true; // Variable to detect year change
let screenWidth = window.innerWidth;

window.onload = () => {
  const chart = document.querySelector("#chart");
  const datePicker = document.querySelector("#month-picker");
  const datePickerPop = document.querySelector(".date-picker");
  const yearPicker = document.querySelector("#year");
  const monthPicker = document.querySelector("#month");
  const increaseYearBtn = document.querySelector("#inc-year");
  const decreaseYearBtn = document.querySelector("#dec-year");
  const chartDateLabel = document.querySelector("#label");
  const setDateBtn = document.querySelector("#set-date");
  const chartFooter = document.querySelector("#total-outage");
  const currentMonthYear = document.querySelector("#currentMonthYear");
  let monthBtns;

  // Month-wise chart section elements selection
  const monthWiseChart = document.querySelector("#month-wise-chart");
  const yearSelector = document.querySelector("#year-selector");

  // Set limit of date selection to today
  let date = new Date();
  const thisYear = date.getFullYear();
  const thisMonth = date.getMonth();

  let currentMonth = thisMonth; // When page loads. After it will be changed.
  let currentYear = thisYear; // When page loads. After it will be changed.
  yearPicker.value = currentYear;
  chartDateLabel.innerText = monthNames[currentMonth] + " " + currentYear;
  const todayInString = JSON.stringify(date).substr(1, 10);

  datePicker.onclick = (e) => {
    datePickerPop.style.display = "block";
  };

  datePickerPop.addEventListener("mouseleave", (e) => {
    datePickerPop.style.display = "none";
    // drawData();
  });

  // Month-wise chart section functionality
  let monthWiseChartYear = date.getFullYear();
  yearSelector.value = monthWiseChartYear;
  async function updateMonthWiseChart() {
    monthWiseChart.innerHTML = loadingMonthWiseData();
    monthWiseData = await fetch(
      `/get-chart-data?from=${monthWiseChartYear}-01-01&to=${monthWiseChartYear}-12-31&groupBy=month`
    );
    monthWiseData = await monthWiseData.json();
    monthWiseData.sort((a, b) => a.month - b.month);
    const dataLength = monthWiseData.length;
    const reducedData = monthWiseData.reduce(
      (a, b) => ({ ...a, [b.month]: b.outage }),
      {}
    );
    let twelveMonthData = [];
    for (let i = 0; i < 12; i++) {
      twelveMonthData.push({
        month: i,
        outage: reducedData[i + 1] || [],
      });
    }

    firstRun
      ? drawData(convertData(twelveMonthData[currentMonth].outage))
      : null;

    let htmlToInject = "";
    for (let i = 0; i < 12; i++) {
      const totalOutage = twelveMonthData[i].outage.length
        ? twelveMonthData[i].outage.reduce(
            (a, b) =>
              a + (b.online ? new Date(b.online) - new Date(b.offline) : 0),
            0
          ) / 3600000
        : 0;
      htmlToInject += `<div title="${
        totalOutage == 0 || (monthWiseChartYear == thisYear && i > thisMonth)
          ? ""
          : "Click to view chart"
      }" class="cell-container">
                        <a href="#foot" class="cell ${
                          totalOutage == 0 ||
                          (monthWiseChartYear == thisYear && i > thisMonth)
                            ? "disabled"
                            : "enabled"
                        }" data-month=${i}>
                          <div>
                            <p class="month-name" data-month=${i}>
                              ${monthNames[i].substr(0, 3)}
                            </p>
                            <p class="outage-count" data-month=${i}>
                              ${twelveMonthData[i].outage.length} Times
                            </p>
                            <p class="total-outage" data-month=${i}>
                              ${getHourMinute(totalOutage)}
                            </p>
                          </div>
                        </a>
                      </div>`;
    }

    monthWiseChart.innerHTML = htmlToInject;

    let enabledMonths = document.querySelectorAll(".enabled");
    enabledMonths.forEach((item, i) => {
      item.addEventListener("click", (e) => {
        currentYear = monthWiseChartYear;
        currentMonth = e.target.dataset.month;
        drawData(convertData(monthWiseData[i].outage));
      });
    });
  }
  updateMonthWiseChart();
  yearSelector.addEventListener("change", (e) => {
    firstRun = false;
    monthWiseChartYear = e.target.value;
    updateMonthWiseChart();
  });

  // Generate options based on selected date
  function updateMonth() {
    let availableMonths = "";
    for (let i = 0; i < 12; i++) {
      availableMonths += `<button class="month${
        i == currentMonth ? " selected" : ""
      }" ${
        (currentYear == thisYear && i > thisMonth) ||
        (currentYear == 2020 && i < 9)
          ? "disabled"
          : ""
      } value=${i}>${monthNames[i].substr(0, 3)}</button>`;
    }
    monthPicker.innerHTML = availableMonths;
    updateDatePickerUI();

    monthBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        currentMonth = +e.target.value;
        updateDatePickerUI();
        updateMonth();
      });
    });
  }

  increaseYearBtn.addEventListener("click", (e) => updateYear("+"));
  decreaseYearBtn.addEventListener("click", (e) => updateYear("-"));
  yearPicker.addEventListener("change", (e) => updateYear(e.target.value));

  function updateYear(arg) {
    if (arg == "+") {
      if (currentYear != thisYear) currentYear = +currentYear + 1;
      if (currentYear == thisYear && currentMonth > thisMonth)
        currentMonth = thisMonth;
    } else if (arg == "-") {
      if (currentYear != 2020) currentYear = +currentYear - 1;
      if (currentYear == 2020 && currentMonth < 9) currentMonth = 9;
    } else if (arg) {
      if (arg > thisYear) {
        currentYear = thisYear;
        currentMonth = thisMonth;
      } else if (arg < 2020) {
        currentYear = 2020;
        currentMonth = 9;
      } else currentYear = arg;
    }
    updateDatePickerUI();
    updateMonth();
  }

  function updateDatePickerUI() {
    yearPicker.value = currentYear;
    monthPicker.value = currentMonth;
    monthBtns = document.querySelectorAll(".month");
  }

  updateYear();

  // Fetch new data on click of OK btn from date picker
  setDateBtn.addEventListener("click", (e) => drawData());

  // Initially load current month data
  // drawData();
  chart.innerHTML = loadingData(); // loadingData() function is defined in script.js file.

  async function drawData(data) {
    totalOutageThisMonth = 0;
    currentMonthYear.innerText = monthNames[currentMonth] + " " + currentYear;
    chartDateLabel.innerText = monthNames[currentMonth] + " " + currentYear;
    chartFooter.innerText = "Loading...";
    chart.innerHTML = loadingData(); // loadingData() function is defined in script.js file.

    let month =
      currentMonth < 10 ? "0" + (+currentMonth + 1) : +currentMonth + 1;

    if (!data) {
      const from = currentYear + "-" + month + "-" + "01";
      const to =
        currentYear +
        "-" +
        month +
        "-" +
        getTotalDaysOfMonth(currentYear + "-" + month + "-" + "01") +
        "T23:59:59";

      try {
        const res = await fetch(`/get-chart-data?from=${from}&to=${to}`);
        let json = await res.json();
        data = json;
      } catch {
        (e) => (chartFooter.innerText = "Something went wrong!");
      }
    }

    const dataLength = data.length;
    if (!dataLength) {
      chart.innerHTML = noData(""); // noData() function is defined in script.js file.
    } else {
      graphData = [];
      // Sort data by month day increasing in case are not in order
      data.sort((a, b) => a.day - b.day);

      const daysInMonth = getTotalDaysOfMonth(
        currentYear + "-" + month + "-" + "01"
      );

      for (let i = 1; i <= daysInMonth; i++) {
        let outage = 0;
        if (data[0] && i == data[0].day) {
          outage = data[0].outage.reduce(
            (a, b) =>
              a +
              (b.online ? new Date(b.online) - new Date(b.offline) : 0) /
                3600000,
            0
          );
          data.shift();
        }
        totalOutageThisMonth += outage;
        const tempData = {
          day: i,
          outage,
        };
        graphData.push(tempData);
      }

      // Render chart on screen
      renderChart(chart, graphData, currentMonth);

      // Insert total outage to graph footer
      chartFooter.innerText = getHourMinute(totalOutageThisMonth);
    }
  }
  window.onresize = () => {
    screenWidth = window.innerWidth;
    renderChart(chart, graphData, currentMonth);
  };
};

function renderChart(chart, graphData, currentMonth) {
  // Draw the chart based on screen width
  if (screenWidth <= 640) renderHorizontalChart(chart, graphData, currentMonth);
  else renderVerticalChart(chart, graphData, currentMonth);
}

function renderVerticalChart(chartContainer, data, currentMonth) {
  let days = data.map((item) => item.day);
  const w = chartContainer.clientWidth;
  const h = chartContainer.clientHeight;
  const paddingLR = 56;
  const paddingTB = 36;

  const xScale = d3
    .scaleBand()
    .domain(days)
    .range([paddingLR, w - 4])
    .padding(0.05);

  const maxOutage = d3.max(data, (d) => d.outage);
  const yScale = d3
    .scaleLinear()
    .domain([
      0,
      // maxOutage < 6 ? 6 : maxOutage < 12 ? 12 : maxOutage < 18 ? 18 : 24,
      maxOutage <= 24 ? maxOutage + 1 : 24,
    ])
    .range([h - paddingTB, 8])
    .nice();

  chartContainer.innerHTML = "";
  const tooltip = d3
    .select("#chart")
    .append("div")
    .attr("id", "tooltip")
    .style("opacity", 1);

  const svg = d3
    .select("#chart")
    .append("svg")
    .attr("width", w)
    .attr("height", h);

  const bars = svg
    .selectAll("rect")
    .data(data)
    .enter()
    .append("rect")
    .attr("class", "bar")
    .attr("data-date", (d) => d.day)
    .attr("data-gdp", (d) => d.outage)
    .attr("x", (d, i) => xScale(days[i]))
    .attr("y", h - paddingTB)
    .attr("width", xScale.bandwidth()) // barWidth
    .attr("fill", baseColor)
    .on("mouseover", (e, d) => {
      tooltip
        .transition()
        .duration(100)
        .style("opacity", 1)
        .style("display", "block");
      tooltip
        .html(
          getMonthName(currentMonth) +
            " " +
            d.day +
            "<hr>" +
            getHourMinute(d.outage)
        )
        .attr("data-date", d.day)
        .style("left", () => {
          const xPosition = xScale(d.day);
          const rightSpace = w - xPosition;
          return rightSpace > 100
            ? xPosition + "px"
            : xPosition + xScale.bandwidth() + "px";
        })
        .style("top", yScale(d.outage) - paddingTB - 22 + "px")
        .attr("class", () => {
          const xPosition = xScale(d.day);
          const rightSpace = w - xPosition;
          return rightSpace > 100
            ? xPosition + " left-aligned"
            : " right-aligned";
        });
    })
    .on("mouseout", () => {
      tooltip
        .transition()
        .duration(200)
        .style("display", "none")
        .style("opacity", 0);
    });

  // Animation to the bars
  bars
    .transition()
    .attr("y", (d) => yScale(d.outage))
    .attr("height", (d) => h - yScale(d.outage) - paddingTB)
    .duration(500)
    .delay((d, i) => i * 5);

  // x-axis label
  svg
    .append("text")
    .attr("id", "xLabel")
    .attr("transform", "rotate(0)")
    .attr("font-size", "0.65rem")
    .attr("text-anchor", "middle")
    .attr("x", w / 2 + paddingLR / 2)
    .attr("y", h - 6)
    .text("← Month day →");

  // y-axis label
  svg
    .append("text")
    .attr("id", "yLabel")
    .attr("transform", "rotate(-90)")
    .attr("font-size", "0.65rem")
    .attr("text-anchor", "middle")
    .attr("x", -((h - paddingTB) / 2))
    .attr("y", 10)
    .text("← Outage (HH:MM) →");

  const xAxis = d3.axisBottom(xScale);
  svg
    .append("g")
    .attr("id", "x-axis")
    .attr("transform", "translate(0," + (h - paddingTB) + ")")
    .call(xAxis);

  const yAxis = d3.axisLeft(yScale).tickFormat((d) => formatTickLabelY(d));
  svg
    .append("g")
    .attr("id", "y-axis")
    .attr("transform", "translate(" + paddingLR + ", 0)")
    .call(yAxis);
}

function renderHorizontalChart(chartContainer, data, currentMonth) {
  let days = data.map((item) => item.day);
  const w = chartContainer.clientWidth;
  const h = chartContainer.clientHeight;
  const paddingLR = 36;
  const paddingTB = 52;

  const maxOutage = d3.max(data, (d) => d.outage);
  const xScale = d3
    .scaleLinear()
    .domain([
      0,
      // maxOutage < 6 ? 6 : maxOutage < 12 ? 12 : maxOutage < 18 ? 18 : 24,
      maxOutage + 1,
    ])
    .range([paddingLR, w - 14])
    .nice();

  const yScale = d3
    .scaleBand()
    .domain(days)
    .range([h - paddingTB, 8])
    .padding(0.05);

  chartContainer.innerHTML = "";
  const tooltip = d3
    .select("#chart")
    .append("div")
    .attr("id", "tooltip")
    .style("opacity", 1);

  const svg = d3
    .select("#chart")
    .append("svg")
    .attr("width", w)
    .attr("height", h);

  const bars = svg
    .selectAll("rect")
    .data(data)
    .enter()
    .append("rect")
    .attr("class", "bar")
    .attr("data-date", (d) => d.day)
    .attr("data-gdp", (d) => d.outage)
    .attr("x", paddingLR)
    .attr("y", (d) => yScale(d.day))
    .attr("height", yScale.bandwidth())
    .attr("fill", baseColor)
    .on("mouseover", (e, d) => {
      tooltip
        .transition()
        .duration(100)
        .style("opacity", 1)
        .style("display", "block");
      tooltip
        .html(
          getMonthName(currentMonth) +
            " " +
            d.day +
            "<hr>" +
            getHourMinute(d.outage)
        )
        .attr("data-date", d.day)
        .style("left", xScale(d.outage) + "px")
        .style("bottom", () => h - yScale(d.day) + "px")
        .attr("class", () => {
          const xPosition = xScale(d.outage);
          const rightSpace = w - xPosition;
          return rightSpace > 100
            ? xPosition + " left-aligned"
            : " right-aligned";
        });
    })
    .on("mouseout", () => {
      tooltip
        .transition()
        .duration(200)
        .style("display", "none")
        .style("opacity", 0);
    });

  // Animation to the bars
  bars
    .transition()
    // .attr("x", (d) => paddingLR + xScale(d.outage))
    .attr("width", (d) => xScale(d.outage) - paddingLR)
    .duration(500)
    .delay((d, i) => i * 5);

  // x-axis label
  svg
    .append("text")
    .attr("id", "xLabel")
    .attr("transform", "rotate(0)")
    .attr("font-size", "0.65rem")
    .attr("text-anchor", "middle")
    .attr("x", w / 2 + paddingLR / 2)
    .attr("y", h - 6)
    .text("← Outage (HH:MM) →");

  // y-axis label
  svg
    .append("text")
    .attr("id", "yLabel")
    .attr("transform", "rotate(-90)")
    .attr("font-size", "0.65rem")
    .attr("text-anchor", "middle")
    .attr("x", -((h - paddingTB) / 2))
    .attr("y", 10)
    .text("← Month day →");

  const xAxis = d3.axisBottom(xScale).tickFormat((d) => formatTickLabelY(d));
  svg
    .append("g")
    .attr("id", "x-axis")
    .attr("transform", "translate(0," + (h - paddingTB) + ")")
    .call(xAxis)
    .selectAll("text")
    .style("text-anchor", "end")
    .attr("dx", "-.8em")
    .attr("dy", ".15em")
    .attr("transform", "rotate(-45)");

  const yAxis = d3.axisLeft(yScale);
  svg
    .append("g")
    .attr("id", "y-axis")
    .attr("transform", "translate(" + paddingLR + ", 0)")
    .call(yAxis);
}

function convertData(incomingData) {
  let data = [];
  incomingData.forEach((item) => {
    const onlineDay = item.online
      ? +item.online.substr(8, 2)
      : +item.offline.substr(8, 2) + 1;
    const offlineDay = item.offline
      ? +item.offline.substr(8, 2)
      : +item.online.substr(8, 2) + 1;

    if (onlineDay != offlineDay) {
      let offline = new Date(item.online.substr(0, 10));
      offline.setHours(5, 45, 0, 0);

      let online = new Date(item.offline.substr(0, 10));
      online.setHours(28, 104, 59, 999);

      data.push({ offline: item.offline, online: online.toISOString() });
      data.push({ offline: offline.toISOString(), online: item.online });
    } else data.push(item);
  });

  // Group data by month day
  data = data.reduce(function (obj, current) {
    const key = +current.online.substr(8, 2);
    (obj[key] = obj[key] || []).push(current);
    return obj;
  }, {});

  // Shape data to {day: 1, outage: [{}, {}]} format
  const keys = Object.keys(data);
  let tempData = [];
  keys.forEach((key) => {
    tempData.push({ day: +key, outage: data[key] });
  });

  return tempData;
}

function getTotalDaysOfMonth(arg) {
  const date = new Date(arg);
  const year = date.getFullYear();
  const month = date.getMonth();

  const daysInNonLeapYear = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const daysInLeapYear = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  if (year % 4 == 0) {
    return daysInLeapYear[month];
  } else {
    return daysInNonLeapYear[month];
  }
}

function formatTickLabelY(value) {
  if (value == 0) return "0";
  let minutes = value * 60;
  let hours = Math.trunc(minutes / 60);
  minutes %= 60;

  return `${hours === 0 ? "00" : hours < 10 ? "0" + hours : hours}:${
    minutes === 0 ? "00" : minutes < 10 ? "0" + minutes : minutes
  }`;
}

function getHourMinute(hours) {
  const HH = Math.floor(hours);
  hours = hours - HH;
  const MM = Math.floor(hours * 60);
  hours = hours * 60 - MM;
  const SS = Math.floor(hours * 60);

  if (HH != 0) {
    return HH + " Hr " + MM + " Min";
  } else if (MM != 0) {
    return MM + " Min " + SS + " Sec";
  } else {
    return SS + " Sec";
  }
}

function getMonthName(index) {
  return monthNames[index];
}

const loadingMonthWiseData = () => {
  let months = "";
  for (let i = 0; i < 12; i++) {
    months += `<div class="cell-container skeleton">
                <a class="cell">
                  <div>
                    <p class="month-name">${monthNames[i].substr(0, 3)}</p>
                    <p class="outage-count">Loading</p>
                    <p class="total-outage">...</p>
                  </div>
                </a>
              </div>`;
  }
  return months;
};
