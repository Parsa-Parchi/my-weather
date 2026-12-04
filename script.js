
// Get the main HTML elements
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const message = document.getElementById("message");
const results = document.getElementById("results");
const weatherSection = document.getElementById("weather-section");
const unitButton = document.getElementById("unit-btn");
const CACHE_DURATION = 30 * 60 * 1000;

// Set the geocoding API URL
const SEARCH_API =
    "https://geocoding-api.open-meteo.com/v1/search";

// Track the application state
let busy = false;
let currentCity = null;


// Set the weather forecast API URL
const WEATHER_API =
    "https://api.open-meteo.com/v1/forecast";

// Store the current weather data
let currentWeather = null;


let useFahrenheit = false;

// Map WMO weather codes to Persian descriptions and icons
const weatherCodes = [
    { codes: [0], text: "صاف", icon: "☀️" },
    { codes: [1, 2], text: "کمی ابری", icon: "🌤️" },
    { codes: [3], text: "ابری", icon: "☁️" },
    { codes: [45, 48], text: "مه", icon: "🌫️" },
    { codes: [51, 53, 55, 56, 57], text: "نم‌نم باران", icon: "🌦️" },
    { codes: [61, 63, 65, 66, 67], text: "باران", icon: "🌧️" },
    { codes: [71, 73, 75, 77], text: "برف", icon: "❄️" },
    { codes: [80, 81, 82], text: "رگبار باران", icon: "🌧️" },
    { codes: [85, 86], text: "رگبار برف", icon: "🌨️" },
    { codes: [95, 96, 99], text: "رعد و برق", icon: "⛈️" }
];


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


// Create a unique cache key for each city
function getWeatherCacheKey(city) {
    return `weather-${city.id ?? `${city.latitude}-${city.longitude}`}`;
}

// Read cached weather data
function readWeatherCache(city) {
    try {
        const saved = localStorage.getItem(
            getWeatherCacheKey(city)
        );

        if (!saved) {
            return null;
        }

        const cached = JSON.parse(saved);

        if (!cached.data || !Number.isFinite(cached.timestamp)) {
            return null;
        }

        return cached;

    } catch (error) {
        console.warn("Cache read failed:", error);
        return null;
    }
}

// Save weather data in localStorage
function saveWeatherCache(city, data) {
    try {
        localStorage.setItem(
            getWeatherCacheKey(city),
            JSON.stringify({
                timestamp: Date.now(),
                data: data
            })
        );

    } catch (error) {
        console.warn("Cache save failed:", error);
    }
}

// Create a full city label
function getCityLabel(city) {
    return [
        city.name,
        city.admin1 || "استان نامشخص",
        city.country || "کشور نامشخص"
    ].join("، ");
}


