// Main Dashboard Application
class DashboardApp {
  constructor() {
    this.api = new InstagramAPI();
    this.storage = new StorageManager();
    this.ui = new UIComponents();
    this.currentUserId = null;
    this.currentData = null;
    this.currentCategory = "notFollowingBack";
    this.currentPage = 1;
    this.usersPerPage = 50;
    this.filteredUsers = [];
    this.searchQuery = "";
    this.sortBy = "username";
    this.chart = null;
    this.refreshInterval = null;
  }

  // Initialize the application
  async init() {
    try {
      this.showLoadingScreen("Initializing...");

      // Apply saved theme
      const theme = this.ui.getSavedTheme();
      this.ui.applyTheme(theme);

      // Check if user is logged in
      const isLoggedIn = await this.api.isLoggedIn();

      if (!isLoggedIn) {
        this.showLoginPrompt();
        return;
      }

      // Get user ID
      this.currentUserId = await this.api.getUserId();
      if (!this.currentUserId) {
        this.showLoginPrompt();
        return;
      }

      // Load existing data or fetch new data
      await this.loadData();

      // Initialize event listeners
      this.initEventListeners();

      // Show dashboard
      this.showDashboard();

      // Setup auto refresh
      this.setupAutoRefresh();
    } catch (error) {
      console.error("Error initializing app:", error);
      this.ui.showToast("Failed to initialize application", "error");
      this.showLoginPrompt();
    }
  }

  // Show loading screen
  showLoadingScreen(status = "Loading...") {
    const loadingScreen = document.getElementById("loadingScreen");
    const loadingStatus = document.getElementById("loadingStatus");
    const progressFill = document.getElementById("progressFill");

    loadingScreen.classList.remove("hidden");
    loadingStatus.textContent = status;

    // Animate progress bar
    let progress = 0;
    const progressInterval = setInterval(() => {
      progress += Math.random() * 15;
      if (progress > 90) progress = 90;
      progressFill.style.width = progress + "%";
    }, 200);

    return () => {
      clearInterval(progressInterval);
      progressFill.style.width = "100%";
      setTimeout(() => {
        loadingScreen.classList.add("hidden");
      }, 500);
    };
  }

  // Show login prompt
  showLoginPrompt() {
    document.getElementById("loadingScreen").classList.add("hidden");
    document.getElementById("dashboard").classList.add("hidden");
    document.getElementById("loginPrompt").classList.remove("hidden");
  }

  // Show dashboard
  showDashboard() {
    document.getElementById("loadingScreen").classList.add("hidden");
    document.getElementById("loginPrompt").classList.add("hidden");
    document.getElementById("dashboard").classList.remove("hidden");
  }

  // Load data (from storage or API)
  async loadData() {
    try {
      // Try to load from storage first
      this.currentData = await this.storage.getUserData(this.currentUserId);

      if (this.currentData) {
        this.updateUI();
        // Check if data is older than 1 hour, if so refresh
        const lastUpdate = new Date(this.currentData.timeStamp);
        const hourAgo = new Date(Date.now() - 60 * 60 * 1000);

        if (lastUpdate < hourAgo) {
          this.refreshData(true); // Background refresh
        }
      } else {
        // No existing data, fetch fresh data
        await this.refreshData();
      }
    } catch (error) {
      console.error("Error loading data:", error);
      throw error;
    }
  }

  // Refresh data from Instagram API
  async refreshData(background = false) {
    try {
      let hideLoading;
      if (!background) {
        hideLoading = this.showLoadingScreen("Fetching Instagram data...");
      }

      // Update loading status progressively
      const updateStatus = (status) => {
        if (!background) {
          document.getElementById("loadingStatus").textContent = status;
        }
      };

      updateStatus("Getting user info...");
      await new Promise((resolve) => setTimeout(resolve, 500));

      updateStatus("Analyzing followers...");
      await new Promise((resolve) => setTimeout(resolve, 500));

      updateStatus("Processing data...");
      this.currentData = await this.api.processFollowersData(
        this.currentUserId
      );

      if (this.currentData.error === "overlimit") {
        this.showOverlimitScreen(this.currentData.count);
        return;
      }

      updateStatus("Updating interface...");
      this.updateUI();

      if (!background) {
        hideLoading();
      }

      this.ui.showToast("Data refreshed successfully!", "success");
    } catch (error) {
      console.error("Error refreshing data:", error);

      if (
        error.message.includes("not logged in") ||
        error.message.includes("CSRF")
      ) {
        this.showLoginPrompt();
      } else {
        this.ui.showToast("Failed to refresh data: " + error.message, "error");
      }

      if (!background) {
        this.showDashboard();
      }
    }
  }

