// Core Application Logic - Cleaned up version of dashboard.js
// Contains only essential app logic without duplicated UI/monetization code

class InstagramTrackerApp {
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

  async init() {
    try {
      // Initialize dependencies first
      if (window.monetizationManager) {
        await window.monetizationManager.init();
      }

      window.uiManager?.showLoadingScreen("Initializing...");

      // Check login status
      const isLoggedIn = await this.api.isLoggedIn();
      if (!isLoggedIn) {
        window.uiManager?.showLoginPrompt();
        return;
      }

      // Get user ID
      this.currentUserId = await this.api.getUserId();
      if (!this.currentUserId) {
        window.uiManager?.showLoginPrompt();
        return;
      }

      // Load data and initialize
      await this.loadData();
      this.initEventListeners();
      window.uiManager?.showDashboard();
      this.setupAutoRefresh();
    } catch (error) {
      console.error("Error initializing app:", error);
      this.ui.showToast("Failed to initialize application", "error");
      window.uiManager?.showLoginPrompt();
    }
  }

  async loadData() {
    try {
      // Load from storage first
      this.currentData = await this.storage.getUserData(this.currentUserId);

      if (this.currentData) {
        this.updateUI();

        // Check if data is stale (older than 1 hour)
        const lastUpdate = new Date(this.currentData.timeStamp);
        const hourAgo = new Date(Date.now() - 60 * 60 * 1000);

        if (lastUpdate < hourAgo) {
          // Background refresh for stale data
          this.refreshData(true);
        }
      } else {
        // No existing data, fetch fresh
        await this.refreshData();
      }
    } catch (error) {
      console.error("Error loading data:", error);
      throw error;
    }
  }

  async refreshData(background = false) {
    try {
      // Check refresh permissions
      if (
        window.monetizationManager &&
        !window.monetizationManager.canRefresh()
      ) {
        return;
      }

      if (!background) {
        window.uiManager?.showLoadingScreen("Fetching Instagram data...");
      }

      // Update progress incrementally
      const updateProgress = (step, message) => {
        const progress = (step / 4) * 100;
        window.uiManager?.updateProgress(progress);
        window.uiManager?.updateStatus(message);
      };

      updateProgress(1, "Getting user info...");
      await this.sleep(500);

      updateProgress(2, "Analyzing followers...");
      await this.sleep(500);

      updateProgress(3, "Processing data...");
      this.currentData = await this.api.processFollowersData(
        this.currentUserId
      );

      // Handle rate limit errors
      if (this.currentData.error === "overlimit") {
        this.showOverlimitScreen(this.currentData.count);
        return;
      }

      updateProgress(4, "Updating interface...");
      this.updateUI();

      if (!background) {
        window.uiManager?.hideLoadingScreen();
        this.ui.showToast("Data refreshed successfully!", "success");
      }

      // Increment refresh count
      if (window.monetizationManager) {
        window.monetizationManager.incrementRefreshCount();
      }
    } catch (error) {
      console.error("Error refreshing data:", error);

      if (
        error.message.includes("not logged in") ||
        error.message.includes("CSRF")
      ) {
        window.uiManager?.showLoginPrompt();
      } else {
        this.ui.showToast(`Failed to refresh data: ${error.message}`, "error");
        if (!background) {
          window.uiManager?.showDashboard();
        }
      }
    }
  }

  showOverlimitScreen(count) {
    const dashboard = document.getElementById("dashboard");
    dashboard.innerHTML = `
            <div class="overlimit-screen">
                <div class="overlimit-container">
                    <div class="overlimit-icon">⚠️</div>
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
      window.uiManager?.showLoginPrompt();
    });
  }

  updateUI() {
    if (!this.currentData || !this.currentData.userInfo) return;

    const userInfo = this.currentData.userInfo;

    // Update profile section
    document.getElementById("userAvatar").src = userInfo.profile_pic_url;
    document.getElementById("userFullName").textContent =
      userInfo.full_name || userInfo.username;
    document.getElementById(
      "userUsername"
    ).textContent = `@${userInfo.username}`;

    // Update stats with animation
    window.uiManager?.animateNumber(
      document.getElementById("followersCount"),
      userInfo.follower_count || this.currentData.followers?.length || 0
    );
    window.uiManager?.animateNumber(
      document.getElementById("followingCount"),
      userInfo.following_count || this.currentData.followings?.length || 0
    );
    window.uiManager?.animateNumber(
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
        window.uiManager?.animateNumber(element, item.count);
      }
    });

    // Set initial active category
    this.selectCategory(this.currentCategory);
  }

  selectCategory(category) {
    this.currentCategory = category;
    this.currentPage = 1;

    // Update active card
    document
      .querySelectorAll(".analytics-card")
      .forEach((card) => card.classList.remove("active"));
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

    document.getElementById(
      "listTitle"
    ).textContent = `👥 ${titles[category]} Users`;
    this.updateUserList();

    // Scroll to list
    const listSection = document.querySelector(".list-section");
    window.uiManager?.scrollToElement(listSection, 100);
  }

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

    // Filter and sort users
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
                    <div class="empty-icon">👤</div>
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

    // Attach unfollow listeners
    this.attachUnfollowListeners();
  }

  updatePagination(totalPages) {
    const prevBtn = document.getElementById("prevPageBtn");
    const nextBtn = document.getElementById("nextPageBtn");
    const pageInfo = document.getElementById("pageInfo");

    prevBtn.disabled = this.currentPage === 1;
    nextBtn.disabled = this.currentPage >= totalPages;
    pageInfo.textContent = `Page ${this.currentPage} of ${totalPages}`;
  }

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
      this.ui.showToast(`Error unfollowing user: ${error.message}`, "error");
    }

    this.ui.setButtonLoading(button, false);
  }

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

  initEventListeners() {
    // Refresh button
    document.getElementById("refreshBtn")?.addEventListener("click", () => {
      this.refreshData();
    });

    // Retry login button
    document.getElementById("retryLogin")?.addEventListener("click", () => {
      this.init();
    });

    // Search input
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
      searchInput.addEventListener(
        "input",
        this.ui.debounce((e) => {
          this.searchQuery = e.target.value;
          this.currentPage = 1;
          this.updateUserList();
        }, 300)
      );
    }

    // Sort select
    document.getElementById("sortSelect")?.addEventListener("change", (e) => {
      this.sortBy = e.target.value;
      this.updateUserList();
    });

    // Pagination buttons
    document.getElementById("prevPageBtn")?.addEventListener("click", () => {
      if (this.currentPage > 1) {
        this.currentPage--;
        this.updateUserList();
      }
    });

    document.getElementById("nextPageBtn")?.addEventListener("click", () => {
      const totalPages = Math.ceil(
        this.filteredUsers.length / this.usersPerPage
      );
      if (this.currentPage < totalPages) {
        this.currentPage++;
        this.updateUserList();
      }
    });
  }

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

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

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
  const app = new InstagramTrackerApp();
  app.init();

  // Make app globally accessible
  window.instagramTracker = app;

  // Cleanup on page unload
  window.addEventListener("beforeunload", () => {
    app.cleanup();
  });
});

// Export for modules
if (typeof module !== "undefined" && module.exports) {
  module.exports = InstagramTrackerApp;
}