// Handle city selection and load its weather
async function selectCity(city) {
    results.replaceChildren();

    weatherSection.hidden = true;
    currentWeather = null;

    setBusy(true);

    showMessage("در حال دریافت وضعیت هوا...");

    try {
        await loadWeather(city);

        

    } catch (error) {
        showMessage(
            "دریافت وضعیت هوا امکان‌پذیر نیست.",
            "error"
        );

        console.error(error);

    } finally {
        setBusy(false);
    }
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
            await selectCity(data.results[0]);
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




// Find the description and icon for a weather code
function getWeatherInfo(code) {
    for (const item of weatherCodes) {
        if (item.codes.includes(code)) {
            return item;
        }
    }

    return {
        text: "نامشخص",
        icon: "❓"
    };
}

// Format numbers using Persian digits
function formatNumber(value) {
    if (!Number.isFinite(value)) {
        return "نامشخص";
    }

    return value.toLocaleString("fa-IR", {
        maximumFractionDigits: 1
    });
}

// Format temperatures in Celsius or Fahrenheit
function formatTemperature(value) {
    if (!Number.isFinite(value)) {
        return "نامشخص";
    }

    const temperature = useFahrenheit
        ? (value * 9 / 5) + 32
        : value;

    const unit = useFahrenheit ? "°F" : "°C";

    return formatNumber(temperature) + " " + unit;
}

// Build the weather API request URL
function createWeatherURL(city) {
    const params = new URLSearchParams({
        latitude: city.latitude,
        longitude: city.longitude,

        current:
            "temperature_2m,apparent_temperature," +
            "relative_humidity_2m,wind_speed_10m," +
            "weather_code,is_day",

        daily:
            "weather_code,temperature_2m_max," +
            "temperature_2m_min," +
            "precipitation_probability_max",

        timezone: "auto",
        forecast_days: "7"
    });

    return `${WEATHER_API}?${params.toString()}`;
}

// Fetch weather data with localStorage caching
async function loadWeather(city) {

    const cached = readWeatherCache(city);

    const age = cached
        ? Date.now() - cached.timestamp
        : Infinity;

    // Use cached data if it is less than 30 minutes old
    if (cached && age < CACHE_DURATION) {

        currentCity = city;
        currentWeather = cached.data;

        renderWeather();
        weatherSection.hidden = false;

        const minutesLeft = Math.ceil(
            (CACHE_DURATION - age) / 60000
        );

        showMessage(
            `اطلاعات از حافظه موقت بارگذاری شد؛ ${formatNumber(minutesLeft)} دقیقه تا انقضا باقی مانده است.`,
            "warning"
        );

        return;
    }

    try {

        // Request fresh weather data
        const data = await fetchJSON(
            createWeatherURL(city)
        );

        saveWeatherCache(city, data);

        currentCity = city;
        currentWeather = data;

        renderWeather();
        weatherSection.hidden = false;

        showMessage("");

    } catch (error) {

        // Use old cached data if the request fails
        if (cached) {

            currentCity = city;
            currentWeather = cached.data;

            renderWeather();
            weatherSection.hidden = false;

            showMessage(
                "اتصال برقرار نشد؛ داده قدیمی نمایش داده می‌شود.",
                "warning"
            );

            return;
        }

        throw error;
    }
}

// Display the current weather information
function renderWeather() {
    if (!currentWeather || !currentCity) {
        return;
    }

    const current = currentWeather.current;

    const info = getWeatherInfo(current.weather_code);

    document.getElementById("city-name").textContent =
        currentCity.name + "، " +
        (currentCity.country || "کشور نامشخص");

    document.getElementById("temperature").textContent =
        formatTemperature(current.temperature_2m);

    document.getElementById("feels-like").textContent =
        "دمای احساسی: " +
        formatTemperature(current.apparent_temperature);

    document.getElementById("humidity").textContent =
        "رطوبت: " +
        formatNumber(current.relative_humidity_2m) + "٪";

    document.getElementById("wind-speed").textContent =
        "سرعت باد: " +
        formatNumber(current.wind_speed_10m) + " km/h";

    document.getElementById("weather-description").textContent =
        info.text;

    // Use a moon icon for clear weather at night
    document.getElementById("weather-icon").textContent =
        current.is_day === 0 && current.weather_code === 0
            ? "🌙"
            : info.icon;

    // Switch between daytime and nighttime CSS styles
    const currentCard =
        document.getElementById("current-card");

    currentCard.classList.toggle(
        "night",
        current.is_day === 0
    );

    // Display the seven-day forecast
    renderForecast(currentWeather.daily);
}





// Create a text element with an optional CSS class
function createElement(tag, text, className = "") {
    const element = document.createElement(tag);

    element.textContent = text;
    element.className = className;

    return element;
}

// Display the seven-day weather forecast
function renderForecast(daily) {
    const forecast = document.getElementById("forecast");

    forecast.replaceChildren();

    // Create one card for each forecast day
    for (let i = 0; i < daily.time.length; i++) {

        const card = document.createElement("article");
        card.className = "forecast-card";

        // Display Persian weekday names
        const dayName = i === 0
            ? "امروز"
            : new Date(
                daily.time[i] + "T12:00:00"
            ).toLocaleDateString("fa-IR", {
                weekday: "long"
            });

        // Get the weather description and icon
        const info = getWeatherInfo(daily.weather_code[i]);

        // Add the weekday name
        card.appendChild(
            createElement("h3", dayName)
        );

        // Add the weather icon
        card.appendChild(
            createElement(
                "div",
                info.icon,
                "forecast-icon"
            )
        );

        // Add the weather description
        card.appendChild(
            createElement("p", info.text)
        );

        // Display the maximum temperature
        card.appendChild(
            createElement(
                "p",
                "بیشینه: " +
                formatTemperature(daily.temperature_2m_max[i]),
                "max-temp"
            )
        );

        // Display the minimum temperature
        card.appendChild(
            createElement(
                "p",
                "کمینه: " +
                formatTemperature(daily.temperature_2m_min[i]),
                "min-temp"
            )
        );

        // Display precipitation probability
        card.appendChild(
            createElement(
                "p",
                "احتمال بارش: " +
                formatNumber(
                    daily.precipitation_probability_max[i]
                ) + "٪",
                "rain-chance"
            )
        );

        forecast.appendChild(card);
    }
}



// Handle search form submission
searchForm.addEventListener("submit", searchCity);

// Handle temperature unit changes
unitButton.addEventListener("click", () => {
    if (!currentWeather) {
        return;
    }

    useFahrenheit = !useFahrenheit;

    unitButton.textContent = useFahrenheit
        ? "نمایش به سلسیوس"
        : "نمایش به فارنهایت";

    renderWeather();
});
