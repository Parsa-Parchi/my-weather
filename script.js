
// Get the main HTML elements
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const message = document.getElementById("message");
const results = document.getElementById("results");
const weatherSection = document.getElementById("weather-section");

// Set the geocoding API URL
const SEARCH_API =
    "https://geocoding-api.open-meteo.com/v1/search";

// Track the application state
let busy = false;
let currentCity = null;

// Display a status or error message
function showMessage(text, type = "") {
    message.textContent = text;
    message.className = type;
}

// Enable or disable buttons during a request
function setBusy(value) {
    busy = value;
    searchBtn.disabled = value;

    searchBtn.textContent = value
        ? "در حال دریافت..."
        : "جستجو";

    const buttons = results.querySelectorAll("button");

    for (const button of buttons) {
        button.disabled = value;
    }
}

// Fetch JSON data and check the response status
async function fetchJSON(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Request failed");
    }

    return await response.json();
}

// Create a full city label
function getCityLabel(city) {
    return [
        city.name,
        city.admin1 || "استان نامشخص",
        city.country || "کشور نامشخص"
    ].join("، ");
}

// Handle the selected city
function selectCity(city) {
    currentCity = city;

    results.replaceChildren();

    showMessage(
        "شهر انتخاب‌شده: " + getCityLabel(city)
    );
}

// Display the available city search results
function renderResults(cities) {
    results.replaceChildren();

    const title = document.createElement("p");

    title.textContent =
        "شهر موردنظر خود را انتخاب کنید:";

    results.appendChild(title);

    for (const city of cities) {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = getCityLabel(city);
        button.disabled = busy;

        // Handle city selection
        button.addEventListener("click", () => {
            selectCity(city);
        });

        results.appendChild(button);
    }
}

// Search for cities using the geocoding API
async function searchCity(event) {
    event.preventDefault();

    if (busy) {
        return;
    }

    const name = cityInput.value.trim();

    results.replaceChildren();

    // Validate the search input
    if (!name) {
        showMessage(
            "لطفاً نام شهر را وارد کنید.",
            "error"
        );

        return;
    }

    weatherSection.hidden = true;

    setBusy(true);

    showMessage("در حال جستجوی شهر...");

    try {
        // Build the API request URL
        const url =
            `${SEARCH_API}?name=${encodeURIComponent(name)}` +
            "&count=5&language=fa";

        const data = await fetchJSON(url);

        // Handle an empty search result
        if (!Array.isArray(data.results) ||
            data.results.length === 0) {

            showMessage(
                "شهری با این نام پیدا نشد.",
                "error"
            );

            return;
        }

        // Select a single city or display multiple results
        if (data.results.length === 1) {
            selectCity(data.results[0]);
        } else {
            showMessage("");
            renderResults(data.results);
        }

    } catch (error) {
        showMessage(
            "دریافت اطلاعات ممکن نشد. اتصال اینترنت را بررسی کنید.",
            "error"
        );

        console.error(error);

    } finally {
        setBusy(false);
    }
}

// Handle search form submission
searchForm.addEventListener("submit", searchCity);