  // Show overlimit screen
  showOverlimitScreen(count) {
    const dashboard = document.getElementById("dashboard");
    dashboard.innerHTML = `
        <div class="overlimit-screen">
          <div class="overlimit-container">
            <div class="overlimit-icon">🚫</div>
            <h2>Too Many Followers</h2>
            <p>Your account has ${this.ui.formatNumber(
              count
            )} total followers and following combined.</p>
            <p>This tool is optimized for accounts with fewer than 10,000 total followers and following.</p>
            <div class="overlimit-actions">
              <button id="goBackBtn" class="btn btn-secondary">Go Back</button>
              <a href="https://www.instagram.com" target="_blank" class="btn btn-primary">Go to Instagram</a>
            </div>
          </div>
        </div>
      `;

    document.getElementById("goBackBtn").addEventListener("click", () => {
      this.showLoginPrompt();
    });
  }

  // Update UI with current data
  updateUI() {
    if (!this.currentData || !this.currentData.userInfo) return;

    const userInfo = this.currentData.userInfo;

    // Update profile section
    document.getElementById("userAvatar").src = userInfo.profile_pic_url || "";
    document.getElementById("userFullName").textContent =
      userInfo.full_name || userInfo.username;
    document.getElementById(
      "userUsername"
    ).textContent = `@${userInfo.username}`;

    // Update stats with animation
    this.ui.animateNumber(
      document.getElementById("followersCount"),
      userInfo.follower_count || this.currentData.followers?.length || 0
    );
    this.ui.animateNumber(
      document.getElementById("followingCount"),
      userInfo.following_count || this.currentData.followings?.length || 0
    );
    this.ui.animateNumber(
      document.getElementById("postsCount"),
      userInfo.media_count || 0
    );

    // Update last sync time
    document.getElementById("lastSyncTime").textContent =
      this.ui.formatRelativeTime(this.currentData.timeStamp);

    // Update analytics cards
    this.updateAnalyticsCards();

    // Update chart
    this.updateChart();

    // Update user list
    this.updateUserList();
  }

  // Update analytics cards
  updateAnalyticsCards() {
    const data = this.currentData;

    const cardData = [
      {
        id: "notFollowingBackCount",
        count: data.notFollowingMeBack?.length || 0,
        category: "notFollowingBack",
      },
      {
        id: "iAmNotFollowingBackCount",
        count: data.iAmNotFollowingBack?.length || 0,
        category: "iAmNotFollowingBack",
      },
      {
        id: "mutualFollowersCount",
        count: data.mutualFollowers?.length || 0,
        category: "mutualFollowers",
      },
      {
        id: "lostFollowersCount",
        count: data.lostFollowers?.length || 0,
        category: "lostFollowers",
      },
      {
        id: "newFollowersCount",
        count: data.newFollowers?.length || 0,
        category: "newFollowers",
      },
      {
        id: "allFollowersCount",
        count: data.followers?.length || 0,
        category: "followers",
      },
      {
        id: "allFollowingCount",
        count: data.followings?.length || 0,
        category: "followings",
      },
    ];

    cardData.forEach((item) => {
      const element = document.getElementById(item.id);
      if (element) {
        this.ui.animateNumber(element, item.count);
      }

      // Update card click handlers
      const card = document.querySelector(`[data-category="${item.category}"]`);
      if (card) {
        card.addEventListener("click", () => {
          this.selectCategory(item.category);
        });
      }
    });

    // Set initial active category
    this.selectCategory(this.currentCategory);
  }

