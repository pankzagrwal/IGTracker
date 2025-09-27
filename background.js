// Background script for Instagram Tracker
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.create({ url: "dashboard.html" });
});

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === chrome.runtime.OnInstalledReason.INSTALL) {
    chrome.tabs.create({ url: "dashboard.html" });
  }
});

// Handle storage and cleanup
chrome.runtime.onStartup.addListener(() => {
  console.log("Instagram Tracker extension started");
});

chrome.runtime.onSuspend.addListener(() => {
  console.log("Instagram Tracker extension suspended");
});