  // Select analytics category
  selectCategory(category) {
    this.currentCategory = category;
    this.currentPage = 1;

    // Update active card
    document.querySelectorAll(".analytics-card").forEach((card) => {
      card.classList.remove("active");
    });

    const activeCard = document.querySelector(`[data-category="${category}"]`);
    if (activeCard) {
      activeCard.classList.add("active");
    }

    // Update list title
    const titles = {
      notFollowingBack: "Not Following Me Back",
      iAmNotFollowingBack: "I'm Not Following Back",
      mutualFollowers: "Mutual Followers",
      lostFollowers: "Lost Followers",
      newFollowers: "New Followers",
      followers: "All Followers",
      followings: "All Following",
    };

    document.getElementById("listTitle").textContent =
      titles[category] || "Users";

    // Update user list
    this.updateUserList();

    // Scroll to list
    const listSection = document.querySelector(".list-section");
    this.ui.scrollToElement(listSection, 100);
  }

  // Update user list
  updateUserList() {
    const data = this.currentData;
    if (!data) return;

    // Get users for current category
    let users = [];
    switch (this.currentCategory) {
      case "notFollowingBack":
        users = data.notFollowingMeBack || [];
        break;
      case "iAmNotFollowingBack":
        users = data.iAmNotFollowingBack || [];
        break;
      case "mutualFollowers":
        users = data.mutualFollowers || [];
        break;
      case "lostFollowers":
        users = data.lostFollowers || [];
        break;
      case "newFollowers":
        users = data.newFollowers || [];
        break;
      case "followers":
        users = data.followers || [];
        break;
      case "followings":
        users = data.followings || [];
        break;
    }

    // Filter users based on search query
    this.filteredUsers = users.filter((user) => {
      const query = this.searchQuery.toLowerCase();
      return (
        user.username.toLowerCase().includes(query) ||
        (user.full_name && user.full_name.toLowerCase().includes(query))
      );
    });

    // Sort users
    this.filteredUsers.sort((a, b) => {
      if (this.sortBy === "username") {
        return a.username.localeCompare(b.username);
      } else if (this.sortBy === "fullname") {
        const aName = a.full_name || a.username;
        const bName = b.full_name || b.username;
        return aName.localeCompare(bName);
      }
      return 0;
    });

    // Paginate users
    const totalPages = Math.ceil(this.filteredUsers.length / this.usersPerPage);
    const startIndex = (this.currentPage - 1) * this.usersPerPage;
    const endIndex = startIndex + this.usersPerPage;
    const paginatedUsers = this.filteredUsers.slice(startIndex, endIndex);

    // Render user list
    const userList = document.getElementById("userList");
    userList.innerHTML = "";

    if (paginatedUsers.length === 0) {
      userList.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">🔍</div>
            <h3>No users found</h3>
            <p>${
              this.searchQuery
                ? `No users match "${this.searchQuery}"`
                : "No users in this category"
            }</p>
          </div>
        `;
    } else {
      paginatedUsers.forEach((user, index) => {
        const showUnfollow =
          this.currentCategory === "notFollowingBack" ||
          this.currentCategory === "followings";
        const userItem = this.ui.createUserItem(user, showUnfollow, index);
        userList.appendChild(userItem);
      });
    }

    // Update pagination
    this.updatePagination(totalPages);

    // Add unfollow event listeners
    this.attachUnfollowListeners();
  }

  // Update pagination
  updatePagination(totalPages) {
    const prevBtn = document.getElementById("prevPageBtn");
    const nextBtn = document.getElementById("nextPageBtn");
    const pageInfo = document.getElementById("pageInfo");

    prevBtn.disabled = this.currentPage <= 1;
    nextBtn.disabled = this.currentPage >= totalPages;
    pageInfo.textContent = `Page ${this.currentPage} of ${totalPages}`;
  }

  // Attach unfollow listeners
  attachUnfollowListeners() {
    const unfollowButtons = document.querySelectorAll(".btn-unfollow");
    unfollowButtons.forEach((button) => {
      button.addEventListener("click", async (e) => {
        e.stopPropagation();
        const userId = button.getAttribute("data-user-id");
        await this.handleUnfollow(userId, button);
      });
    });
  }

  // Handle unfollow action
  async handleUnfollow(userId, button) {
    if (!confirm("Are you sure you want to unfollow this user?")) {
      return;
    }

    this.ui.setButtonLoading(button, true);

    try {
      const success = await this.api.unfollowUser(userId);

      if (success) {
        this.ui.showToast("Successfully unfollowed user", "success");

        // Remove from current data
        if (this.currentData.followings) {
          this.currentData.followings = this.currentData.followings.filter(
            (user) => user.id !== userId
          );
        }
        if (this.currentData.notFollowingMeBack) {
          this.currentData.notFollowingMeBack =
            this.currentData.notFollowingMeBack.filter(
              (user) => user.id !== userId
            );
        }

        // Update storage
        await this.storage.saveUserData(this.currentUserId, this.currentData);

        // Refresh UI
        this.updateUI();
      } else {
        this.ui.showToast("Failed to unfollow user", "error");
      }
    } catch (error) {
      console.error("Error unfollowing user:", error);
      this.ui.showToast("Error unfollowing user: " + error.message, "error");
    }

    this.ui.setButtonLoading(button, false);
  }

  // Update chart
  async updateChart() {
    const historyData = await this.storage.getAnalyticsHistory(
      this.currentUserId
    );

    if (historyData.length === 0) {
      document.querySelector(".chart-container").style.display = "none";
      return;
    }

    document.querySelector(".chart-container").style.display = "block";

    // Prepare chart data
    const labels = historyData.map((entry) => {
      const date = new Date(entry.date);
      return date.toLocaleDateString();
    });

    const followersData = historyData.map((entry) => entry.followersCount);
    const followingData = historyData.map((entry) => entry.followingCount);

    const chartData = {
      labels: labels,
      datasets: [
        {
          label: "Followers",
          data: followersData,
          borderColor: "rgb(102, 126, 234)",
          backgroundColor: "rgba(102, 126, 234, 0.1)",
          tension: 0.4,
        },
        {
          label: "Following",
          data: followingData,
          borderColor: "rgb(118, 75, 162)",
          backgroundColor: "rgba(118, 75, 162, 0.1)",
          tension: 0.4,
        },
      ],
    };

    const canvas = document.getElementById("followersChart");

    // Destroy existing chart
    if (this.chart) {
      this.chart.destroy();
    }

    // Create new chart
    this.chart = this.ui.createChart(canvas, chartData, {
      type: "line",
      plugins: {
        title: {
          display: true,
          text: "Followers Growth Over Time",
        },
      },
    });
  }

  // Initialize event listeners
  initEventListeners() {
    // Refresh button
    document.getElementById("refreshBtn").addEventListener("click", () => {
      this.refreshData();
    });

    // Settings button
    document.getElementById("settingsBtn").addEventListener("click", () => {
      this.showSettings();
    });

    // Retry login button
    document.getElementById("retryLogin").addEventListener("click", () => {
      this.init();
    });

    // Search input
    const searchInput = document.getElementById("searchInput");
    searchInput.addEventListener(
      "input",
      this.ui.debounce((e) => {
        this.searchQuery = e.target.value;
        this.currentPage = 1;
        this.updateUserList();
      }, 300)
    );

    // Sort select
    document.getElementById("sortSelect").addEventListener("change", (e) => {
      this.sortBy = e.target.value;
      this.updateUserList();
    });

    // Pagination buttons
    document.getElementById("prevPageBtn").addEventListener("click", () => {
      if (this.currentPage > 1) {
        this.currentPage--;
        this.updateUserList();
      }
    });

    document.getElementById("nextPageBtn").addEventListener("click", () => {
      const totalPages = Math.ceil(
        this.filteredUsers.length / this.usersPerPage
      );
      if (this.currentPage < totalPages) {
        this.currentPage++;
        this.updateUserList();
      }
    });

    // Settings modal
    const settingsModal = document.getElementById("settingsModal");

    // Close settings
    document
      .getElementById("closeSettingsBtn")
      .addEventListener("click", () => {
        this.ui.hideModal("settingsModal");
      });

    // Save settings
    document.getElementById("saveSettingsBtn").addEventListener("click", () => {
      this.saveSettings();
    });

    // Dark mode toggle
    // document.getElementById("darkMode").addEventListener("change", (e) => {
    //   const theme = e.target.checked ? "dark" : "light";
    //   this.ui.applyTheme(theme);
    // });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case "r":
            e.preventDefault();
            this.refreshData();
            break;
          case ",":
            e.preventDefault();
            this.showSettings();
            break;
        }
      }

      if (e.key === "Escape") {
        // Close any open modals
        document.querySelectorAll(".modal:not(.hidden)").forEach((modal) => {
          this.ui.hideModal(modal.id);
        });
      }
    });
  }

  // Show settings modal
  async showSettings() {
    const settings = await this.storage.getSettings();

    // Populate settings form
    document.getElementById("refreshInterval").value = settings.refreshInterval;
    document.getElementById("showNotifications").checked =
      settings.showNotifications;
    document.getElementById("darkMode").checked = settings.darkMode;

    this.ui.showModal("settingsModal");
  }

  // Save settings
  async saveSettings() {
    const settings = {
      refreshInterval: parseInt(
        document.getElementById("refreshInterval").value
      ),
      showNotifications: document.getElementById("showNotifications").checked,
      darkMode: document.getElementById("darkMode").checked,
      autoRefresh: document.getElementById("autoRefresh")?.checked || false,
    };

    const success = await this.storage.saveSettings(settings);

    if (success) {
      this.ui.showToast("Settings saved successfully!", "success");
      this.ui.hideModal("settingsModal");

      // Apply theme change
      const theme = settings.darkMode ? "dark" : "light";
      this.ui.applyTheme(theme);

      // Restart auto refresh with new interval
      this.setupAutoRefresh();
    } else {
      this.ui.showToast("Failed to save settings", "error");
    }
  }

  // Setup auto refresh
  async setupAutoRefresh() {
    // Clear existing interval
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }

    const settings = await this.storage.getSettings();

    if (settings.autoRefresh && settings.refreshInterval > 0) {
      this.refreshInterval = setInterval(() => {
        this.refreshData(true);
      }, settings.refreshInterval * 60 * 1000); // Convert to milliseconds
    }
  }

  // Export data
  async exportData() {
    try {
      const exportData = await this.storage.exportData(this.currentUserId);
      if (exportData) {
        this.ui.downloadJSON(
          exportData,
          `instagram-data-${this.currentUserId}-${
            new Date().toISOString().split("T")[0]
          }.json`
        );
        this.ui.showToast("Data exported successfully!", "success");
      } else {
        this.ui.showToast("No data to export", "warning");
      }
    } catch (error) {
      console.error("Error exporting data:", error);
      this.ui.showToast("Failed to export data", "error");
    }
  }

  // Cleanup on page unload
  cleanup() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }

    if (this.chart) {
      this.chart.destroy();
    }
  }
}

// Initialize the application when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  const app = new DashboardApp();
  app.init();

  // Cleanup on page unload
  window.addEventListener("beforeunload", () => {
    app.cleanup();
  });

  // Make app globally accessible for debugging
  window.instagramTracker = app;
});

(function () {
  // Theme Management System
  function initTheme() {
    const savedTheme =
      localStorage.getItem("instagram-tracker-theme") || "light";
    const systemPrefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    const theme =
      savedTheme !== "auto" ? savedTheme : systemPrefersDark ? "dark" : "light";

    document.body.setAttribute("data-theme", theme);

    const darkModeCheckbox = document.getElementById("darkMode");
    const themeToggle = document.getElementById("themeToggle");

    if (darkModeCheckbox) {
      darkModeCheckbox.checked = theme === "dark";
    }

    if (themeToggle) {
      const icon = themeToggle.querySelector(".icon");
      if (icon) {
        icon.textContent = theme === "dark" ? "☀️" : "🌙";
      }
    }
  }

  function toggleTheme() {
    const currentTheme = document.body.getAttribute("data-theme");
    const newTheme = currentTheme === "light" ? "dark" : "light";

    document.body.setAttribute("data-theme", newTheme);
    localStorage.setItem("instagram-tracker-theme", newTheme);

    const darkModeCheckbox = document.getElementById("darkMode");
    const themeToggle = document.getElementById("themeToggle");

    if (darkModeCheckbox) {
      darkModeCheckbox.checked = newTheme === "dark";
    }

    if (themeToggle) {
      const icon = themeToggle.querySelector(".icon");
      if (icon) {
        icon.textContent = newTheme === "dark" ? "☀️" : "🌙";
      }
    }
  }

  // Enhanced Loading Animation
  function updateProgressBar(percentage) {
    const progressFill = document.getElementById("progressFill");
    if (progressFill) {
      progressFill.style.width = percentage + "%";
    }
  }

  function updateLoadingStatus(status) {
    const loadingStatus = document.getElementById("loadingStatus");
    if (loadingStatus) {
      loadingStatus.textContent = status;
    }
  }

  // Initialize theme on page load
  document.addEventListener("DOMContentLoaded", function () {
    initTheme();

    // Add theme toggle event listener
    const themeToggle = document.getElementById("themeToggle");
    if (themeToggle) {
      themeToggle.addEventListener("click", toggleTheme);
    }

    // Add dark mode checkbox listener
    const darkModeCheckbox = document.getElementById("darkMode");
    if (darkModeCheckbox) {
      darkModeCheckbox.addEventListener("change", function (e) {
        const theme = e.target.checked ? "dark" : "light";
        document.body.setAttribute("data-theme", theme);
        localStorage.setItem("instagram-tracker-theme", theme);

        const themeToggle = document.getElementById("themeToggle");
        if (themeToggle) {
          const icon = themeToggle.querySelector(".icon");
          if (icon) {
            icon.textContent = theme === "dark" ? "☀️" : "🌙";
          }
        }
      });
    }

    // Listen for system theme changes
    window
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", function (e) {
        const savedTheme = localStorage.getItem("instagram-tracker-theme");
        if (savedTheme === "auto" || !savedTheme) {
          const theme = e.matches ? "dark" : "light";
          document.body.setAttribute("data-theme", theme);

          const darkModeCheckbox = document.getElementById("darkMode");
          const themeToggle = document.getElementById("themeToggle");

          if (darkModeCheckbox) {
            darkModeCheckbox.checked = theme === "dark";
          }

          if (themeToggle) {
            const icon = themeToggle.querySelector(".icon");
            if (icon) {
              icon.textContent = theme === "dark" ? "☀️" : "🌙";
            }
          }
        }
      });

    // Add smooth scrolling for anchor links
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute("href"));
        if (target) {
          target.scrollIntoView({
            behavior: "smooth",
          });
        }
      });
    });

    // Add analytics card click animations
    document.querySelectorAll(".analytics-card").forEach((card) => {
      card.addEventListener("click", function () {
        // Remove active class from all cards
        document
          .querySelectorAll(".analytics-card")
          .forEach((c) => c.classList.remove("active"));
        // Add active class to clicked card
        this.classList.add("active");
      });
    });

    // Refresh button loading state
    const refreshBtn = document.getElementById("refreshBtn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        const icon = this.querySelector(".icon");
        if (icon) {
          icon.style.animation = "spin 1s linear infinite";
          setTimeout(() => {
            icon.style.animation = "";
          }, 2000);
        }
      });
    }
  });

  // Export functions for use by other scripts
  window.InstagramTrackerTheme = {
    init: initTheme,
    toggle: toggleTheme,
    updateProgress: updateProgressBar,
    updateStatus: updateLoadingStatus,
  };
})();

(function () {
  document.addEventListener("DOMContentLoaded", function () {
    // License activation functionality
    const activateLicenseBtn = document.getElementById("activateLicenseBtn");
    const licenseKeyInput = document.getElementById("licenseKeyInput");

    if (activateLicenseBtn && licenseKeyInput) {
      activateLicenseBtn.addEventListener("click", async function () {
        const licenseKey = licenseKeyInput.value.trim();
        if (window.gumroadLicenseManager) {
          await window.gumroadLicenseManager.activateLicense(licenseKey);
        }
      });

      // Allow Enter key to activate license
      licenseKeyInput.addEventListener("keypress", function (e) {
        if (e.key === "Enter") {
          activateLicenseBtn.click();
        }
      });
    }

    // License deactivation
    const deactivateLicenseBtn = document.getElementById(
      "deactivateLicenseBtn"
    );
    if (deactivateLicenseBtn) {
      deactivateLicenseBtn.addEventListener("click", function () {
        if (
          confirm(
            "Are you sure you want to deactivate your Pro license? You will lose access to Pro features."
          )
        ) {
          if (window.gumroadLicenseManager) {
            window.gumroadLicenseManager.deactivateLicense();
          }
        }
      });
    }

    // Manage billing
    const manageBillingBtn = document.getElementById("manageBillingBtn");
    if (manageBillingBtn) {
      manageBillingBtn.addEventListener("click", function () {
        chrome.tabs.create({ url: "https://customers.gumroad.com" });
      });
    }

    // Listen for license status changes
    window.addEventListener("licenseStatusChanged", function (e) {
      const state = e.detail;
      console.log("License status changed:", state);

      // Update license display in settings
      const currentLicenseKey = document.getElementById("currentLicenseKey");
      if (currentLicenseKey && state.licenseKey) {
        currentLicenseKey.value = state.licenseKey;
      }

      // Clear license input when activated
      if (state.isActive && licenseKeyInput) {
        licenseKeyInput.value = "";
      }
    });
  });
})();

(function () {
  // Initialize application
  document.addEventListener("DOMContentLoaded", function () {
    // License activation functionality
    const activateLicenseBtn = document.getElementById("activateLicenseBtn");
    const licenseKeyInput = document.getElementById("licenseKeyInput");

    if (activateLicenseBtn && licenseKeyInput) {
      activateLicenseBtn.addEventListener("click", async function () {
        const licenseKey = licenseKeyInput.value.trim();
        if (window.gumroadLicenseManager) {
          await window.gumroadLicenseManager.activateLicense(licenseKey);
        }
      });

      // Allow Enter key to activate license
      licenseKeyInput.addEventListener("keypress", function (e) {
        if (e.key === "Enter") {
          activateLicenseBtn.click();
        }
      });
    }

    // License deactivation
    const deactivateLicenseBtn = document.getElementById(
      "deactivateLicenseBtn"
    );
    if (deactivateLicenseBtn) {
      deactivateLicenseBtn.addEventListener("click", function () {
        if (
          confirm(
            "Are you sure you want to deactivate your Pro license? You will lose unlimited refreshes and export features."
          )
        ) {
          if (window.gumroadLicenseManager) {
            window.gumroadLicenseManager.deactivateLicense();
          }
        }
      });
    }

    // Manage billing
    const manageBillingBtn = document.getElementById("manageBillingBtn");
    if (manageBillingBtn) {
      manageBillingBtn.addEventListener("click", function () {
        chrome.tabs.create({ url: "https://customers.gumroad.com" });
      });
    }

    // Export button functionality
    const exportBtn = document.getElementById("exportBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        if (
          window.gumroadLicenseManager &&
          window.gumroadLicenseManager.canExport()
        ) {
          // Get current category from active card or default to followers
          const activeCard = document.querySelector(".analytics-card.active");
          const category = activeCard
            ? activeCard.dataset.category
            : "followers";

          // Trigger export for current category
          if (window.exportUserData) {
            window.exportUserData(category);
          } else {
            console.log("Export functionality not yet implemented");
            // You can implement the actual export logic here
          }
        }
      });
    }

    // Listen for license status changes
    window.addEventListener("licenseStatusChanged", function (e) {
      const state = e.detail;
      console.log("License status changed:", state);

      // Update license display in settings
      const currentLicenseKey = document.getElementById("currentLicenseKey");
      if (currentLicenseKey && state.licenseKey) {
        currentLicenseKey.value = state.licenseKey;
      }

      // Clear license input when activated
      if (state.isActive && licenseKeyInput) {
        licenseKeyInput.value = "";
      }

      // Update usage statistics
      updateUsageStats();
    });

    // Update usage statistics
    function updateUsageStats() {
      if (window.gumroadLicenseManager) {
        const usage = window.gumroadLicenseManager.getTodayUsage();
        const todayRefreshes = document.getElementById("todayRefreshes");
        if (todayRefreshes) {
          todayRefreshes.textContent = usage.refreshCount;
        }
      }
    }

    // Initial usage stats update
    updateUsageStats();

    // Add analytics card click animations
    document.querySelectorAll(".analytics-card").forEach((card) => {
      card.addEventListener("click", function () {
        // Remove active class from all cards
        document
          .querySelectorAll(".analytics-card")
          .forEach((c) => c.classList.remove("active"));
        // Add active class to clicked card
        this.classList.add("active");

        // Update list title based on selected card
        const listTitle = document.getElementById("listTitle");
        const cardTitle = this.querySelector("h3").textContent;
        if (listTitle) {
          listTitle.textContent = `👥 ${cardTitle}`;
        }
      });
    });

    // Enhanced refresh button animation
    const refreshBtn = document.getElementById("refreshBtn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        const icon = this.querySelector(".refresh-icon");
        if (icon) {
          icon.style.animation = "spin 1s linear infinite";
          setTimeout(() => {
            icon.style.animation = "";
          }, 2000);
        }
      });
    }
  });

  // Export functions for use by other scripts
  window.InstagramTrackerApp = {
    updateUsageStats: function () {
      if (window.gumroadLicenseManager) {
        const usage = window.gumroadLicenseManager.getTodayUsage();
        const todayRefreshes = document.getElementById("todayRefreshes");
        if (todayRefreshes) {
          todayRefreshes.textContent = usage.refreshCount;
        }
      }
    },
  };

  // Export current filtered user list to CSV
  window.exportUserData = function (category) {
    // Find the main app/dashboard instance; adapt if you reference it differently
    const appInstance = window.instagramTracker; // adjust based on your main instance global

    if (!appInstance || !appInstance.currentData) {
      if (window.ui && window.ui.showToast) {
        window.ui.showToast("No user data loaded", "error");
      } else {
        alert("No user data loaded");
      }
      return;
    }

    // Map category keys to the actual data array in currentData
    const categoryMap = {
      notFollowingBack: "notFollowingMeBack",
      iAmNotFollowingBack: "iAmNotFollowingBack",
      mutualFollowers: "mutualFollowers",
      lostFollowers: "lostFollowers",
      newFollowers: "newFollowers",
      followers: "followers",
      followings: "followings",
      // Add others if present
    };

    const arrayKey = categoryMap[category] || "followers";
    const users = appInstance.currentData[arrayKey];

    if (!Array.isArray(users) || users.length === 0) {
      if (window.ui && window.ui.showToast) {
        window.ui.showToast("No users to export for this filter", "warning");
      } else {
        alert("No users to export for this filter");
      }
      return;
    }

    // Convert to CSV string
    function toCsv(arr) {
      if (!arr || arr.length === 0) return "";
      const cols = [
        "id",
        "username",
        "full_name",
        "profile_pic_url",
        "is_verified",
        "is_private",
      ];
      const header = cols.join(",");
      const rows = arr.map((user) =>
        cols
          .map((col) => `"${String(user[col] ?? "").replace(/"/g, '""')}"`)
          .join(",")
      );
      return [header].concat(rows).join("\r\n");
    }

    const csvString = toCsv(users);

    // Download
    const blob = new Blob([csvString], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const date = new Date().toISOString().slice(0, 10);
    a.download = `instagram_${category}_${date}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);

    if (window.ui && window.ui.showToast) {
      window.ui.showToast("User list exported as CSV!", "success");
    }
  };
})();
